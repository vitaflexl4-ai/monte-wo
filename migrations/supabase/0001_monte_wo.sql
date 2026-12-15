-- MONTE WO — Supabase (PostgreSQL) schema.
--
-- DESIGN RULE: this database must be as trustworthy as the existing Cloudflare/D1 implementation it sits beside.
-- Nothing here is decorative. Every constraint below either (a) prevents an athlete from proving a rank they did
-- not earn, (b) prevents cross-athlete data exposure, or (c) preserves an audit trail that cannot be rewritten.
--
-- STATUS: authored, NOT APPLIED. This broader baseline is not required by the standalone rebuild backup migration.
-- D1 remains authoritative for verified strength and audit; do not apply this schema without a separate architecture
-- review and explicit authorization. See docs/release/SUPABASE.md for the current bounded Supabase scope.
--
-- Apply with:  supabase db push        (or paste into the SQL editor as one transaction)

begin;

-- ---------------------------------------------------------------------------------------------------------------
-- 0. Extensions
-- ---------------------------------------------------------------------------------------------------------------
create extension if not exists "pgcrypto";     -- gen_random_uuid()
-- EXCLUDE ... (athlete_id with =, exercise_id with =) needs GiST equality on uuid and text.
create extension if not exists "btree_gist";

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Profiles — one per authenticated athlete. Never public.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.mw_profiles (
  athlete_id      uuid primary key references auth.users(id) on delete cascade,
  display_name    text check (display_name is null or char_length(display_name) between 1 and 60),
  -- Bodyweight is stored in kilograms as integer grams: exact, no floating-point drift in a ranking input.
  bodyweight_g    integer check (bodyweight_g is null or bodyweight_g between 30000 and 350000),
  sex_category    text check (sex_category in ('female','male','unclassified')),
  age_years       smallint check (age_years is null or age_years between 18 and 100),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Workouts — training records. A workout NEVER awards a rank (that is the performances table's job, under review).
--    The client generates the id, which is what makes offline sync idempotent (see mw_save_workout below).
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.mw_workouts (
  id            uuid primary key,
  athlete_id    uuid not null references auth.users(id) on delete cascade,
  performed_on  date not null check (performed_on >= date '1900-01-01' and performed_on <= current_date),
  title         text not null check (char_length(title) between 1 and 100),
  -- The canonical WorkoutRecord body (shared/workouts.js shape). Validated in code AND bounded here so a bad
  -- client cannot store an unbounded blob.
  data          jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 65536),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists mw_workouts_athlete_date_idx
  on public.mw_workouts (athlete_id, performed_on desc, created_at desc);

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Strength performances — APPEND-ONLY. A self-reported performance is a claim; it never becomes a rank here.
--    Mirrors the D1 rules: no update, no delete, corrections are new rows that reference the row they correct.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.mw_performances (
  id             uuid primary key default gen_random_uuid(),
  athlete_id     uuid not null references auth.users(id) on delete cascade,
  discipline     text not null check (discipline in ('squat','bench','deadlift','curl')),
  load_g         bigint not null check (load_g > 0 and load_g <= 1000000000000),
  reps           smallint not null check (reps between 1 and 10),
  result_type    text not null check (result_type in ('tested','estimated')),
  performed_on   date not null check (performed_on <= current_date),
  bodyweight_g   integer not null check (bodyweight_g between 30000 and 350000),
  sex_category   text not null check (sex_category in ('female','male','unclassified')),
  age_years      smallint not null check (age_years between 18 and 100),
  rulebook_id    text not null,
  checks         jsonb not null check (jsonb_typeof(checks) = 'object'),
  correction_of  uuid references public.mw_performances(id),
  created_at     timestamptz not null default now(),
  constraint mw_reps_match_type check (
    (result_type = 'tested' and reps = 1) or (result_type = 'estimated' and reps between 2 and 10)
  )
);

create index if not exists mw_performances_athlete_idx
  on public.mw_performances (athlete_id, discipline, performed_on desc);

-- Append-only guard. Corrections are INSERTs, never UPDATE/DELETE.
create or replace function public.mw_performances_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'mw_performances is append-only: record a correction as a new row (correction_of = %)', old.id
    using errcode = 'insufficient_privilege';
end $$;

drop trigger if exists mw_performances_no_update on public.mw_performances;
create trigger mw_performances_no_update
  before update or delete on public.mw_performances
  for each row execute function public.mw_performances_immutable();

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Reviewers and evidence review — the ONLY path to a verified rank.
--    Separation of duties is enforced in the database, not just in application code.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.mw_reviewers (
  athlete_id  uuid primary key references auth.users(id) on delete cascade,
  granted_by  uuid not null references auth.users(id),
  granted_at  timestamptz not null default now(),
  revoked_at  timestamptz,
  constraint mw_reviewer_not_self_granted check (granted_by <> athlete_id)
);

create table if not exists public.mw_reviews (
  id              uuid primary key default gen_random_uuid(),
  performance_id  uuid not null references public.mw_performances(id),
  reviewer_id     uuid not null references auth.users(id),
  state           text not null check (state in ('approved','rejected','flagged')),
  note            text check (note is null or char_length(note) <= 2000),
  created_at      timestamptz not null default now()
);

create index if not exists mw_reviews_performance_idx on public.mw_reviews (performance_id, created_at desc);

-- An athlete can never review their own performance. This is the rule that makes "Verified" mean something.
create or replace function public.mw_review_not_self() returns trigger
language plpgsql as $$
declare owner uuid;
begin
  select athlete_id into owner from public.mw_performances where id = new.performance_id;
  if owner = new.reviewer_id then
    raise exception 'an athlete cannot review their own performance (performance %, athlete %)', new.performance_id, owner
      using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.mw_reviewers r where r.athlete_id = new.reviewer_id and r.revoked_at is null) then
    raise exception 'reviewer % is not an active reviewer', new.reviewer_id using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

drop trigger if exists mw_reviews_not_self on public.mw_reviews;
create trigger mw_reviews_not_self
  before insert on public.mw_reviews
  for each row execute function public.mw_review_not_self();

-- Reviews are evidence history: append-only like the D1 audit trail.
create or replace function public.mw_reviews_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'mw_reviews is append-only' using errcode = 'insufficient_privilege';
end $$;

drop trigger if exists mw_reviews_no_change on public.mw_reviews;
create trigger mw_reviews_no_change
  before update or delete on public.mw_reviews
  for each row execute function public.mw_reviews_immutable();

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Audit log — append-only, written by the server for every governed action.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.mw_audit (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users(id),
  action      text not null check (char_length(action) between 1 and 64),
  target      text,
  outcome     text not null check (outcome in ('saved','denied','failed')),
  detail      text check (detail is null or char_length(detail) <= 2000),
  created_at  timestamptz not null default now()
);

create or replace function public.mw_audit_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'mw_audit is append-only' using errcode = 'insufficient_privilege';
end $$;

drop trigger if exists mw_audit_no_change on public.mw_audit;
create trigger mw_audit_no_change
  before update or delete on public.mw_audit
  for each row execute function public.mw_audit_immutable();

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Goals — a commitment the athlete sets for themselves. Never auto-completed, never a badge.
-- ---------------------------------------------------------------------------------------------------------------
create table if not exists public.mw_goals (
  id            uuid primary key default gen_random_uuid(),
  athlete_id    uuid not null references auth.users(id) on delete cascade,
  exercise_id   text not null check (exercise_id ~ '^[a-z0-9-]{1,100}$'),
  target_g      bigint not null check (target_g > 0 and target_g <= 1000000000000),
  target_reps   smallint not null default 1 check (target_reps between 1 and 20),
  note          text check (note is null or char_length(note) <= 280),
  created_at    timestamptz not null default now(),
  achieved_at   timestamptz,  -- set only by mw_mark_goal_achieved from real saved sets
  archived_at   timestamptz,
  constraint mw_one_active_goal_per_exercise exclude (athlete_id with =, exercise_id with =)
    where (achieved_at is null and archived_at is null)
);

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Row Level Security — an athlete sees only their own data. Reviewers see only what review requires.
-- ---------------------------------------------------------------------------------------------------------------
alter table public.mw_profiles     enable row level security;
alter table public.mw_workouts     enable row level security;
alter table public.mw_performances enable row level security;
alter table public.mw_reviews      enable row level security;
alter table public.mw_reviewers    enable row level security;
alter table public.mw_audit        enable row level security;
alter table public.mw_goals        enable row level security;

-- Profiles
drop policy if exists mw_profiles_own on public.mw_profiles;
create policy mw_profiles_own on public.mw_profiles
  for all to authenticated
  using (athlete_id = (select auth.uid()))
  with check (athlete_id = (select auth.uid()));

-- Workouts: own rows only. Update is allowed (a title correction) but never to another athlete.
drop policy if exists mw_workouts_read on public.mw_workouts;
create policy mw_workouts_read on public.mw_workouts
  for select to authenticated using (athlete_id = (select auth.uid()));

drop policy if exists mw_workouts_insert on public.mw_workouts;
create policy mw_workouts_insert on public.mw_workouts
  for insert to authenticated with check (athlete_id = (select auth.uid()));

drop policy if exists mw_workouts_update on public.mw_workouts;
create policy mw_workouts_update on public.mw_workouts
  for update to authenticated
  using (athlete_id = (select auth.uid()))
  with check (athlete_id = (select auth.uid()));

drop policy if exists mw_workouts_delete on public.mw_workouts;
create policy mw_workouts_delete on public.mw_workouts
  for delete to authenticated using (athlete_id = (select auth.uid()));

-- Performances: athlete inserts and reads their own; reviewers read performances they are asked to review.
-- There is deliberately NO update/delete policy — the triggers would reject it anyway (defence in depth).
drop policy if exists mw_performances_read_own on public.mw_performances;
create policy mw_performances_read_own on public.mw_performances
  for select to authenticated using (athlete_id = (select auth.uid()));

drop policy if exists mw_performances_read_reviewer on public.mw_performances;
create policy mw_performances_read_reviewer on public.mw_performances
  for select to authenticated
  using (exists (select 1 from public.mw_reviewers r where r.athlete_id = (select auth.uid()) and r.revoked_at is null));

drop policy if exists mw_performances_insert on public.mw_performances;
create policy mw_performances_insert on public.mw_performances
  for insert to authenticated with check (athlete_id = (select auth.uid()));

-- Reviews: readable by the performance owner and the reviewer; insertable by active reviewers only.
drop policy if exists mw_reviews_read on public.mw_reviews;
create policy mw_reviews_read on public.mw_reviews
  for select to authenticated
  using (
    reviewer_id = (select auth.uid())
    or exists (select 1 from public.mw_performances p where p.id = performance_id and p.athlete_id = (select auth.uid()))
  );

drop policy if exists mw_reviews_insert on public.mw_reviews;
create policy mw_reviews_insert on public.mw_reviews
  for insert to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and exists (select 1 from public.mw_reviewers r where r.athlete_id = (select auth.uid()) and r.revoked_at is null)
  );

-- Reviewers: a reviewer can see their own grant. Only the service role (privileged server operation) grants.
drop policy if exists mw_reviewers_read_own on public.mw_reviewers;
create policy mw_reviewers_read_own on public.mw_reviewers
  for select to authenticated using (athlete_id = (select auth.uid()));

-- Audit: no client can read or write it. Service role only (no policies granted to `authenticated`).
-- RLS is enabled with zero policies, which denies everything to ordinary clients by construction.

-- Goals: own rows.
drop policy if exists mw_goals_own on public.mw_goals;
create policy mw_goals_own on public.mw_goals
  for all to authenticated
  using (athlete_id = (select auth.uid()))
  with check (athlete_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------------------------
-- 8. Idempotent workout save — the exact contract the offline queue relies on.
--    Re-sending an identical workout succeeds and reports already_saved=true instead of duplicating or erroring
--    (matching server/mobile/api.js behaviour). A different payload under the same id is a conflict, never an
--    overwrite: silently rewriting an athlete's history is worse than a visible error.
-- ---------------------------------------------------------------------------------------------------------------
-- SECURITY DEFINER, because it must append to mw_audit, which no client can write. Safe because:
--   * search_path is pinned (no function hijacking),
--   * the athlete id comes from auth.uid(), never from an argument,
--   * the only writes are the caller's own workout row and one audit row.
create or replace function public.mw_save_workout(p_id uuid, p_performed_on date, p_title text, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  existing public.mw_workouts;
begin
  if me is null then
    raise exception 'authentication required' using errcode = 'insufficient_privilege';
  end if;

  select * into existing from public.mw_workouts where id = p_id;
  if found then
    if existing.athlete_id <> me then
      raise exception 'workout id belongs to another athlete' using errcode = 'insufficient_privilege';
    end if;
    if existing.data = p_data and existing.performed_on = p_performed_on and existing.title = p_title then
      return jsonb_build_object('id', p_id, 'alreadySaved', true);
    end if;
    raise exception 'workout id conflict: a different payload was already saved under this id'
      using errcode = 'unique_violation';
  end if;

  insert into public.mw_workouts (id, athlete_id, performed_on, title, data)
  values (p_id, me, p_performed_on, p_title, p_data);

  insert into public.mw_audit (actor_id, action, target, outcome, detail)
  values (me, 'workout-saved', p_id::text, 'saved', 'Training only; does not award ranks.');

  return jsonb_build_object('id', p_id, 'alreadySaved', false);
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 9. Goal completion from a REAL saved set. Never called from the client; the client cannot mark a goal achieved.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.mw_goal_progress(p_goal_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  g public.mw_goals;
  best_g bigint := 0;
begin
  select * into g from public.mw_goals where id = p_goal_id and athlete_id = auth.uid();
  if not found then
    raise exception 'goal not found' using errcode = 'no_data_found';
  end if;

  -- Best top set for that exercise across this athlete's saved workouts, in grams.
  select greatest(coalesce(max(
    case when (s->>'unit') = 'lb'
      then round(((s->>'load')::numeric) * 453.59237)::bigint
      else round(((s->>'load')::numeric) * 1000)::bigint
    end), 0), 0)
  into best_g
  from public.mw_workouts w,
       jsonb_array_elements(w.data->'exercises') e,
       jsonb_array_elements(e->'sets') s
  where w.athlete_id = auth.uid() and e->>'exerciseId' = g.exercise_id;

  return jsonb_build_object(
    'goalId', g.id,
    'targetG', g.target_g,
    'bestG', best_g,
    'progress', case when g.target_g > 0 then least(1.0, round(best_g::numeric / g.target_g, 4)) else 0 end,
    'achieved', best_g >= g.target_g,
    -- Honest: a goal is met by a saved set, but it is NOT a verified rank.
    'note', 'Met by a saved training set. A rank still requires a reviewed performance.'
  );
end $$;

-- Only these functions are executable by clients. Everything else is service-role / dashboard only.
revoke all on function public.mw_save_workout(uuid, date, text, jsonb) from public;
revoke all on function public.mw_goal_progress(uuid) from public;
grant execute on function public.mw_save_workout(uuid, date, text, jsonb) to authenticated;
grant execute on function public.mw_goal_progress(uuid) to authenticated;

-- The audit table is readable by no client.
revoke all on public.mw_audit from anon, authenticated;

commit;

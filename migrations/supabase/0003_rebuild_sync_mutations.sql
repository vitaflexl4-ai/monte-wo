-- Optional, additive sync-v2 foundation. Do not apply to production without reviewing the
-- deployed 0002 schema and testing against a disposable project first. No data is uploaded
-- or deleted by installing this migration. All operations derive ownership from auth.uid().
begin;

create table if not exists public.mw_app_sync_deletions (
  athlete_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('workout', 'nutrition')),
  record_id text not null check (record_id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$'),
  deleted_at timestamptz not null default now(),
  primary key (athlete_id, record_type, record_id)
);
alter table public.mw_app_sync_deletions enable row level security;
drop policy if exists mw_app_sync_deletions_read_own on public.mw_app_sync_deletions;
create policy mw_app_sync_deletions_read_own on public.mw_app_sync_deletions
  for select to authenticated using (athlete_id = (select auth.uid()));
revoke all on public.mw_app_sync_deletions from public, anon, authenticated;
grant select on public.mw_app_sync_deletions to authenticated;

-- Serialize an old insert with a new delete. Old clients cannot resurrect a deleted ID.
create or replace function public.mw_guard_sync_insert()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('mw-sync-user:' || new.athlete_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(new.athlete_id::text || ':' || new.record_type || ':' || new.record_id, 0));
  if exists (select 1 from public.mw_app_sync_deletions
    where athlete_id = new.athlete_id and record_type = new.record_type and record_id = new.record_id) then
    raise exception 'backup record was deleted; use a new record ID' using errcode = 'unique_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.mw_guard_sync_insert() from public, anon, authenticated;
drop trigger if exists mw_guard_sync_insert on public.mw_app_sync_records;
create trigger mw_guard_sync_insert before insert on public.mw_app_sync_records
  for each row execute function public.mw_guard_sync_insert();

-- One compare-and-swap at a time; an unexpected remote edit always becomes a conflict.
-- p_expected is the exact payload the athlete edited/deleted, not a client-provided user ID.
-- Replacement validation reuses the existing 0002 strict validator in this transaction.
create or replace function public.mw_mutate_app_sync_record(
  p_kind text, p_id text, p_expected jsonb, p_replacement jsonb
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  prior jsonb;
  temporary_id text;
  validated jsonb;
begin
  if me is null then raise exception 'authentication required' using errcode = 'insufficient_privilege'; end if;
  if p_kind is null or p_kind not in ('workout', 'nutrition') or p_id is null
     or p_id !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$'
     or jsonb_typeof(p_expected) is distinct from 'object'
     or jsonb_typeof(p_expected->'id') is distinct from 'string'
     or p_expected->>'id' is distinct from p_id
     or pg_column_size(p_expected) >= 16384 then
    raise exception 'invalid mutation' using errcode = 'invalid_parameter_value';
  end if;
  if p_replacement is not null and (jsonb_typeof(p_replacement) is distinct from 'object'
     or jsonb_typeof(p_replacement->'id') is distinct from 'string'
     or p_replacement->>'id' is distinct from p_id
     or pg_column_size(p_replacement) >= 16384) then
    raise exception 'invalid replacement' using errcode = 'invalid_parameter_value';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('mw-sync-user:' || me::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(me::text || ':' || p_kind || ':' || p_id, 0));
  if exists (select 1 from public.mw_app_sync_deletions
      where athlete_id = me and record_type = p_kind and record_id = p_id) then
    return jsonb_build_object('state', case when p_replacement is null then 'already-deleted' else 'conflict' end);
  end if;
  select payload into prior from public.mw_app_sync_records
    where athlete_id = me and record_type = p_kind and record_id = p_id for update;
  if not found then return jsonb_build_object('state', 'missing'); end if;
  if prior is distinct from p_expected then return jsonb_build_object('state', 'conflict'); end if;
  if p_replacement is null then
    delete from public.mw_app_sync_records where athlete_id = me and record_type = p_kind and record_id = p_id;
    insert into public.mw_app_sync_deletions (athlete_id, record_type, record_id) values (me, p_kind, p_id);
    return jsonb_build_object('state', 'deleted');
  end if;
  if prior = p_replacement then return jsonb_build_object('state', 'unchanged'); end if;
  -- Never delete an existing record even if a generated temporary ID collides.
  loop
    temporary_id := 'validate-' || replace(gen_random_uuid()::text, '-', '');
    exit when not exists (select 1 from public.mw_app_sync_records where athlete_id = me and record_type = p_kind and record_id = temporary_id)
      and not exists (select 1 from public.mw_app_sync_deletions where athlete_id = me and record_type = p_kind and record_id = temporary_id);
  end loop;
  validated := jsonb_set(p_replacement, '{id}', to_jsonb(temporary_id));
  perform public.mw_sync_app_records(jsonb_build_array(jsonb_build_object('record_type', p_kind, 'record_id', temporary_id, 'payload', validated)));
  delete from public.mw_app_sync_records where athlete_id = me and record_type = p_kind and record_id = temporary_id;
  update public.mw_app_sync_records set payload = p_replacement
    where athlete_id = me and record_type = p_kind and record_id = p_id;
  return jsonb_build_object('state', 'updated');
end;
$$;
-- Deleting the whole backup also removes its deletion-marker metadata. The receipt remains
-- compatible with 0002 clients (deleted counts workout/food rows, not marker rows).
create or replace function public.mw_delete_app_sync_records()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); removed integer := 0;
begin
  if me is null then raise exception 'authentication required' using errcode = 'insufficient_privilege'; end if;
  perform pg_advisory_xact_lock(hashtextextended('mw-sync-user:' || me::text, 0));
  delete from public.mw_app_sync_records where athlete_id = me;
  get diagnostics removed = row_count;
  delete from public.mw_app_sync_deletions where athlete_id = me;
  return jsonb_build_object('deleted', removed);
end;
$$;
revoke all on function public.mw_delete_app_sync_records() from public, anon, authenticated;
grant execute on function public.mw_delete_app_sync_records() to authenticated;

revoke all on function public.mw_mutate_app_sync_record(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.mw_mutate_app_sync_record(text, text, jsonb, jsonb) to authenticated;
commit;

-- MONTE WO rebuild: opt-in, additive local-first account backup.
--
-- Standalone migration: it uses only Supabase's built-in Auth schema and roles; it does not depend on 0001_monte_wo.sql.
-- Check the target project's migration history before applying; the repository file alone does not imply remote state.
-- This does not replace D1, change Slumy, award ranks, or upload anything until an athlete signs in and chooses Sync.
-- Only completed rebuild-app workouts and nutrition entries are stored here. Plans, routines, water logs and profile
-- display names remain on-device. Each user can read only their own rows; record writes and backup deletion are
-- constrained RPCs that derive ownership from auth.uid(). No service-role key is needed by the app.

begin;

create table if not exists public.mw_app_sync_records (
  athlete_id   uuid not null references auth.users(id) on delete cascade,
  record_type  text not null check (record_type in ('workout', 'nutrition')),
  record_id    text not null check (record_id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$'),
  payload      jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ? 'id'
    and jsonb_typeof(payload->'id') = 'string'
    and payload->>'id' = record_id
    and pg_column_size(payload) < 16384
  ),
  created_at   timestamptz not null default now(),
  primary key (athlete_id, record_type, record_id)
);

alter table public.mw_app_sync_records enable row level security;

-- Reads are scoped to the authenticated user's own rows. No direct write policies exist.
drop policy if exists mw_app_sync_records_read_own on public.mw_app_sync_records;
create policy mw_app_sync_records_read_own on public.mw_app_sync_records
  for select to authenticated using (athlete_id = (select auth.uid()));

revoke all on public.mw_app_sync_records from public, anon, authenticated;
grant select on public.mw_app_sync_records to authenticated;

-- Insert-only idempotent merge. Replaying the same ID and JSON payload is safe; reusing an ID with different
-- content is a conflict and never overwrites the existing record. Input is capped to keep each request bounded.
create or replace function public.mw_sync_app_records(p_records jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  item jsonb;
  kind text;
  rid text;
  body jsonb;
  prior jsonb;
  exercise jsonb;
  set_item jsonb;
  saved integer := 0;
  already_saved integer := 0;
  total_sets integer;
  set_reps numeric;
  set_load numeric;
  calories_value numeric;
  protein_value numeric;
  carbs_value numeric;
  fat_value numeric;
  timestamp_text text;
begin
  if me is null then
    raise exception 'authentication required' using errcode = 'insufficient_privilege';
  end if;
  if p_records is null or jsonb_typeof(p_records) is distinct from 'array' then
    raise exception 'backup records must be a JSON array' using errcode = 'invalid_parameter_value';
  end if;
  if jsonb_array_length(p_records) < 1 or jsonb_array_length(p_records) > 100 then
    raise exception 'backup batch must contain 1–100 records' using errcode = 'invalid_parameter_value';
  end if;

  for item in select value from jsonb_array_elements(p_records) as incoming(value) loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise exception 'invalid backup record' using errcode = 'invalid_parameter_value';
    end if;
    if not (item ? 'record_type')
       or not (item ? 'record_id')
       or not (item ? 'payload')
       or (item - array['record_type', 'record_id', 'payload']) <> '{}'::jsonb then
      raise exception 'invalid backup record' using errcode = 'invalid_parameter_value';
    end if;
    kind := item->>'record_type';
    rid := item->>'record_id';
    body := item->'payload';
    if jsonb_typeof(item->'record_type') is distinct from 'string'
       or jsonb_typeof(item->'record_id') is distinct from 'string'
       or kind is null or kind not in ('workout', 'nutrition')
       or rid is null
       or rid !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$' then
      raise exception 'invalid backup record identity' using errcode = 'invalid_parameter_value';
    end if;
    if jsonb_typeof(body) is distinct from 'object' then
      raise exception 'invalid backup record shape' using errcode = 'invalid_parameter_value';
    end if;
    if jsonb_typeof(body->'id') is distinct from 'string'
       or body->>'id' is distinct from rid
       or pg_column_size(body) >= 16384 then
      raise exception 'invalid backup record shape' using errcode = 'invalid_parameter_value';
    end if;

    if kind = 'workout' then
      if (body - array['id', 'name', 'completedAt', 'logs']) <> '{}'::jsonb
         or jsonb_typeof(body->'name') is distinct from 'string'
         or coalesce(char_length(btrim(body->>'name')), 0) not between 1 and 80 then
        raise exception 'invalid workout backup' using errcode = 'invalid_parameter_value';
      end if;
      if jsonb_typeof(body->'logs') is distinct from 'array' then
        raise exception 'workout logs must be a JSON array' using errcode = 'invalid_parameter_value';
      end if;
      if jsonb_array_length(body->'logs') > 40 then
        raise exception 'workout has too many movements' using errcode = 'invalid_parameter_value';
      end if;
      if jsonb_typeof(body->'completedAt') is distinct from 'string' then
        raise exception 'workout timestamp must be a string' using errcode = 'invalid_parameter_value';
      end if;
      timestamp_text := body->>'completedAt';
      if timestamp_text is null then
        raise exception 'workout timestamp is required' using errcode = 'invalid_parameter_value';
      end if;
      begin
        if not isfinite(timestamp_text::timestamptz) then
          raise exception 'workout timestamp must be finite' using errcode = 'invalid_parameter_value';
        end if;
      exception when others then
        raise exception 'invalid workout timestamp' using errcode = 'invalid_parameter_value';
      end;

      total_sets := 0;
      for exercise in select value from jsonb_array_elements(body->'logs') as movement(value) loop
        if jsonb_typeof(exercise) is distinct from 'object' then
          raise exception 'invalid workout movement' using errcode = 'invalid_parameter_value';
        end if;
        if (exercise - array['exercise', 'sets']) <> '{}'::jsonb
           or jsonb_typeof(exercise->'exercise') is distinct from 'string'
           or coalesce(char_length(btrim(exercise->>'exercise')), 0) not between 1 and 80 then
          raise exception 'invalid workout movement' using errcode = 'invalid_parameter_value';
        end if;
        if jsonb_typeof(exercise->'sets') is distinct from 'array' then
          raise exception 'workout sets must be a JSON array' using errcode = 'invalid_parameter_value';
        end if;
        if jsonb_array_length(exercise->'sets') > 20 then
          raise exception 'movement has too many sets' using errcode = 'invalid_parameter_value';
        end if;
        for set_item in select value from jsonb_array_elements(exercise->'sets') as logged_set(value) loop
          if jsonb_typeof(set_item) is distinct from 'object' then
            raise exception 'invalid workout set' using errcode = 'invalid_parameter_value';
          end if;
          if (set_item - array['reps', 'loadKg']) <> '{}'::jsonb
             or jsonb_typeof(set_item->'reps') is distinct from 'number'
             or jsonb_typeof(set_item->'loadKg') is distinct from 'number' then
            raise exception 'invalid workout set' using errcode = 'invalid_parameter_value';
          end if;
          set_reps := (set_item->>'reps')::numeric;
          set_load := (set_item->>'loadKg')::numeric;
          if set_reps not between 1 and 100
             or trunc(set_reps) <> set_reps
             or set_load not between 0 and 1000
             or round(set_load, 2) <> set_load then
            raise exception 'workout set values are outside the allowed range' using errcode = 'invalid_parameter_value';
          end if;
          total_sets := total_sets + 1;
          if total_sets > 100 then
            raise exception 'workout has too many total sets' using errcode = 'invalid_parameter_value';
          end if;
        end loop;
      end loop;
      if total_sets < 1 then
        raise exception 'completed workouts must contain at least one set' using errcode = 'invalid_parameter_value';
      end if;
    else
      if (body - array['id', 'name', 'calories', 'proteinG', 'carbsG', 'fatG', 'loggedAt', 'source', 'basis', 'sourceUrl']) <> '{}'::jsonb
         or jsonb_typeof(body->'name') is distinct from 'string'
         or coalesce(char_length(btrim(body->>'name')), 0) not between 1 and 80
         or jsonb_typeof(body->'calories') is distinct from 'number'
         or jsonb_typeof(body->'proteinG') is distinct from 'number'
         or jsonb_typeof(body->'carbsG') is distinct from 'number'
         or jsonb_typeof(body->'fatG') is distinct from 'number' then
        raise exception 'invalid nutrition backup' using errcode = 'invalid_parameter_value';
      end if;
      calories_value := (body->>'calories')::numeric;
      protein_value := (body->>'proteinG')::numeric;
      carbs_value := (body->>'carbsG')::numeric;
      fat_value := (body->>'fatG')::numeric;
      if calories_value not between 0 and 5000
         or trunc(calories_value) <> calories_value
         or protein_value not between 0 and 500
         or carbs_value not between 0 and 500
         or fat_value not between 0 and 500
         or (calories_value = 0 and protein_value = 0 and carbs_value = 0 and fat_value = 0) then
        raise exception 'nutrition values are outside the allowed range' using errcode = 'invalid_parameter_value';
      end if;
      if body ? 'source' and (jsonb_typeof(body->'source') is distinct from 'string'
         or coalesce(char_length(btrim(body->>'source')), 0) not between 1 and 80) then
        raise exception 'invalid nutrition source' using errcode = 'invalid_parameter_value';
      end if;
      if body ? 'basis' and (jsonb_typeof(body->'basis') is distinct from 'string'
         or coalesce(char_length(btrim(body->>'basis')), 0) not between 1 and 100) then
        raise exception 'invalid nutrition basis' using errcode = 'invalid_parameter_value';
      end if;
      if body ? 'sourceUrl' and (jsonb_typeof(body->'sourceUrl') is distinct from 'string'
         or lower(body->>'sourceUrl') !~ '^https://'
         or char_length(body->>'sourceUrl') > 300) then
        raise exception 'invalid nutrition source URL' using errcode = 'invalid_parameter_value';
      end if;
      if jsonb_typeof(body->'loggedAt') is distinct from 'string' then
        raise exception 'nutrition timestamp must be a string' using errcode = 'invalid_parameter_value';
      end if;
      timestamp_text := body->>'loggedAt';
      if timestamp_text is null then
        raise exception 'nutrition timestamp is required' using errcode = 'invalid_parameter_value';
      end if;
      begin
        if not isfinite(timestamp_text::timestamptz) then
          raise exception 'nutrition timestamp must be finite' using errcode = 'invalid_parameter_value';
        end if;
      exception when others then
        raise exception 'invalid nutrition timestamp' using errcode = 'invalid_parameter_value';
      end;
    end if;

    select payload into prior
      from public.mw_app_sync_records
      where athlete_id = me and record_type = kind and record_id = rid
      for update;
    if found then
      if prior = body then
        already_saved := already_saved + 1;
      else
        raise exception 'backup record conflict: a different payload already exists for this ID'
          using errcode = 'unique_violation';
      end if;
    else
      begin
        insert into public.mw_app_sync_records (athlete_id, record_type, record_id, payload)
          values (me, kind, rid, body);
        saved := saved + 1;
      exception when unique_violation then
        select payload into prior
          from public.mw_app_sync_records
          where athlete_id = me and record_type = kind and record_id = rid;
        if prior = body then
          already_saved := already_saved + 1;
        else
          raise exception 'backup record conflict: a different payload already exists for this ID'
            using errcode = 'unique_violation';
        end if;
      end;
    end if;
  end loop;
  return jsonb_build_object('saved', saved, 'alreadySaved', already_saved);
end;
$$;

-- Athlete-initiated deletion of their own backup. Local device records remain untouched.
create or replace function public.mw_delete_app_sync_records()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  removed integer := 0;
begin
  if me is null then
    raise exception 'authentication required' using errcode = 'insufficient_privilege';
  end if;
  delete from public.mw_app_sync_records where athlete_id = me;
  get diagnostics removed = row_count;
  return jsonb_build_object('deleted', removed);
end;
$$;

revoke all on function public.mw_sync_app_records(jsonb) from public, anon;
revoke all on function public.mw_delete_app_sync_records() from public, anon;
grant execute on function public.mw_sync_app_records(jsonb) to authenticated;
grant execute on function public.mw_delete_app_sync_records() to authenticated;

commit;

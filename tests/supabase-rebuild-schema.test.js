// Security contract for the additive local-first sync migration. This is static review; it does not claim the SQL ran remotely.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const SQL = readFileSync(new URL('../migrations/supabase/0002_rebuild_local_sync.sql', import.meta.url), 'utf8');
const migrationPath = new URL('../migrations/supabase/0002_rebuild_local_sync.sql', import.meta.url).pathname;
const code = SQL.split('\n').map((line) => line.replace(/--.*$/, '')).join('\n');

test('rebuild sync migration parses with PostgreSQL grammar when the audit parser is installed', () => {
  const parser = '/tmp/pgvenv/bin/python';
  if (!existsSync(parser)) {
    assert.ok(SQL.length > 5000, 'migration exists; CI can install pglast for full grammar parsing');
    return;
  }
  const count = execFileSync(parser, ['-c', 'import pglast,sys;print(len(pglast.parse_sql(open(sys.argv[1]).read())))', migrationPath], { encoding: 'utf8' }).trim();
  assert.ok(Number(count) >= 10, `expected migration statements, parsed ${count}`);
});

test('rebuild sync stores only bounded workout/nutrition records and requires owner RLS', () => {
  assert.match(code, /create table if not exists public\.mw_app_sync_records/);
  assert.match(code, /record_type\s+text not null check \(record_type in \('workout', 'nutrition'\)\)/);
  assert.match(code, /primary key \(athlete_id, record_type, record_id\)/);
  assert.match(code, /payload \? 'id'[\s\S]*jsonb_typeof\(payload->'id'\) = 'string'/);
  assert.match(code, /pg_column_size\(payload\) < 16384/);
  assert.match(code, /pg_column_size\(body\) >= 16384/);
  assert.match(code, /alter table public\.mw_app_sync_records enable row level security/);
  assert.match(code, /for select to authenticated using \(athlete_id = \(select auth\.uid\(\)\)\)/);
  assert.doesNotMatch(code, /create policy[^;]+for (insert|update|delete)/i);
  assert.match(code, /revoke all on public\.mw_app_sync_records from public, anon, authenticated/);
  assert.match(code, /grant select on public\.mw_app_sync_records to authenticated/);
});

test('writes are bounded, owner-derived, idempotent and refuse changed IDs', () => {
  const start = code.indexOf('function public.mw_sync_app_records');
  const end = code.indexOf('create or replace function public.mw_delete_app_sync_records');
  const fn = code.slice(start, end);
  assert.match(fn, /security definer/);
  assert.match(fn, /set search_path = public, pg_temp/);
  assert.match(fn, /me uuid := auth\.uid\(\)/);
  assert.match(fn, /jsonb_array_length\(p_records\) > 100/);
  assert.match(fn, /prior = body/);
  assert.match(fn, /backup record conflict/);
  assert.doesNotMatch(fn, /update public\.mw_app_sync_records/);
  assert.match(code, /grant execute on function public\.mw_sync_app_records\(jsonb\) to authenticated/);
  assert.match(fn, /jsonb_typeof\(p_records\) is distinct from 'array'/);
  assert.match(fn, /jsonb_typeof\(body->'id'\) is distinct from 'string'/);
  assert.match(fn, /completed workouts must contain at least one set/);
  assert.match(fn, /total_sets > 100/);
});

test('backup deletion has no target user parameter and can delete only auth.uid rows', () => {
  const start = code.indexOf('function public.mw_delete_app_sync_records');
  const fn = code.slice(start);
  assert.match(fn.slice(0, 400), /security definer[\s\S]*set search_path = public, pg_temp/);
  assert.match(fn, /me uuid := auth\.uid\(\)/);
  assert.match(fn, /delete from public\.mw_app_sync_records where athlete_id = me/);
  assert.doesNotMatch(fn.slice(0, 100), /p_athlete|p_user|target_id/);
});

test('backup migration is standalone, marked accurately and stays credential-free', () => {
  assert.match(SQL, /Standalone migration/);
  assert.match(SQL, /does not depend on 0001_monte_wo\.sql/);
  assert.doesNotMatch(SQL, /REQUIRES migrations\/supabase\/0001_monte_wo\.sql/);
  assert.doesNotMatch(SQL, /sb_publishable_|sb_secret_|service_role|https:\/\/\w+\.supabase\.co/i);
  assert.match(SQL.trimEnd(), /commit;$/);
});

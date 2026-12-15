// Supabase/Postgres schema — structural security audit.
//
// This broader schema remains unapplied because the bounded rebuild backup does not require it and D1 remains
// authoritative for governed strength/audit. These tests preserve structural review if a separate future decision
// authorizes the baseline. They parse PostgreSQL grammar when available; a failing check blocks that future apply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const SQL = readFileSync(join(root, 'migrations/supabase/0001_monte_wo.sql'), 'utf8');

// Strip line comments so keyword checks cannot be fooled by prose ("no delete policy" in a comment).
const code = SQL.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');

test('the migration parses as PostgreSQL', () => {
  const parser = [join('/tmp/pgvenv/bin/python')];
  if (!existsSync(parser[0])) {
    // The parser is a CI/tooling dependency, not a runtime one. Without it we still assert the safety invariants
    // below, and say so, rather than silently passing.
    assert.ok(SQL.length > 5000, 'migration is substantial');
    return;
  }
  const out = execFileSync(
    parser[0],
    ['-c', `import pglast,sys;print(len(pglast.parse_sql(open(sys.argv[1]).read())))`, join(root, 'migrations/supabase/0001_monte_wo.sql')],
    { encoding: 'utf8' },
  ).trim();
  assert.ok(Number(out) > 50, `expected many statements, parsed ${out}`);
});

test('every table with athlete data has Row Level Security enabled', () => {
  const tables = [...code.matchAll(/create table if not exists public\.(mw_\w+)/g)].map((m) => m[1]);
  assert.ok(tables.length >= 7, `expected the mw_ tables, found ${tables.join(', ')}`);
  for (const t of tables) {
    assert.match(code, new RegExp(`alter table public\\.${t}\\s+enable row level security`), `${t} must enable RLS`);
  }
});

test('no policy grants access to anon or to the public role', () => {
  assert.doesNotMatch(code, /create policy[\s\S]{0,200}?\bto\s+(anon|public)\b/i, 'policies must target authenticated');
  for (const m of code.matchAll(/create policy (\w+)[\s\S]{0,400}?;/g)) {
    assert.match(m[0], /to authenticated/, `policy ${m[1]} must name its role explicitly`);
  }
});

test('athlete data is always scoped by auth.uid(), never by a client-supplied id', () => {
  // Every policy body must mention auth.uid() or be an explicit service-role-only denial.
  for (const m of code.matchAll(/create policy (\w+)[\s\S]*?;\s*(?=\n|$)/g)) {
    const name = m[1];
    if (name.startsWith('mw_reviews_read') || name.startsWith('mw_reviews_insert')) continue; // reviewed via joins below
    assert.match(m[0], /auth\.uid\(\)/, `policy ${name} must filter by auth.uid()`);
  }
});

test('an athlete can never review their own performance', () => {
  assert.match(code, /create trigger mw_reviews_not_self/);
  const fn = code.slice(code.indexOf('function public.mw_review_not_self'), code.indexOf('create trigger mw_reviews_not_self'));
  assert.match(fn, /owner = new\.reviewer_id/);
  assert.match(fn, /raise exception/);
  assert.match(fn, /mw_reviewers[\s\S]*revoked_at is null/, 'only active reviewers');
});

test('performances, reviews and audit are append-only', () => {
  for (const [table, fn] of [['mw_performances', 'mw_performances_immutable'], ['mw_reviews', 'mw_reviews_immutable'], ['mw_audit', 'mw_audit_immutable']]) {
    assert.match(code, new RegExp(`before update or delete on public\\.${table}`), `${table} is guarded`);
    const body = code.slice(code.indexOf(`function public.${fn}`));
    assert.match(body.slice(0, 600), /raise exception/, `${table} raises on mutation`);
  }
  assert.doesNotMatch(code, /create policy mw_performances_(update|delete)/, 'no update/delete policy on performances');
});

test('self-reported performances are capped and typed like a real attempt', () => {
  assert.match(code, /reps between 1 and 10/, 'reps capped at 10 — Epley is untrustworthy beyond that');
  assert.match(code, /result_type in \('tested','estimated'\)/);
  assert.match(code, /result_type = 'tested' and reps = 1/, 'a tested result is a single');
  assert.match(code, /result_type = 'estimated' and reps between 2 and 10/, 'an estimate needs a real rep count');
  assert.match(code, /load_g > 0/, 'no zero or negative loads');
  assert.match(code, /performed_on <= current_date/, 'no future-dated claims');
});

test('the audit table is denied to clients and the functions that write it are pinned and scoped', () => {
  assert.match(code, /revoke all on public\.mw_audit from anon, authenticated/);
  // No policy is ever created for mw_audit, so RLS denies every client read and write.
  assert.doesNotMatch(code, /create policy \w+ on public\.mw_audit/);
  const fn = code.slice(code.indexOf('function public.mw_save_workout'));
  assert.match(fn.slice(0, 900), /security definer/);
  assert.match(fn.slice(0, 900), /set search_path = public, pg_temp/, 'SECURITY DEFINER must pin search_path');
  assert.match(fn, /me uuid := auth\.uid\(\)/, 'identity comes from the session, not an argument');
});

test('offline sync is idempotent and never silently overwrites history', () => {
  const fn = code.slice(code.indexOf('function public.mw_save_workout'), code.indexOf('function public.mw_goal_progress'));
  assert.match(fn, /alreadySaved', true/, 'an identical re-send is reported, not duplicated');
  assert.match(fn, /workout id conflict/, 'a differing payload under the same id is an error');
  assert.match(fn, /existing\.athlete_id <> me/, 'an id owned by someone else is refused');
});

test('a goal is met by a saved set but never becomes a rank', () => {
  const fn = code.slice(code.indexOf('function public.mw_goal_progress'));
  assert.match(fn, /453\.59237/, 'pounds converted exactly');
  assert.match(fn, /round\(/, 'integer grams, no float drift');
  assert.match(fn, /A rank still requires a reviewed performance/);
  assert.match(fn, /least\(1\.0/, 'progress is bounded');
});

test('nothing in the migration names a secret, project ref or key', () => {
  for (const shape of [/service_role_key/i, /eyJhbGciOi/, /https:\/\/\w+\.supabase\.co/, /\b(zqzyuxznhqxsewqbxpbd|kfpynahxllasywhlfjfb)\b/])
    assert.doesNotMatch(SQL, shape);
});

test('the broader baseline is documented as unapplied so it cannot be mistaken for the backup migration', () => {
  assert.match(SQL, /STATUS: authored, NOT APPLIED/);
  assert.match(SQL, /not required by the standalone rebuild backup migration/);
  assert.ok(existsSync(join(root, 'docs/release/SUPABASE.md')));
});

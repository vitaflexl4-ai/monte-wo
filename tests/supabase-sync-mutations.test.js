import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../migrations/supabase/0003_rebuild_sync_mutations.sql',import.meta.url),'utf8');
const code=sql.split('\n').map(line=>line.replace(/--.*$/,'')).join('\n');
test('mutation migration maintains ownership, compare-and-swap and anti-resurrection guards',()=>{
 assert.match(code,/me uuid := auth\.uid\(\)/);
 assert.match(code,/prior is distinct from p_expected/);
 assert.match(code,/for update/);
 assert.match(code,/mw_sync_app_records\(jsonb_build_array/);
 assert.match(code,/mw_app_sync_deletions enable row level security/);
 assert.match(code,/for select to authenticated using \(athlete_id = \(select auth\.uid\(\)\)\)/);
 assert.match(code,/before insert on public\.mw_app_sync_records/);
 assert.match(code,/pg_advisory_xact_lock/);
 assert.doesNotMatch(code,/create policy[^;]+for (insert|update|delete)/i);
 assert.match(code,/revoke all on function public\.mw_mutate_app_sync_record/);
 assert.match(code,/grant execute on function public\.mw_mutate_app_sync_record/);
 assert.match(sql.trimEnd(),/commit;$/);
});

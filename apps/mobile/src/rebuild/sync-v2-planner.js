// Pure three-way planner for sync-v2. Nothing here performs network or storage writes.
// Callers must apply local actions under their serialized storage lock only if their
// expected local payload is still current, and use the server CAS for cloud actions.
import { localSyncRecords, validateCloudRow, validateSuppressedCloudRecords, SESSION_CAP, MEAL_CAP } from './sync-model.js';
const validId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const key = row => `${row.record_type}\u0000${row.record_id}`;
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k=>`${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
const equal = (a,b) => canonical(a) === canonical(b);
function rowsMap(rows) {
  if (!Array.isArray(rows) || rows.length > SESSION_CAP + MEAL_CAP) throw new Error('Invalid sync record list.');
  const map = new Map();
  for (const row of rows) {
    const validated = validateCloudRow(row).record;
    const k = key(validated);
    if (map.has(k)) throw new Error('Duplicate sync record.');
    map.set(k, validated);
  }
  return map;
}
function deletionMap(items) {
  if (!validateSuppressedCloudRecords(items)) throw new Error('Invalid deletion marker list.');
  return new Set(items.map(key));
}
/**
 * Baseline records are scoped to one authenticated account. An absent or different-account
 * baseline is never interpreted as permission to overwrite/delete existing data.
 */
export function planSyncV2({accountId, baseline, current, remote, deletions}) {
  if (typeof accountId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountId)) throw new Error('Invalid account identity.');
  if (!current || !Array.isArray(current.sessions) || !Array.isArray(current.meals)) throw new Error('Invalid local records.');
  const suppress = deletionMap(current.suppressedCloudRecords || []);
  const tombstones = deletionMap(deletions);
  const local = rowsMap(localSyncRecords(current));
  const cloud = rowsMap(remote);
  if (baseline != null && (!baseline || typeof baseline !== 'object' || typeof baseline.accountId !== 'string' || !Array.isArray(baseline.records))) throw new Error('Invalid sync baseline.');
  const base = baseline?.accountId === accountId ? rowsMap(baseline.records) : new Map();
  for (const k of tombstones) if (cloud.has(k)) throw new Error('Cloud has both an active record and a deletion marker.');
  const result = { uploads:[], mutations:[], localChanges:[], unchanged:[], conflicts:[] };
  const keys = new Set([...local.keys(), ...cloud.keys(), ...base.keys(), ...tombstones, ...suppress]);
  for (const k of keys) {
    const l = local.get(k), r = cloud.get(k), b = base.get(k);
    const id = (l || r || b) ?? (() => { const [record_type,record_id] = k.split('\u0000'); return {record_type,record_id}; })();
    if (!validId.test(id.record_id)) throw new Error('Invalid sync record identity.');
    const identity = {record_type:id.record_type,record_id:id.record_id};
    const conflict = reason => result.conflicts.push({...identity,reason});
    if (tombstones.has(k)) {
      if (l && b && equal(l.payload,b.payload)) result.localChanges.push({...identity,action:'delete',expected:l.payload});
      else if (l) conflict('remote-deleted-local-unconfirmed');
      else result.unchanged.push(identity);
      continue;
    }
    if (suppress.has(k) && !l) {
      if (r && b && equal(r.payload,b.payload)) result.mutations.push({...identity,expected:r.payload,replacement:null});
      else if (r) conflict('local-deletion-unconfirmed');
      else result.unchanged.push(identity);
      continue;
    }
    if (l && r) {
      if (equal(l.payload,r.payload)) result.unchanged.push(identity);
      else if (!b) conflict('different-without-baseline');
      else if (equal(r.payload,b.payload)) result.mutations.push({...identity,expected:r.payload,replacement:l.payload});
      else if (equal(l.payload,b.payload)) result.localChanges.push({...identity,action:'replace',expected:l.payload,replacement:r.payload});
      else conflict('both-changed');
    } else if (l && !r) {
      if (b) conflict('cloud-record-missing');
      else result.uploads.push(l);
    } else if (!l && r) {
      if (b) conflict('local-record-missing');
      else result.localChanges.push({...identity,action:'restore',expected:null,replacement:r.payload});
    } else if (b) conflict('record-missing-on-both');
  }
  return result;
}

/** Apply one local action only if its expected snapshot is still present. */
export function applyLocalSyncAction(current, action) {
  const records = localSyncRecords(current);
  const present = records.find(row => key(row) === key(action));
  if (action.action === 'restore') {
    if (present || (current.suppressedCloudRecords || []).some(row => key(row) === key(action))) return {data:current,applied:false};
  } else if (!present || !equal(present.payload, action.expected)) return {data:current,applied:false};
  if (!['restore','replace','delete'].includes(action.action)) throw new Error('Invalid local sync action.');
  let replacement;
  if (action.action !== 'delete') replacement = validateCloudRow({record_type:action.record_type,record_id:action.record_id,payload:action.replacement});
  if (action.record_type === 'workout') {
    const sessions = current.sessions.filter(item => item.id !== action.record_id);
    if (replacement?.session) sessions.push(replacement.session);
    if (sessions.length > SESSION_CAP) throw new Error('Workout history is full. Local records were not changed.');
    return {data:{...current,sessions},applied:true};
  }
  if (action.record_type === 'nutrition') {
    const meals = current.meals.filter(item => item.id !== action.record_id);
    if (replacement?.meal) meals.push(replacement.meal);
    if (meals.length > MEAL_CAP) throw new Error('Meal history is full. Local records were not changed.');
    return {data:{...current,meals},applied:true};
  }
  throw new Error('Invalid local sync record type.');
}

/** Advance the baseline only for records whose local and remote values are identical. */
export function nextSyncBaseline(accountId, oldBaseline, current, remote, deletions) {
  // Reuse full validation and cross-account checks before computing any baseline.
  planSyncV2({accountId,baseline:oldBaseline,current,remote,deletions});
  const l = rowsMap(localSyncRecords(current)), r = rowsMap(remote), d = deletionMap(deletions);
  const out = oldBaseline?.accountId === accountId ? rowsMap(oldBaseline.records) : new Map();
  for (const [k, row] of r) if (l.has(k) && equal(l.get(k).payload,row.payload)) out.set(k,row);
  for (const k of d) if (!l.has(k)) out.delete(k);
  if (out.size > SESSION_CAP + MEAL_CAP) throw new Error('Sync baseline exceeds the record limit.');
  return {accountId,records:[...out.values()]};
}

export function localActionStillCurrent(current, action) {
  const row = localSyncRecords(current).find(item => key(item) === key(action));
  if (action.replacement === null) return !row && (current.suppressedCloudRecords || []).some(item => key(item) === key(action));
  return !!row && equal(row.payload,action.replacement ?? action.payload);
}

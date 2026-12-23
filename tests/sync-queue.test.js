// Offline sync queue (shared/sync-queue.js): the device record is the source of truth, uploads are retryable
// and idempotent by workout id, and failures are classified honestly rather than retried forever or dropped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createQueueState, enqueue, pendingIds, drain, queueStatus, prune, classifyFailure } from '../shared/sync-queue.js';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const err = (code) => Object.assign(new Error(code), { code });

test('sync: queueing is idempotent and ordered', () => {
  let s = enqueue(createQueueState(), A);
  s = enqueue(s, B);
  s = enqueue(s, A);
  assert.deepEqual(pendingIds(s), [A, B]);
});

test('sync: every pending workout uploads once and is marked done', async () => {
  const state = enqueue(enqueue(createQueueState(), A), B);
  const sent = [];
  const { state: after, outcomes } = await drain(state, async (id) => { sent.push(id); return { id }; });
  assert.deepEqual(sent, [A, B]);
  assert.equal(queueStatus(after).done, 2);
  assert.equal(queueStatus(after).pending, 0);
  assert.ok(outcomes.every((o) => o.result === 'synced'));
});

test('sync: an already-saved retry is success, not a duplicate (server idempotency)', async () => {
  const { state } = await drain(enqueue(createQueueState(), A), async (id) => ({ id, alreadySaved: true }));
  assert.equal(queueStatus(state).done, 1);
});

test('sync: a network failure keeps the item pending and stops draining (no queue burn)', async () => {
  const state = enqueue(enqueue(createQueueState(), A), B);
  let calls = 0;
  const { state: after, outcomes } = await drain(state, async () => { calls++; throw err('network-unavailable'); });
  assert.equal(calls, 1, 'stops at the first retryable failure to preserve order');
  assert.equal(queueStatus(after).pending, 2);
  assert.equal(outcomes[0].result, 'retry');
});

test('sync: auth failures park the item as blocked; bad payloads are rejected, never dropped silently', async () => {
  let s = enqueue(enqueue(createQueueState(), A), B);
  let r = await drain(s, async (id) => {
    if (id === A) throw err('session-expired');
    throw err('invalid-reps');
  });
  const st = queueStatus(r.state);
  assert.equal(st.blocked + st.rejected, 2);
  assert.equal(st.pending, 0);
  assert.ok(r.outcomes.some((o) => o.result === 'blocked') && r.outcomes.some((o) => o.result === 'rejected'));
});

test('sync: a retry after reconnect completes the remaining items exactly once', async () => {
  let offline = true;
  const send = async (id) => { if (offline) throw err('network-unavailable'); return { id }; };
  let { state } = await drain(enqueue(createQueueState(), A), send);
  assert.equal(queueStatus(state).pending, 1);
  assert.equal(state.items[0].attempts, 1);
  offline = false;
  ({ state } = await drain(state, send));
  assert.equal(queueStatus(state).done, 1);
  assert.equal(state.items[0].attempts, 2);
});

test('sync: failure classification is explicit', () => {
  assert.equal(classifyFailure(err('network-unavailable')), 'retry');
  assert.equal(classifyFailure(err('timeout')), 'retry');
  assert.equal(classifyFailure(err('session-expired')), 'blocked');
  assert.equal(classifyFailure(err('account-session-changed')), 'blocked');
  assert.equal(classifyFailure(err('invalid-load')), 'rejected');
  assert.equal(classifyFailure(new Error('???')), 'rejected');
});

test('sync: invalid ids are refused and pruning bounds growth', () => {
  assert.throws(() => enqueue(createQueueState(), "not-an-id"), /invalid-workout-id/);
  let s = createQueueState();
  for (let i = 0; i < 5; i++) {
    const id = `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, '0')}`;
    s = enqueue(s, id);
    s.items[s.items.length - 1].state = 'done';
  }
  s = enqueue(s, B);
  const pruned = prune(s);
  assert.equal(queueStatus(pruned).pending, 1);
  assert.ok(queueStatus(pruned).done <= 200);
});

test('baseline: sync-queue is hash-pinned like other shared contracts', () => {
  const p = 'shared/sync-queue.js';
  const baseline = JSON.parse(readFileSync(new URL('../docs/website/baseline.json', import.meta.url), 'utf8'));
  assert.equal(baseline[p], createHash('sha256').update(readFileSync(new URL('../' + p, import.meta.url))).digest('hex'),
    `${p} changed: update only that entry in docs/website/baseline.json`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { diagramCards } = require('../apps/mobile/src/rebuild/rank-diagram.js');
const ranks = [{ id: 'bati', name: 'Bati' }, { id: 'fo', name: 'Fò' }];

test('diagram preserves four independent discipline mappings and empty states', () => {
  const cards = diagramCards(null, ranks);
  assert.deepEqual(cards.map(c => c.id), ['curl', 'bench', 'squat', 'deadlift']);
  assert.ok(cards.every(c => c.state === 'unranked' && !c.verified && !c.provisional));
});
test('diagram keeps approved verified and provisional ranks separate and fails closed for drafts', () => {
  const cards = diagramCards({ cards: {
    curl: { approved: true, verifiedRankId: 'bati', provisionalRankId: 'fo', pending: true },
    bench: { approved: false, verifiedRankId: 'fo', provisionalRankId: 'bati' },
    squat: { approved: true, pending: true },
    deadlift: { approved: true, verifiedRankId: 'unknown' },
  } }, ranks);
  assert.equal(cards[0].verified, 'Bati'); assert.equal(cards[0].provisional, 'Fò'); assert.equal(cards[0].pending, true);
  assert.equal(cards[1].state, 'draft'); assert.equal(cards[1].verified, null);
  assert.equal(cards[2].state, 'review'); assert.equal(cards[3].state, 'unranked');
});
test('front and back artwork are correctly identified, including every density', () => {
  const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
  assert.equal(hash('apps/mobile/assets/blueprint/front.webp'), '372d68e284270ad74220681c8c9db65907e1e43c0eb774f8cb5fa1e79204a74c');
  assert.equal(hash('apps/mobile/assets/blueprint/back.webp'), 'e57ccd76c2fed78f91fce01295703aff575022dd6ed3e61c765c805e33d1f6d1');
  assert.equal(hash('apps/mobile/assets/blueprint/front@1x.webp'), hash('apps/mobile/assets/blueprint/front.webp'));
  assert.equal(hash('apps/mobile/assets/blueprint/back@1x.webp'), hash('apps/mobile/assets/blueprint/back.webp'));
  // Larger exports are pinned separately to prevent Metro selecting a reversed figure.
  for (const [file, expected] of Object.entries({
    'front@2x': '0ce8b908e7ff098c3d1f0f4927244158be6289b523ba7f1443f619fd5ae5604f', 'front@3x': 'e4c7350a93717f585d5388b44556880148b797d4f02104038801d8310157e4bf', 'back@2x': 'd1b199af646695ecdacfe839b75a10a29368a403a8fb8c2a9e79a995f783a15d', 'back@3x': 'a93d1624834508f7c3481efe2b530f600361a03c2d7fd95740ed70959d3a73de',
  })) assert.equal(hash(`apps/mobile/assets/blueprint/${file}.webp`), expected);
});

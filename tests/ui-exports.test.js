// ui export contract — every named import of the shared UI module must be a real export.
// An undefined component passes bundling and unit tests but crashes at first render (the
// Explore "black screen" bug: Intro/ActionRow were imported from ./ui where they never
// existed). This pins the whole class of mistakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const uiSource = readFileSync(join(root, 'apps/mobile/src/rebuild/ui.tsx'), 'utf8');

const exported = new Set();
for (const match of uiSource.matchAll(/export (?:async function|function|const|let|var) (\w+)/g)) exported.add(match[1]);
for (const match of uiSource.matchAll(/export \{([^}]+)\}/g)) {
  for (const name of match[1].split(',')) exported.add(name.trim().split(/\s+as\s+/).pop().trim());
}

function collectTsx(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsx(full));
    else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

test('ui: every named import of rebuild/ui resolves to a real export', () => {
  const sources = [
    ...collectTsx(join(root, 'apps/mobile/src/rebuild')),
    ...collectTsx(join(root, 'apps/mobile/src/app')),
  ];
  let checked = 0;
  for (const file of sources) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*["'](?:\.\/ui|\.\.\/\.\.\/rebuild\/ui|.*\/rebuild\/ui)["']/g)) {
      for (const raw of match[1].split(',')) {
        const name = raw.trim().split(/\s+as\s+/).pop().trim();
        if (!name || name.startsWith('type ')) continue;
        checked += 1;
        assert.ok(exported.has(name), `${file.replace(root, '')} imports "${name}" from rebuild/ui — not exported`);
      }
    }
  }
  assert.ok(checked >= 5, 'the import scan actually found imports to check');
});

test('ui: Intro and ActionRow exist exactly once (moved out of screens.tsx)', () => {
  const screens = readFileSync(join(root, 'apps/mobile/src/rebuild/screens.tsx'), 'utf8');
  assert.ok(exported.has('Intro') && exported.has('ActionRow'), 'ui.tsx exports both shared components');
  assert.doesNotMatch(screens, /function Intro\s*\(/, 'no private Intro copy left in screens.tsx');
  assert.doesNotMatch(screens, /function ActionRow\s*\(/, 'no private ActionRow copy left in screens.tsx');
});

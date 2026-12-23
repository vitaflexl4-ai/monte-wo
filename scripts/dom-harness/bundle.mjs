// Bundles the REAL apps/mobile/App.tsx into an ESM module that can run under happy-dom.
//
// Why this exists: tests/product-journey-browser.mjs needs Playwright Chromium, which cannot always be installed
// (the CDN is blocked in some sandboxes). This harness executes the actual component tree in a DOM, so the app's real
// behaviour — routing, state, persistence, copy — is verified without a browser binary.
//
// It is TEST TOOLING. The stubs under ./stubs stand in only for native modules that have no web implementation
// (secure store, file system, video, SVG renderer, and two native-only navigation internals).
//
// IMPORTANT: nothing heavy happens at module scope. Every import and path resolution happens inside bundle(), because
// a module-scope import of a native-backed package stalls inside node's per-file test-runner process.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const here = new URL('.', import.meta.url).pathname;
const mobile = join(here, '../../apps/mobile');
const root = join(here, '../..');

/** The modules replaced by stubs. Anything else must resolve for real. */
const STUBBED = [
  'expo-constants', 'expo-crypto', 'expo-font', 'expo-file-system', 'expo-document-picker',
  'expo-web-browser', 'expo-video', 'expo-auth-session', 'expo-secure-store', 'expo-application',
  'expo-device', 'expo-haptics', 'expo-sharing', 'expo-keep-awake',
];

function resolveFrom(id) {
  for (const base of [mobile, root]) {
    try {
      return require.resolve(id, { paths: [base] });
    } catch {}
  }
  throw new Error(`dom-harness: cannot resolve ${id} from apps/mobile or the repository root`);
}

/**
 * esbuild plugin replacing modules that have no web implementation. Resolving them here (rather than with `alias`)
 * keeps every replacement explicit and auditable: a reviewer can see exactly which native surface was stubbed.
 */
function stubNativeOnly() {
  return {
    name: 'stub-native-only',
    setup(build) {
      // Two native-only navigation internals (react-native-screens' unstable tabs) do not exist on web.
      build.onResolve({ filter: /^\.\/(TabsScreen|TabsHost)$/ }, () => ({ path: 'tabs', namespace: 'stub' }));
      build.onResolve({ filter: /react-native\/Libraries\/(Image\/resolveAssetSource|Utilities\/codegenNativeComponent|ReactNative\/AppContainer)$/ }, () => ({ path: 'rn', namespace: 'stub' }));
      build.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
        contents: args.path === 'tabs'
          ? 'export default null; export const TabsScreen = null; export const TabsHost = null;'
          : 'export default function resolveAssetSource(s) { return typeof s === "object" ? s : { uri: String(s) }; }\nexport const pickScale = () => 1;',
        loader: 'js',
      }));
    },
  };
}

/**
 * Build the app into an importable ESM module.
 * @param {string} outfile where to write the bundle
 * @param {{root?: string}} [options] repository root override (used by the tests)
 * @returns {Promise<string>} the bundle path
 */
export async function bundle(outfile, options = {}) {
  const esbuild = await import('esbuild');
  const repoRoot = options.root || root;
  const appDir = join(repoRoot, 'apps/mobile');

  // Written next to App.tsx so its relative imports resolve exactly as they do in the app.
  const entry = join(appDir, '.dom-harness-entry.tsx');
  writeFileSync(
    entry,
    [
      "import React from 'react';",
      "import { createRoot } from 'react-dom/client';",
      "import App from './App';",
      'const el = document.getElementById("root") as HTMLElement;',
      'createRoot(el).render(<App />);',
      '',
    ].join('\n'),
  );

  const alias = {
    'react-native': dirname(require.resolve('react-native-web/package.json', { paths: [appDir] })),
    // The stubs live outside apps/mobile, so their bare `react` import needs an explicit target.
    react: dirname(require.resolve('react/package.json', { paths: [appDir] })),
    'react-native-screens': join(here, 'stubs/screens.js'),
    'react-native-safe-area-context': join(here, 'stubs/safe-area.js'),
    'react-native-svg': join(here, 'stubs/svg.js'),
  };
  for (const name of STUBBED) alias[name] = join(here, `stubs/${name}.js`);

  try {
    await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      outfile,
      format: 'esm',
      platform: 'node',
      jsx: 'automatic',
      alias,
      plugins: [stubNativeOnly()],
      logLevel: 'error',
      define: { 'process.env.NODE_ENV': '"development"' },
      loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.ttf': 'empty' },
    });
  } finally {
    // The entry is generated; never leave it behind in the app directory.
    try { writeFileSync(entry, ''); } catch {}
  }
  return outfile;
}

/** Convenience for CLI use: `node scripts/dom-harness/bundle.mjs out.mjs` prints the path. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] || join(mobile, '.dom-harness-bundle.mjs');
  await bundle(out);
  console.log(out);
}

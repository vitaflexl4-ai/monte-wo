# vercel.json — why it is shaped this way

The JSON cannot carry comments, and Vercel's schema rejects unknown properties (a `"//"` key made every
deployment fail with `should NOT have additional property //`). The rationale lives here instead.

## The note that used to be the `//` key

MONTE WO on Vercel. The product is a fully generated static site in `public/` (`npm run build` writes HTML, JS, CSS and assets). There is no Vercel-side build: committing the generated output keeps Vercel and the Cloudflare Pages deployment byte-identical, and CI already fails if `public/` drifts from its sources. Vercel does not run Cloudflare Pages Functions: only the exact public nutrition endpoints are reverse-proxied to Cloudflare via `rewrites`; all other `/api/*` routes stay unavailable on Vercel. USDA credentials and lookup logic remain on Cloudflare. Do not add an `api/` directory here: server code is Cloudflare-specific.

## What each setting is for

| Setting | Why |
| --- | --- |
| `outputDirectory: public` | The product is a fully generated static site; there is no Vercel build step. |
| `framework: null`, empty build/install commands | Commit the generated output, so Vercel and Cloudflare serve identical bytes. |
| `cleanUrls` + `trailingSlash` | Every page is a directory with `index.html`; these keep `/strength/` canonical. |
| headers block | Security headers on every response; immutable caching for fingerprinted `/assets/`; `noindex` on the app export; `no-cache` on `/sw.js` so a worker update is never stuck. |
| redirects | `/app` and `/app/web` without a trailing slash would 404 against `trailingSlash`. |
| rewrites | Expo routes load the committed shell; two exact public nutrition endpoints proxy same-origin to Cloudflare, where USDA credentials stay server-side. No wildcard API tunnel or Vercel function is permitted. |

CI (`tests/hosting.test.js`) asserts these properties are present and that no unknown keys exist.

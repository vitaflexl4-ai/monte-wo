# MONTE WO — hosting on Vercel

**Status: production is deployed and READY; the Vercel target is a static mirror of committed `public/`.** The
production deployment was explicitly created after the config failure was fixed; ordinary releases remain a manual
owner action (`docs/release/RELEASE.md`). This file records exactly what exists and what it can and cannot serve,
so nobody mistakes the static host for the full Cloudflare-backed product.

Current production: `dpl_D2LBBYWS7Xn6b88wgtUSEDs8ymqp` (`ff8f142`), READY and PROMOTED. Aliases include
`monte-wo.vercel.app` and `monte-wo-vitaflex.vercel.app`; deployment URL:
`https://monte-ffyx1xwoh-vitaflex.vercel.app`. The current production artifact was deployed from
`arena/d7113947-monte-wo`; the configured production branch remains `main`, and project-level Git auto-deployments
remain disabled. The `monte-wo.vercel.app` domain is verified and Vercel reports no DNS misconfiguration. The Vercel
root redirects to `/app/web/`, so this deployment opens the mobile app rather than the marketing homepage.

First successful deployment: `dpl_6o61R961XJRXioQjGJUyrptuBzyJ` (`9d81af7`), 2026-12-13, READY in 3.5 s, staged
preview alias `monte-wo-git-arena-d7113947-monte-wo-vitaflex.vercel.app`. Every deployment before it failed —
see the history note below.

## What exists

| Item | Value |
| --- | --- |
| Vercel team | `vitaflex` (`team_ZwSwbkoHeaBV7kNEngZUWCKA`) |
| Project | `monte-wo` (`prj_VFLcVU6GKsh5IMK9yxKWgvoVuJlt`) |
| Git link | `vitaflexl4-ai/monte-wo`, production branch `main` |
| Framework preset | none (static) |
| Build/install command | none — Vercel serves the committed `public/` directory |
| Output directory | `public` |
| Auto-deployments | **disabled** at project level; deployments are created deliberately |
| Config | `vercel.json` at the repository root (headers, cache policy, redirects) |
| Vercel root URL | Redirects `/` to `/app/web/` so Vercel opens the mobile app; other committed website routes remain available. Cloudflare’s homepage is unchanged. |

## Why there is no Vercel build

`public/` is **generated and committed** (`npm run build` → `scripts/build_*.py`), and CI fails if it drifts from
its sources. Running a second build on Vercel would create a second, independent way for the site to be produced —
and two artifacts that can disagree. Serving the committed output makes Vercel and the Cloudflare Pages deployment
byte-identical by construction. This is a deliberate choice, not an omission.

## What Vercel serves, and what it cannot

| Route | On Vercel | Note |
| --- | --- | --- |
| `/`, `/tools/*`, `/strength-lab/*`, `/exercises/*`, `/methodology/*`, `/strength-ranks/*` | ✅ fully static | the whole public website |
| `/app/web/` (the Expo/React Native app, web export) | ✅ fully static | installable PWA, works offline via its service worker |
| `/downloads/` | ✅ static page + GitHub release links | release assets stay on GitHub, not Vercel |
| `/api/nutrition/foods`, `/api/nutrition/estimate` | ↪ proxied to Cloudflare Pages | exact same-origin rewrites only; USDA search requires the Cloudflare `USDA_FDC_API_KEY` secret; meal estimates remain unavailable until an AI provider is configured |
| Other `/api/*` (waitlist, Strength Index, mobile account sync) | ❌ **not available** | these Cloudflare Pages Functions + D1 routes are not proxied to Vercel |

**The consequence must stay visible:** Vercel has no serverless API or secrets. Its two narrowly scoped public nutrition
routes are reverse-proxied to the authoritative Cloudflare Pages API so the web app can make same-origin food searches;
Cloudflare still owns the USDA key and performs the upstream request. The app continues to show *"On this device"* for
account sync, and rank verification/account services remain Cloudflare-only. The static Vercel mirror is not the full
product.

## Security headers

Set in `vercel.json`: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`,
`Permissions-Policy` (camera/mic/geolocation denied), HSTS with preload, immutable caching for `/assets/*`,
`noindex` on the app shell (matching the Cloudflare `_headers`), and `no-cache` for the service worker so an
update is never served stale.

## Deploying (owner action)

```sh
# preview only — never promote to production without explicit approval
gh workflow run vercel-preview.yml        # or: npx vercel deploy --preview
```

Production promotion, custom domains and DNS are owner-only actions and are intentionally **not** configured.
Adding a domain (`montewo.com` or similar) also requires updating `content/website/site.json` `publicOrigin`
so canonical URLs and the sitemap match the real origin.

## Keeping the two hosts honest

`tests/hosting.test.js` asserts that `vercel.json` stays static-only (no `api/` directory, no build command that
could fork the output), that the header set matches the site's Cloudflare `_headers` intent, and that no secret or
project identifier that is not already public leaks into the repository.

## Deployment history note (2026-12-13)

Every deployment of this project up to `9d81af7` ended in `ERROR` before the build started, with:

```
The `vercel.json` schema validation failed with the following message:
should NOT have additional property `//`
```

`vercel.json` carried a `"//"` key holding the rationale for the hosting config, because JSON has no comments and
Vercel's schema rejects unknown properties. The failure is a *config* error, so those runs show `ERROR` with no
build log — easy to read as an outage rather than a schema violation.

The rationale moved to `docs/release/VERCEL-NOTES.md`, and `tests/hosting.test.js` now pins the set of keys Vercel
accepts, so an unknown property fails CI instead of a deployment.

The other half of the same silence: `.github/workflows/vercel-preview.yml` guarded a step with
`if: ${{ secrets.VERCEL_TOKEN != '' }}`, which GitHub does not allow. The whole workflow was rejected at parse time
and produced runs with zero jobs, so the manual preview path had never been attempted either. The token is passed
through `env` now and the script decides.

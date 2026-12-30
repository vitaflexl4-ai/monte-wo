# PR24 conflict reconciliation

Merged current `main` (96eaccf, through PR50) into the existing PR24 branch without switching branches or discarding either application's functionality.

- Retained current main's functional product/app sources, account/dashboard/native/web shells and newer API handlers. Verification recorded in preservation.json: exact bytes except the auth callback’s retained noindex and absolute social-image metadata; its auth script/body match main.
- Retained corporate build layer, Sony profile/portrait/book, Notebook editor/publication/analytics and unpublished content guards.
- Combined founder redirects with explicit Expo deep-link rewrites; kept main's security headers and app cache rules.
- Combined public/private route exclusions so corporate, account, dashboard and exported app pages are not rewritten as product marketing pages.
- Rebuilt conflicted generated pages using the integrated source, rather than choosing stale generated HTML wholesale.
- Kept dashboard offline assets and corporate cache additions; bumped cache version.
- Product navigation retains the newer Open the App link; original MONTE WO homepage remains at /monte-wo/ and corporate root retains its previous holding page.
- Latest redesign stays in previews/corporate; it was not promoted into the production website output.
- Historical byte-preservation fixtures remain intact. An explicit exact-hash merge exception registry covers upstream-approved product changes and the combined service worker/redirects. Combined API dispatcher has its own updated authorization pin.

Validation: build passed. Focused corporate/Notebook/identity/product/dashboard/preservation suite: **58 passed**. Additional native/agent/nutrition/Supabase/product tests: **51 passed, 2 skipped, 0 failed**. Tests overlap in places; counts are not claimed to be distinct coverage totals. Actual local D1 tests passed. No fresh visual-browser run was performed for this merge reconciliation.

A broad historical `npm test` attempt was stopped after it exceeded the foreground execution window; it exposed obsolete corporate tests expecting pre-hold portfolio/biography content. Those historical tests were not deleted or rewritten to pretend a full-suite pass. The targeted active preservation suite above passed. A complete green historical test suite is not claimed.

No Cloudflare provisioning, migration, DNS change or manual production deploy was performed as part of conflict resolution. Repository merge can independently trigger the repository's configured CI/deployment integrations.

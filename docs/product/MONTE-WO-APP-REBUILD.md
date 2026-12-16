# MONTE WO app rebuild — current implementation

The new app entry lives under `apps/mobile/src/app/` and its fresh feature implementation is in `apps/mobile/src/rebuild/`. It uses Expo Router with one React Native codebase for Android, iOS, and the browser export at `/app/web/`, served by Cloudflare Pages. Vercel remains a static mirror and does not host the Cloudflare Functions/API. The previous `apps/mobile/App.tsx` is no longer the application entry point; it remains as legacy reference code while the rebuild continues.

## Implemented vertical slice

- Responsive "Black Steel + Cobalt" interface: matte charcoal surfaces, logo-matched cobalt actions, restrained accessible red brand accents, and semantic green/amber feedback. The supplied MONTE WO emblem appears in the global training header and the full wordmark on Home; six bottom tabs are Workout, Home, Ranks, Nutrition, Friends, and Profile.
- Workout planning from starter routines and custom routines with the athlete's own movement list, an empty-workout flow, individual per-set reps/weight logging, and saving completed sessions. The creator-provided Limitless Split is available in Programs for free for now, with six training days, a seventh rest day, and prescribed set/rep guides carried into each active workout. Legacy aggregate session logs migrate to per-set records without changing their recorded count or values.
- Local activity summary, a date-accurate training-memory calendar, a seven-day primary-movement balance with a front/back bodygraph, per-discipline training estimates from real logged sets, and an exercise-by-exercise trend review comparing up to six logged exposures. Home highlights real recent workouts and seven-day sessions, sets, and training days; Profile shows the athlete's local training, comparable movement estimates, and today's entered food and water values. No streak or activity score is invented, and nutrition figures are not targets or advice. On web, state is stored in two alternating browser-storage slots; on native, the same versioned records use the app document directory. Invalid existing saves are not overwritten automatically.
- Ranks preserves four independent disciplines and labels standards DRAFT — NOT OFFICIAL. Local estimates never create awards. An enrolled pilot can optionally sign in through the same-origin mobile/PKCE bridge to read their authenticated D1 Strength Index profile; Provisional and MONTE Verified results remain distinct, and lookup does not submit performances or sync training data. A missing or unavailable D1 profile leaves local records available without implying an award.
- Nutrition supports manual meal and water logging with day-based totals, input bounds, removal of meal entries, and on-device persistence. It now searches the existing user-provided MONTE WO food records and Open Food Facts products, and has a same-origin USDA FoodData Central proxy seam; USDA lookup requires the server-side `USDA_FDC_API_KEY`. Source, basis, and source URL are retained with saved food entries where supplied. Results may be incomplete and do not represent every food, recipe, restaurant serving, or local dish; users must check serving size and labels. Search queries are sent to Open Food Facts and, when configured, MONTE WO's USDA proxy. Text meal descriptions have a bounded `POST /api/nutrition/estimate` review contract, but no AI provider is configured, so requests return an honest unavailable response and no estimate is fabricated or saved. AI suggestions, once connected, must be reviewed and confirmed. The app does not set targets or provide medical advice.
- Social areas display honest not-connected states instead of fabricated accounts, friends, feeds, or leaderboards.
- Profile includes optional email/password account controls when Supabase public configuration is present. It stays local-first: signing in alone uploads nothing. The athlete explicitly starts a validated merge/sync for completed rebuild-app workouts and food entries; routine/plan/water/display-name data stays on the device. Sync conflicts do not overwrite either copy. Sign-out preserves cloud records, and a separate confirmed action deletes only the signed-in user's cloud backup. Native sessions use SecureStore; web sessions use tab-scoped sessionStorage. Public sign-up is hidden unless `MONTE_WO_SUPABASE_SIGNUP_ENABLED=true`, and Supabase Auth settings must independently permit it.
- Tablet/landscape support enabled in Expo config. Production root redirect remains `/` → `/app/web/`.

## Not yet implemented or verified

The optional Supabase client, Profile controls, public-config route and bounded sync migration are implemented. Standalone migration `0002_rebuild_local_sync.sql` is applied to the selected project, with its table/RLS/RPC structure verified and zero rows; broader `0001_monte_wo.sql` remains unapplied. Supabase Auth sign-ups are disabled. No workouts or nutrition records have been migrated or synced. The app remains device-only in deployed builds until public config is set, the production Auth URL/redirects are provided, and authenticated read/write/delete behavior is tested. D1 remains authoritative for verified strength and audit; social features and account-backed plans remain unimplemented.

See `docs/release/SUPABASE.md` for the current setup state, local-first data scope, remaining environment requirements, and verification boundary.

## Build and verification

```sh
npm run typecheck --prefix apps/mobile
npm run test:build-safety --prefix apps/mobile
node --test apps/mobile/tests/rebuild-app.test.cjs
npm run export:web --prefix apps/mobile
npm run export:native --prefix apps/mobile
npm run build:webapp
```

`public/app/web/` is generated output. Regenerate it with `npm run build:webapp`; do not edit it by hand. Native exports are JavaScript bundles only, not signed installable iOS/Android packages.

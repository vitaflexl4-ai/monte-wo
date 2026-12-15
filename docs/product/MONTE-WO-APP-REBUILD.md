# MONTE WO app rebuild — current implementation

The new app entry lives under `apps/mobile/src/app/` and its fresh feature implementation is in `apps/mobile/src/rebuild/`. It uses Expo Router with one React Native codebase for Android, iOS, and the Vercel-hosted web export. The previous `apps/mobile/App.tsx` is no longer the application entry point; it remains as legacy reference code while the rebuild continues.

## Implemented vertical slice

- Responsive "Black Steel + Cobalt" interface: matte charcoal surfaces, logo-matched cobalt actions, restrained accessible red brand accents, and semantic green/amber feedback. The supplied MONTE WO emblem appears in the global training header and the full wordmark on Home; six bottom tabs are Workout, Home, Ranks, Nutrition, Friends, and Profile.
- Workout planning from starter routines and custom routines with the athlete's own movement list, an empty-workout flow, individual per-set reps/weight logging, and saving completed sessions. The creator-provided Limitless Split is available in Programs for free for now, with six training days, a seventh rest day, and prescribed set/rep guides carried into each active workout. Legacy aggregate session logs migrate to per-set records without changing their recorded count or values.
- Local activity summary, a date-accurate training-memory calendar, a seven-day primary-movement balance with a front/back bodygraph, per-discipline training estimates from real logged sets, an exercise-by-exercise trend review comparing up to six logged exposures, and profile display name. On web, state is stored in two alternating browser-storage slots; on native, the same versioned records use the app document directory. Invalid existing saves are not overwritten automatically.
- Ranks screen preserves MONTE WO's four independent disciplines and marks standards as draft; a one-rep-max estimate is explicitly not a rank.
- Nutrition supports manual meal and water logging with day-based totals, input bounds, removal of meal entries, and on-device persistence. It now searches the existing user-provided MONTE WO food records and Open Food Facts products, and has a same-origin USDA FoodData Central proxy seam; USDA lookup requires the server-side `USDA_FDC_API_KEY`. Source, basis, and source URL are retained with saved food entries where supplied. Results may be incomplete and do not represent every food, recipe, restaurant serving, or local dish; users must check serving size and labels. Search queries are sent to Open Food Facts and, when configured, MONTE WO's USDA proxy. Text meal descriptions have a bounded `POST /api/nutrition/estimate` review contract, but no AI provider is configured, so requests return an honest unavailable response and no estimate is fabricated or saved. AI suggestions, once connected, must be reviewed and confirmed. The app does not set targets or provide medical advice.
- Social areas display honest not-connected states instead of fabricated accounts, friends, feeds, or leaderboards.
- Tablet/landscape support enabled in Expo config. Production root redirect remains `/` → `/app/web/`.

## Not yet implemented

This is the first client-side vertical slice, not the complete requested production product. Sign-in, cross-device synchronization, social features, nutrition data services, and real account-backed plans still need the dedicated Monte-Wo backend. The Supabase project for Monte-Wo has not been provisioned; no Supabase or Slumy resources were changed during this rebuild work. The app does not claim that local records are cloud-backed.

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

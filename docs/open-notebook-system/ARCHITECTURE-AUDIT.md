# The Open Notebook — archive, administration and readership

## Pre-implementation architecture audit

Status: **planning/audit only; no system built or deployed in this task yet**. Source baseline e8f9571. This document is deliberately delivered before schema, runtime, authentication or tracking changes.

### Existing architecture and reusable components

| Area | Evidence | Implication |
|---|---|---|
| Public host | Domain-owning Cloudflare Pages project `vitaflex`, established guarded release workflow/publisher | Extend the same site; do not use generic npm deploy, which targets a different project. |
| Public publication | `scripts/sony_notebook.py`, `content/sony/open-notebook/articles.json`, `public/sony/open-notebook/` | Reuse renderer, permanent URLs, metadata, article/source labels and editorial visual system. Current manifest is empty. |
| Rendering/discovery | Python static build, publication routes returned to group build, preferred-host sitemap | Preserve server-readable articles and current canonical/SEO/noindex policy. Static output is a publication artifact, not private draft storage. |
| Current workflow | Draft/published manifest, approval flag, chronological archive, older/newer links, actual date validation, citations, optional modification date | Extend rather than replace, but this is not yet an administrator CMS. |
| Private CMS history | Prior repository reports explicitly refer to isolated untracked `blog-cms/` work; directory/source not present in current workspace or tracked tree | Cannot honestly claim it was inspected or reuse its runtime yet. Obtain its source/location before introducing a competing CMS. Never publish private drafts from it. |
| APIs | `functions/api/[[route]].js` dispatches separately gated waitlist, strength, mobile and Intelligence APIs | Add a separately namespaced Notebook handler only if needed; preserve existing dispatch/security. |
| Database architecture | Existing code supports Cloudflare D1 through DB/INTEL_DB bindings, with separate application schemas | Actual Notebook storage/binding is not established. Do not put analytics or CMS tables into an unrelated application's DB by assumption. |
| Authentication | Existing server-side Cloudflare Access RS256 verification and application-specific active-operator authorization | Reuse the Access identity model, not another password system. Notebook authorization must be explicit; unrelated app roles must not automatically gain publishing privileges. No local development bypass on public hosts. |
| Hosting bindings | Existing publisher downloads the current project configuration privately; source wrangler defaults are not definitive live bindings | Need a safe binding/readiness inventory before choosing production storage. Do not log secrets/downloaded config or alter existing bindings casually. |
| Analytics code | Scoped scan of generated public HTML/JS found no gtag/GA4/Cloudflare Insights initialization | No Notebook tracking provider verified in the site. Absence of a tag does not establish absence of all external provider accounts. |
| Account access | GA4, Search Console and Windsor connector lookups returned unsupported | No private analytics/property data available, no provider data sources inspected. Windsor not a dependency. |
| Supabase | Connected; project-list metadata returned one inactive auth project and one active project with an unspecified name | No evidence either is this publication's CMS/storage. No data/schema/auth settings read or modified, no project restored/created, no keys retrieved. Do not attach an unrelated database based on its availability alone. |

## Proposed implementation

### 1. Public archive extension
- Navigation label **THE OPEN NOTEBOOK**, preserve requested subtitle.
- Six exact categories in a single shared category registry.
- Static indexable article cards with title, excerpt, category/date, optional vetted image; latest published article highlighted.
- Accessible progressive enhancement for text search, category filtering and load-more (12 entries per batch). Preserve a usable no-JS archive; large libraries can use static paginated pages rather than transferring every full article.
- Permanent `/sony/open-notebook/<slug>/` URLs. Related articles use actual shared category/tags and exclude self/unpublished entries. Never fabricate a latest issue when empty.
- Extend SEO title/description separately from article title/excerpt; retain canonical/breadcrumb/social/BlogPosting graph, actual dates and sitemap rules.
- No visible redesign of biography/book/business surfaces. Add Notebook to existing personal navigation within mobile/desktop conventions.

### 2. Private editorial workflow
First inspect and extend the previous CMS if its source is supplied. If unavailable, recommend a small Notebook module in the existing Pages/Access architecture rather than a new platform or Supabase project.

Record model: stable internal ID, title, locked published slug/history, structured content, excerpt, required category, tags, local/approved image with alt, author, server-created timestamp, actual publication/modification times, state, SEO title/description, revision, approval metadata and audit trail. Store all draft/review/approval records in private storage, never under `public/` or committed to this public repository.

States: Draft → In Review → Approved → Published; reject direct Draft → Published. Editing approved content invalidates approval. Published edits require a new approved revision. Unpublish/archive must explicitly remove stale generated output, search index, related cards and sitemap references; test direct old URLs, not just archive visibility. For formerly published content agree on archive/tombstone/redirect handling rather than silently deleting valuable indexed work. Use optimistic revision checks, request size limits, CSRF/same-origin checks and server-side authorization on every mutation. No automatic editorial-agent publication.

Private preview must be authenticated and no-store/noindex, with no public draft JSON or preview tokens in URLs. Production publication remains an explicit owner-directed release/publish step; saving a draft must never trigger public deployment. Arena can continue the approved human-reviewed publishing workflow.

### 3. Analytics recommendation and dependencies
The simplest match to the existing hosting/auth model is an **optional first-party Notebook-only collector and private report module**, using already authorized suitable storage if present. Do not create/bind a new D1 or reuse unrelated D1 data without confirming the target and approving any additive schema. No paid provider required in the design, but hosting/storage quotas and any potential charges must be checked before activation. GA4 is an alternative if the owner has an established property, but provider setup/access and consent still need confirmation; its default events alone will not produce the requested reading metrics.

Build collection behind an explicit readiness/consent gate. Before activation, show “Tracking is not yet available” rather than charts of zeros. It is possible to build/test the UI and metric engine locally without claiming production collection. Windsor can consume authorized exports later, not gate basic tracking.

### Measurement contract (proposed, to be published with dashboard help)
- **Page views:** accepted eligible article page loads. One per page lifecycle; retries/repeated initialization share an event ID and deduplicate server-side. A deliberate refresh is another page load, not automatically another reader. BFCache restore does not automatically create another view.
- **Estimated unique readers:** distinct consented random first-party browser identifiers within the selected period. Not humans or known identities; multiple devices, cleared storage, blockers and denied consent affect coverage. Uniques must be recomputed over the whole period, not summed across days/articles. No fingerprinting or IP-derived identity.
- **Returning browsers:** consented IDs with eligible prior views within the retained measurement window; not proof the same human returned. If only session measurement is enabled, returning metric is unavailable.
- **Active engaged time:** visible, focused article time after recent user activity, accumulated in bounded intervals; pause background/idle tabs and cap per-view contribution. Use monotonic counters/deltas with idempotent updates, not a timer that counts an abandoned tab all night.
- **Engaged read:** at least 30 active seconds and at least 50% article-body progress on an eligible view. Engagement rate = engaged eligible views / eligible measured views. Report this as a view/session estimate, not unique humans.
- **Scroll:** greatest reached article-body progress; count each 25/50/75/90 milestone once per eligible view. Exclude header/footer height. Very short articles can meet scroll thresholds quickly, which is why scroll alone is not engagement.
- **Completed read estimate:** at least 90% article-body progress AND at least 30 active seconds. Distinguish completion events/views from distinct completing browser IDs where available. It does not prove comprehension.
- **Average engaged time:** total active seconds / eligible measured views (including 0-second eligible views); optionally a separate labelled mean among engaged views. Never silently switch denominators.
- **Sources:** classify referrer hostname into direct/unknown, search referral, social referral or other referral; separate bounded allowlisted UTM campaign/source/medium fields. No full referrer URL/query or arbitrary campaign text retained. “Direct” includes unknown/stripped sources. Search-engine referrer classification is not GSC query/impression data.
- **Bot/internal exclusions:** known user-agent/verified bot signals where available, rate/shape checks, server-side admin session exclusion and owner opt-out. State residual bot and nonconsenting-user limitations. Client event data can be forged; not billing/audience-audit grade.
- **Retention:** propose 90 days raw pseudonymous view-level data, longer aggregate trends only where reidentification risk is controlled. Yearly exact browser uniques are unavailable if the identity retention window cannot support them; never sum daily uniques to fake yearly readers.
- **Consent/minimization:** no tracking before opt-in for the proposed persistent-browser mode; respect withdrawal, GPC/DNT policy; provide clear local controls and a private-data deletion procedure. Do not collect names/emails/IPs, cross-site IDs or full user-agent strings as readership identity. Owner/privacy review required before enabling.

### 4. Private dashboard and monthly report
Protected HTML route proposed: `/sony/open-notebook/admin/`; proposed API namespace `/api/notebook/admin/*`. Private data must be server authenticated/authorized before response; hiding links/noindex alone is not protection. Existing Cloudflare Access must protect both route groups and the API must verify JWT signature/issuer/audience/expiry plus Notebook role allowlist. No secret/API key in frontend. No public preview protected only by browser localStorage.

Dashboard: period/granularity, article, category, source filters; views/estimated browser uniques/engaged reads/completions displayed separately; actual daily/weekly/monthly/yearly trends within data/retention limits; per-article comparison; coverage/readiness and collection-start dates; no provider/no-data/error distinct states. Compare comparable windows and flag incomplete periods. Calculate ratios from totals. Use bounded server-side aggregation and pagination, not raw event downloads to the browser.

Monthly report: actual published count, measured views, distinct browser estimates where supported, engaged read count, mean active seconds, top articles/category/source, prior-month comparison with coverage caveats, and factual observations/opportunities. No-data means unavailable; true measured zero is shown only after verified collection was active. Store operational readership reports in authenticated/private storage, not public Git.

## Acceptance plan before completion claims
1. Synthetic article fixtures only in temporary tests; actual public archive stays empty until content approved.
2. Search/category/pagination/latest/related tests including keyboard, mobile, empty states and no-JS; URLs and full content checked.
3. All editorial states and invalid transitions; approval invalidation/concurrent edit; private preview and old-route removal on unpublish; no drafts in public JSON, source map, sitemap or artifacts.
4. Anonymous/forged/expired/wrong-audience/unauthorized admin requests denied; CSRF and stored-XSS tests; no public-host local bypass.
5. Collector lifecycle, retry deduplication, refresh distinction, milestones, idle/background pause, withdrawal, internal/bot rejection, rate/body limits and malformed/forged inputs.
6. Independently calculated fixture metrics, correct unique/date aggregation, period/category/source filters and incomplete-data labels; report mirrors dashboard definitions.
7. Existing biography/book/identity SEO preserved with narrow authorized fixture updates, build + responsive tests.
8. **Production-only acceptance remains pending until authorized target storage/auth/consent configuration exists:** login as real owner, negative role test, opt-in real controlled article visit, verify exact accepted counts in private dashboard, confirm repeat/refreshed/withheld-consent behavior, and delete test records. Do not claim live readership before this.

## What is needed before choosing the private backend
- Location/source of the previous isolated `blog-cms/`, if still available, or confirmation it should not be reused.
- Identification of a suitable existing Notebook storage target and owner admin identity/role mapping; no credentials in chat.
- If reusing an existing Supabase project is intended, explicitly identify which project and its CMS role; a connected project list alone is not permission to change it.
- Consent/retention decision and authorized configuration/migration/deployment scope. No destructive migrations, new paid services or automatic article publishing proposed.

No claim of a completed archive upgrade, CMS, authenticated dashboard or real tracking is made by this audit. Next step is to resolve the previous-CMS source/backend decision, then implement against it with the above safeguards.

# The Open Notebook — deployment and verification report

This supersedes the stage-1 implementation status for the items below. It does **not** claim successful real owner login, real readership verification or historical data from before collection began.

## 1. Built and deployed
Production source: **55c915cd9a31d9562de52884e8e4771320ceae44** on existing Pages project **vitaflex**. Deployment **https://aa7a7443.vitaflex.pages.dev**, preview **https://0582575a.vitaflex.pages.dev**. Final release run **47139679529 — SUCCESS**, including guarded preview, all 53 sitemap URLs, production upload and direct-production Notebook safety checks. Later documentation-only commits do not require another deployment.

Release history: the initial core release `f2a41ee` uploaded successfully but its main-domain runner check hit the existing 403 limitation. The first history followup stopped at a preview sitemap 404 **before publishing production**. We corrected the sitemap function to use explicit `env.ASSETS.fetch`, verified it with actual local Wrangler Pages and a regression test, then repeated the unchanged strict preview/sitemap gate successfully. The final release verifies the direct production alias; the separate main-domain runner limitation remains documented below. No failed preview was promoted.

- Category/search/latest/load-more archive extensions, no-JS reading and related links.
- Protected custom editorial workspace: create/edit drafts; saved escaped preview; review; approval; explicit confirmed publish; explicit confirmed unpublish; archive non-live records; private export.
- Publication uses the exact saved approved D1 revision, not an automatically published agent draft. Confirmation requires typing `PUBLISH <slug>`. The action is audited with an optimistic revision guard. No agent or scheduled worker publishes anything.
- Unpublish requires `UNPUBLISH <slug>` and an on-screen warning: immediate archive/sitemap removal, permanent URL returns **410**, search removal may take time. Republish requires review and approval again. Previously published slugs remain locked.
- Public archive/article requests read **only published** D1 records; drafts/review/approved/archived data never enters public responses. Unknown URLs return 404, formerly published URLs return 410. Public publication responses use no-store to avoid serving stale retracted drafts. Sitemap augments existing 53 static URLs with currently published D1 articles.
- Custom opt-in browser engagement collector, D1 storage, private analytics tables/filters and last-calendar-month versus prior-month reporting.

No article, research citation, publication date, readership figure or first article was fabricated. The real archive remains intentionally empty.

## 2. Reused and preserved
Existing Cloudflare account, existing Pages project/custom domains, existing API dispatch, existing RS256 Access verifier, existing Sony design/styles, existing renderer/SEO regression checks and guarded preview→production publisher. Biography, portraits, book, Three Daily Wins, corporate hold pages, customer routes and unrelated Intelligence database remain intact. No DNS changes, hosting migration, database reset or unrelated migration.

## 3. Navigation placement
Public: `/sony/open-notebook/`, reachable from the existing Sony Notebook/archive link. Publication header reads THE OPEN NOTEBOOK. The private workspace is not advertised in public navigation or sitemaps.

## 4. Owner dashboard access and actual identity testing
**https://vitaflexbusinessgroup.com/sony/open-notebook/admin/**

Use **vitaflexl4@gmail.com** in Cloudflare's email-code flow. Enter the code only on Cloudflare's login page, never in chat.

Notebook-specific Access configuration now uses **one application/audience with two private destinations** (HTML and API) to avoid a separate API login breaking authenticated JavaScript/fetch:
- `vitaflexbusinessgroup.com/sony/open-notebook/admin`
- `vitaflexbusinessgroup.com/api/notebook/admin`

An exact-email allow policy applies; no wildcard/everyone bypass was added. The two initially created Notebook applications were consolidated into this one application; unrelated Intelligence Access applications were not touched. Server-side verification additionally checks a signed, unexpired Access JWT and the approved email. First successful verified owner login atomically enrolls the subject in a single-owner Notebook role table. Later subject changes require deliberate recovery; there is no local/public-host bypass.

**Verified:** actual main-domain Access login screen is reachable; direct production alias rejects unauthenticated admin HTML/API with 401. Real cryptographic tests reject wrong audience, expired token, wrong owner and absent role. **Not verified:** successful real owner authentication, email delivery and owner browser CRUD. Those require the owner's participation and are not represented as complete.

## 5. Exact services, native versus custom, costs
| Service | Use | State |
|---|---|---|
| Existing Cloudflare Pages `vitaflex` | Existing public site + Pages Functions | Deployed |
| Dedicated D1 `sony-open-notebook`, binding `NOTEBOOK_DB` | Private editorial documents/audit + consented measurement rows | Created, additive schemas applied, production binding configured |
| Cloudflare Access | Owner-only Notebook HTML/API | Configured; real owner sign-in pending |
| Worker `sony-notebook-retention` | Non-identifying completed-day totals, then hourly Notebook-only raw-row purge, cron `17 * * * *` | Deployed/scheduled; purge statement also ran during activation |
| Native Cloudflare Web Analytics | Existing account configurations | Domain association/ingestion still unverified; no duplicate beacon installed |
| Custom collector and dashboard | Views, browser estimates, active time, scroll, sources and comparisons | Deployed/configured; local correctness and safe deployed rejection paths tested, real readership not yet verified |

Free Access entitlement metadata was required before provisioning. No plan upgrade, paid CMS or paid subscription was requested or performed. Usage remains subject to existing Cloudflare plan quotas; this is not an unlimited-free-service promise or a claim that every account service was already on a Free plan. Workers/D1 operations can consume existing allowances. No GA4/GSC/Windsor account was connected. Custom engagement is **not** a native CWA custom-event feature.

## 6. Working/configured metrics and limitations
The authenticated dashboard provides date/article/category/source filters, overall and per-article/category/source/day/week/month/year measurements, a daily view chart, distinct consented browser estimates within retained detail, repeat measured browsers, active seconds, engaged/completed estimates, scroll 25/50/75/90 counts, most-read/engaged rankings and monthly prior-period change. Source-filtered article rows support comparing search-referred articles. Monthly reports include articles published, measured totals, most-read/engaging article, categories, sources and prior-period percentage changes where a nonzero baseline exists.

Contract:
- View = an eligible consented article page lifecycle. Intentional refresh is a new view; identical retries/update events reuse view ID and do not add views.
- Unique estimate = distinct opted-in random browser IDs in retained selection, **not people**. Daily uniques are not summed.
- Repeat browser = browser ID with more than one measured view in selected period, **not proof of a distinct return visit**.
- Engaged = ≥30 focused/visible/recently active seconds **AND** ≥50% article-body scroll.
- Completion estimate = ≥30 active seconds **AND** ≥90% article-body scroll.
- Average = active seconds divided by all eligible measured views, including zero; empty averages/rates are unavailable, not invented values.
- Sources = direct/search/social/external/campaign classes. No full referrer/query or free-text campaign field stored. Search attribution means referrer class, not Search Console impressions/rankings.
- Opt-in sample only; DNT/GPC respected, bot/internal filtering best effort. No names/emails/IP columns in readership records. Editorial owner identity is stored separately for authorization/audit.
- No identifier or event before consent. Consent explains that non-identifying daily totals may remain. Withdrawal requests deletion for that browser ID and clears local consent/identity. IDs/consent expire after 90 days.
- Detailed records older than 90 days are excluded immediately from queries. Physical deletion runs on collection and hourly, subject to scheduler availability; it is not an exact-to-the-second deletion guarantee.

**History/privacy limitations:** dates within retained detail use raw measurements and distinct browser IDs. Older ranges use hourly-refreshed non-identifying daily totals, with day/week/month/year grouping and averages/rates; long-range unique/repeat browser estimates are explicitly unavailable. No browser/view identifiers exist in the long-term totals. There is no historical backfill and no fabricated pre-installation annual report. Snapshots for completed retained days are transactionally refreshed before raw expiry; tests verify repeated refreshes do not double-count. Monthly report states measured facts and limitations, not invented editorial conclusions. The private article list is bounded at 200 (not a paginated large library); editor uses structured JSON sections, not rich text.

## 7. Verification and real data
- Build + **33 focused Node tests passed**, including actual local D1/Miniflare integration (not just mocked SQL), real RS256 test keys, editorial concurrency, approval invalidation, publish/unpublish/410 behavior, escaped content, duplicate event updates, refresh-versus-browser uniqueness, nonpublished event rejection, engaged/completed/average calculations, browser-ID deletion and preservation regressions.
- Additional retention integration verifies the real purge SQL removes an inserted synthetic 91-day-old row in an ephemeral local D1, long-period totals contain no identifiers, and repeated snapshot refreshes do not double-count.
- Browser tests passed mobile/desktop archive filtering/reset/load-more/no-JS and consent: no pre-consent identifier/request, decline sends nothing, opt-in initializes once, withdrawal requests deletion and clears identity. All browser/editorial fixtures are synthetic local/in-memory/routed data; none was published to production.
- Additional private-editor UI browser stubs passed desktop/mobile initialization, six categories, draft UI, dashboard rendering and no overflow/JavaScript errors. This is explicitly **not** a real authenticated owner session test.
- Existing hosted preview checks passed: all 53 sitemap URLs, approved profile/education/SEO, book, quiet corporate hold, responsive navigation and preservation, before production publication.
- Deployed direct alias tests independently confirmed public archive/script 200, private HTML/API 401, cross-origin collection 403. A valid-shaped nonexistent-article probe returned 404 without inserting a fabricated measurement. These checks establish the deployed custom collector is configured rather than reporting unavailable (503).
- Main-domain GET fetch separately confirmed public archive content and Access email-code login screen. The GitHub runner receives an existing **403** on main-domain public GET; independent verification records that failure rather than treating it as a successful main-domain end-to-end pass. No WAF/security policy was disabled or bypassed.
- **Real readership not verified:** there is no approved real published article yet. A test article was deliberately not published to generate fake "real" data. Native CWA ingestion remains unverified. There are no claimed real reader counts.

## 8. Remaining owner participation and permissions
1. Owner completes the Cloudflare login at the private URL and confirms the editor/dashboard loads; then verify a private draft create/save/preview/review without publishing test content.
2. Owner approves an actual article before its explicit publication. Only then can a real consented visit be verified end-to-end and appropriately distinguished from test/internal traffic.
3. Native CWA domain/ingestion verification still needs the correct site mapping; no duplicate tracker was installed.
4. Long-period exact unique/repeat browser estimates are intentionally unavailable after identity expiry. No view-growth claim is treated as proof of readership growth. Native provider ingestion and real owner/reader verification remain explicit acceptance gaps, not silently marked complete.

No additional Cloudflare write permission was needed for completed provisioning. Do not share credentials/login codes to finish owner testing. Production deployment and core collection configuration are complete; successful owner login and actual-reader recording must still be verified honestly.

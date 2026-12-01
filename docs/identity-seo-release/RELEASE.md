# Approved identity SEO release

## Owner-approved scope
After reviewing the audit, the owner approved metadata/schema/Notebook improvements and keeping four venture placeholders live but noindex. Owner clarified Sony Holmes is SEO-only. Deployment explicitly requested.

### Completed
- Homepage: standalone VitaFlex Business Group title, factual description, Organization/WebSite/WebPage/BreadcrumbList linked graph. Visible holding treatment unchanged.
- Sony: title `Sony Alexis | Personal Profile, Leadership & Learning`; factual education/interests/development/Haiti/business description; Person/ProfilePage/WebPage, organization/site references, portrait image reference and breadcrumbs. **Sony Holmes appears once, only as Person.alternateName.** No visible-body alias or meta-description alias. Search engines independently choose snippets; no promise of complete control over search display.
- Four venture pages: remain HTTP-accessible with existing content, now `noindex, follow`. Removed only their sitemap entries, not the pages. Search engines must recrawl; removal is not immediate or guaranteed at a particular time.
- Notebook: canonical/social image/Twitter metadata and CollectionPage/WebPage/CreativeWorkSeries/person/breadcrumb graph. Article template now supports actual publication/optional substantive modification dates, BlogPosting, author/source references and breadcrumbs. No articles or dates invented. Landing and future approved article routes are included in discovery build.
- Sitemap: 56 → **53** preferred URLs (four placeholders excluded, Notebook added). Robots unchanged; private exclusions intact.

## Exact public files changed
`public/index.html`, `public/sony/index.html`, `public/sony/open-notebook/index.html`, all four `public/ventures/*/index.html`, `public/sitemap.xml`, `public/group-routes.json`.

Generators: `scripts/identity_seo.py` (new factual graph helper), founder_page.py, build_group.py, venture_lock.py, sony_notebook.py. Added identity graph/policy validators and release tests; updated narrow preservation hashes for authorized metadata/manifests only, and release audit count to 53. Existing workflows/publisher gain hosted identity checks and current-production baseline pin; no infrastructure changes.

## Preservation and validation
- Every changed HTML **body is byte-for-byte identical** to the audited version (all seven HTML pages). Biography source, media source, all Three Daily Wins HTML/CSS/JS, private headers, robots and redirect configuration unchanged. Other application outputs unchanged. Evidence: scope-preservation.json.
- Build passed; **21 Node checks**, including six Python renderer tests, passed.
- Local browser suites passed: holding pages at five widths, Sony and Notebook at eight layouts each, book at seven widths; mobile/keyboard/no-JS/reduced-motion/navigation checks retained.
- Local audit passed all 53 sitemap URLs and metadata; graph checks validate JSON syntax, required node types, stable references, factual claim exclusions, breadcrumbs, canonical/social data, SEO-only alias, noindex policy and no invented publication dates.
- This is local semantic/structural validation, **not a claimed Google Rich Results or external Schema.org validator result**. It establishes neither indexing nor ranking.

## Measured before/after
| Item | Audited baseline | Implemented |
|---|---|---|
| Homepage title | Brand repeated twice | Single official brand name |
| Homepage description | Brand only | Factual developing-business context |
| Sony title | Sony Alexis / business brand | Distinct personal profile / leadership / learning |
| Sony Holmes | Meta description + Person alias | Person alias only; no visible body or meta-description occurrence |
| Venture placeholders | 4 indexable, in sitemap | 4 noindex, live URLs retained, out of sitemap |
| Sitemap | 56 URLs, no Notebook | 53 URLs, includes Notebook |
| Homepage graph | Organization / WebSite | Adds WebPage / BreadcrumbList |
| Sony graph | Person / ProfilePage / Organization | Adds explicit WebPage, image, WebSite, breadcrumbs |
| Notebook graph/social image | Absent | Publication/page/author/breadcrumb graph and social image/card |
| Visual biography and book | Approved | Byte-for-byte unchanged bodies/content |

No new traffic/ranking/CWV trend is claimed. Earlier Lighthouse observations remain a lab baseline, not an after-deployment improvement measurement.

## Outstanding / deliberately not changed
- **Cloudflare custom-domain challenges and permanent WWW/HTTP normalization:** require narrow existing-edge review/approval and actual crawler inspection. No DNS, WAF, hostname rules or security changes made. No claim that these issues are fixed by metadata.
- **GSC/Bing/GA4/Windsor:** no usable connector access; no verification, submission, URL Inspection, reporting integration or indexed-status claim. See ../identity-seo-audit/ACCOUNTS-AND-REPORTING.md for required access/exports and monthly report.
- **Verified social URLs:** still needed before any sameAs/profile edits.
- **New portrait:** original retained unchanged. Hero/social placement not confirmed, so no public image replacement made.
- Legacy MONTE WO helper-route decisions remain scoped follow-up, not silently changed.
- No inaugural article authorized or published.

Deployment outcome will be appended after guarded hosted-preview and production checks.

## Publication / verification progress
Run https://github.com/vitaflexl4-ai/monte-wo/actions/runs/46724864560 published **299630b379dbb1528eaa1a6cb9072d66a3c2e91a** after hosted-preview policy/schema/browser checks and all 53 sitemap URLs passed. Preview: https://13a31d77.vitaflex.pages.dev; production deployment: https://772d0be4.vitaflex.pages.dev.

Immediate post-publication verification on the production alias returned older `index, follow` metadata for a venture URL, so the guard failed. Do not claim that check passed. A fresh verification-only run is being used to check the alias independently; no security/canonical/indexability assertion is weakened and no extra deployment is triggered by this documentation commit.

## Final outcome — deployed and independently verified
Fresh verification https://github.com/vitaflexl4-ai/monte-wo/actions/runs/46725650202 **succeeded**. Production HTTP preservation/private API, identity graph and alias policy, four noindex pages, 53-URL sitemap/metadata audit, holding navigation, Three Daily Wins, Sony profile and Notebook browser suites all passed. No public output was changed between the initial post-publication failure and this successful verification. Evidence: production-verification.json and production-annotations.json.

Live content: https://vitaflex.pages.dev/sony/ and https://vitaflex.pages.dev/sony/open-notebook/. Canonical identity remains https://vitaflexbusinessgroup.com/. Verification establishes deployed content on the domain-owning Pages project, not universal custom-domain availability, Google/Bing index inclusion, or a resolution to the previously observed Cloudflare challenges. Outstanding account/edge/portrait decisions above remain explicit.

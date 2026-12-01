# Baseline measurements and evidence limits

## Reproducible sources
- Static inventory: `evidence/static-inventory.json`, generated from all 63 HTML files in the current checkout.
- Read-only hosted audit: https://github.com/vitaflexl4-ai/monte-wo/actions/runs/46641626271 — completed successfully. Run metadata in `evidence/hosted-audit-run.json`; observed headers/summary/mobile metrics in `evidence/hosted-audit-annotations.json`.
- The complete raw hosted HTTP rows and Lighthouse JSON files are retained in the run's `identity-seo-read-only-audit` artifact. Download from GitHub if needed. The sandbox could read GitHub API annotations but could not download the blob-hosted artifact; these local evidence files do not pretend to include its complete raw JSON.
- Initial audit run 46639357388 completed static/HTTP checks but its lab step failed; the subsequent successful run above provides the reported lab measurements. No performance values were inferred from that first failure.

## Mobile lab baseline — one observation per page, Lighthouse 12.8.2

Tests ran against **https://vitaflex.pages.dev**, not against the challenged custom domain. Lighthouse's mobile configuration was used on a hosted runner; a single run is sensitive to network/cache/runner variance. These are real laboratory observations, **not SEO scores, rankings or field Core Web Vitals**.

| Page | Lighthouse performance lab score | FCP | LCP | CLS | TBT | Speed Index |
|---|---:|---:|---:|---:|---:|---:|
| `/` | 100/100 | 1.2 s | 1.2 s | 0 | 0 ms | 1.2 s |
| `/sony/` | 97/100 | 1.3 s | 2.5 s | 0 | 0 ms | 1.3 s |
| `/sony/open-notebook/` | 100/100 | 1.3 s | 1.3 s | 0 | 0 ms | 1.3 s |

Interpretation: no broad redesign is justified by this lab baseline. Sony's portrait/LCP is the most useful image-performance area to preserve or improve when adopting the new portrait. Do not replace responsive compressed images with the 1.88 MB PNG. Scores do not imply the preferred hostname is accessible, indexed or ranks well. A thin homepage can score well on performance while communicating little identity.

**Field CWV:** not available. Need GSC/CrUX evidence with sufficient real-user samples, at the correct URL/origin and device. INP is not measured by the above TBT value. Do not claim a field pass from these lab results. Future comparisons should use comparable URL/origin, device/throttling/version and multiple-run distributions.

## HTTP baseline

63 requested paths on the domain-owning pages.dev host (the 56 sitemap entries plus Notebook, legacy helpers, explicit 404 document, founder redirect, robots and sitemap):
- 59 responses: **200**.
- 1 response: **301** (legacy founder redirect).
- 3 responses: **308** (extension-normalization paths, including `/website/cockpit.html`→`/website/cockpit` and `/website/home.html`→`/website/home`).
- Redirects were requested with `redirect: manual`; aggregate status counts do not validate every final destination or every external resource. Follow-up page-fetch retrieval confirms that the two extensionless legacy helper routes still expose content; they are not merely nonexistent source files. Their missing canonical/noindex treatment deserves a scoped decision, not blind deletion. `/404` retrieves the error document; an explicit error-document URL is not the same test as an arbitrary unknown URL's HTTP status.

For **both HTTPS preferred and WWW custom-domain hosts**:
- Homepage, `/sony/`, and `/sitemap.xml`: **403**, `cf-mitigated: challenge`, title “Just a moment…”, no canonical.
- `/robots.txt`: **200**.
- HTTP robot requests redirect **301 to HTTPS on the same hostname**, including WWW remaining WWW. The other probed HTTP URLs were challenged before a canonical redirect was observed.

Important distinction: `noindex,nofollow` appeared in the **challenge page**, not in the approved profile's actual content. Do not report that as a new permanent noindex directive on Sony's biography. The separate page-fetch tool retrieved actual preferred-domain content. This demonstrates different request treatment, not universal outage or proof about authenticated search-engine crawlers. Review existing security logs and real webmaster inspection before changing anything.

## Static baseline

| Check | Observed |
|---|---|
| Generated HTML files | 63 |
| Sitemap URLs | 56, all unique, preferred HTTPS non-WWW |
| Pages with one title element | 63/63 |
| Pages with one H1 | 63/63 |
| Duplicate title groups | 1 group: exercises + legacy cockpit template |
| Identical visible-text venture pages | 4 |
| Homepage approximate visible words | 22 (includes navigation/footer) |
| Venture approximate visible words | 24 each |
| JSON-LD parse errors | 0; semantic/external validation not completed |
| Rendered images without alt attribute | 0 |
| Missing dimensions | 2 dynamic placeholder image elements, no src; inspect loaded behavior before concluding layout shift |
| Missing substantive personal publication in sitemap | `/sony/open-notebook/` |
| Static unresolved fragments | 9 private SPA router fragments; not confirmed broken public links |

Word counts are diagnostic approximations, not thresholds for ranking or automatic thin-content penalties. Syntax validity is not real-world entity verification. Explicit robots meta is not mandatory for public indexing: Notebook's absent robots meta does not mean it is blocked.

## Current monthly SEO report — measurement readiness baseline

| Requested section | Current actual status |
|---|---|
| Branded visibility | Public search samples collected; no reliable branded impression/ranking time series available. |
| Organic performance | Not available: no GA4/GSC/Bing export or usable connector access. |
| Queries containing Sony Alexis | Not available as owned-property performance data. Public namesake observations documented in audit; not attributed to the owner. |
| Queries containing VitaFlex | Not available as owned-property performance data. Generic-name ambiguity documented, not a measured brand share. |
| Top-performing pages | Not available; do not infer popularity from page length or lab performance. |
| Indexing problems | Coverage and selected canonicals unknown. Technical risk: challenge responses, placeholder indexing policy, Notebook sitemap omission, legacy helper ambiguity. |
| Technical issues | Actual baseline in the tables above. |
| Backlinks/referring domains | Not available; no invented growth or authority score. |
| Content opportunities | Genuine monthly learning journal and clearer factual business identity; query-driven prioritization awaits data. |
| Next actions | Obtain approvals and external access; review domain challenges/redirects; then metadata/schema/discovery improvements and measured follow-up. |

No before/after traffic or ranking claim is possible: **no public SEO implementation has been performed in this audit phase**. The account checklist and reusable monthly reporting specification are in `ACCOUNTS-AND-REPORTING.md`.

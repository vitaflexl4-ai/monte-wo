# External access and monthly measurement plan

## Access actually checked
Connector lookups for Google Search Console, Bing Webmaster Tools, Google Analytics and Windsor.ai each returned `unsupported` in this session. No usable connector was exposed. This does **not** establish whether you already have accounts or verified properties outside Arena. No property lists, private queries, traffic, indexing reports, backlinks or Windsor data-source lists were accessible. No account changes, new analytics installation or sitemap submissions were made. LinkedIn, YouTube and Instagram connector lookups also returned `unsupported`; no account settings were accessed or changed. Exact owner-controlled profile URLs and ownership confirmation are still needed.

Notion and Supabase being enabled does not provide search-engine or analytics access. No credentials are requested in chat, and no paid account is required for this audit.

## Exactly what is needed

| Service | Owner action / evidence needed | Intended use |
|---|---|---|
| Google Search Console | Existing verified **Domain property `vitaflexbusinessgroup.com`** preferred; otherwise owner creates it and completes Google's provider/DNS verification, with any DNS work separately approved. Provide authorized read-only integration access if supported, or exports/screenshots from Performance, Page indexing, Sitemaps, Links, Core Web Vitals, and URL Inspection for `/`, `/sony/`, Notebook and both hostname variants. | Search queries, pages, country/device, impressions, clicks, CTR; Google's selected canonical, last crawl, indexing reason. Verification and submission are not proof of indexing. |
| Bing Webmaster Tools | Owner verifies/imports the same site using the official interface. Provide supported authorized read access or Search performance, Site Explorer/URL Inspection, Sitemap and crawl exports. | Bing-specific visibility, crawl and indexing findings. Do not merge Bing average position with Google as one ranking. |
| GA4 | Confirm the real GA4 property ID and web-stream domain, whether tracking is already installed, and consent/privacy requirements. Provide authorized Viewer integration access or channel/landing-page/key-event exports. No need to disclose passwords or tokens. | Organic/referral/social sessions, engagement and real key events. GA4 cannot reconstruct uncollected history or expose Google's withheld organic query data. |
| Windsor.ai | Owner confirms an existing workspace/plan, approved destination and available connectors. Authorize GSC/GA4 sources inside Windsor only if supported by that account and approved; provide an authorized connector/export here. | Consolidate actual metrics, not control rankings. Do not provision or upgrade a paid plan. No Windsor integration or populated dashboard is claimed. |
| Official social accounts | Exact owner-controlled profile URLs for personal versus business accounts, and confirmation of which public names are intentional. | Verify identity before any `sameAs` link or profile edits. No ownership inferred from name matches; no fake or duplicate accounts. |
| Cloudflare | Existing administrator reviews custom-domain security events and redirect configuration; provide redacted findings or authorize a narrow review through existing tooling. | Diagnose observed challenges and confirm verified-bot handling/hostname redirects. No blanket WAF disabling, security bypass or DNS changes authorized by this audit. |

If direct integrations are not available, upload non-sensitive CSV exports. Keep account credentials and raw private analytics out of this public Git repository. Store future operational reports in an owner-approved private destination; this repo contains only the public technical audit and an unpopulated reporting specification.

## Monthly report template — all performance values currently **not available**

Period: owner-selected calendar month; comparison: previous month and same month last year where collected. Record timezone, property, filters, data freshness, and source for each table. Use `not available`, never 0, when data is missing.

1. **Branded search visibility**: GSC and Bing impressions/clicks/CTR for exact full-name and full-business-name buckets, by engine, country and device. Position is a query-specific average, not a fixed rank.
2. **Organic performance**: GA4 organic sessions/users/engagement and approved key events, compared with GSC clicks without pretending they are the same metric.
3. **Sony Alexis queries**: query, impressions, clicks, CTR, average position, landing URL and prior-period change. Use real query exports only.
4. **VitaFlex queries**: same fields; inspect ambiguity rather than assigning every generic VitaFlex search to this business.
5. **Top pages**: landing page, search clicks/impressions and GA4 organic engagement/key events; label sources and aggregation separately.
6. **Indexing**: submitted versus indexed where reported; exclusions with reasons, Google-selected/user canonical, last inspection, sitemap state and crawl errors.
7. **Technical issues**: new/resolved errors, HTTP/challenge evidence, redirect chains, broken links, schema checks and mobile lab/field observations.
8. **Backlinks/referring domains**: actual GSC/Bing link exports, new/lost evidence if available, official-profile links; do not invent authority or toxicity scores. Search-engine link exports are samples, not complete inventories.
9. **Content opportunities**: actual relevant query demand plus Sony's genuine learning priorities; no mass-generated pages.
10. **Next actions**: priority, owner, dependency, approval, target date and result. No artificial ranking promise.

### Query classification
- Normalize case/spacing; preserve original query for inspection.
- Personal core: `Sony Alexis`, including queries containing the full phrase (e.g. Haiti).
- Personal alternate: `Sony Holmes` **only after intentional public-name confirmation**.
- Business core: `VitaFlex Business Group`; group/business shorthand and standalone `VitaFlex` in separately labelled, manually reviewed buckets.
- `Sony` alone is highly ambiguous; do not count it as attributable branded visibility by default.
- `Sonyyy` and `VtaFlex Group`: separate typo/variant observation bucket if actually present in query data. Do not insert them into page text or schema to manufacture visibility.
- Other queries: non-branded or ambiguous; do not force unrelated people/businesses into this identity.
- Aggregate CTR as total clicks / total impressions, not the average of row CTRs. Suppressed/anonymized queries mean query totals may differ from overall totals. Do not average positions across incompatible engines or mix dimensions in ways that duplicate counts.

### Windsor reporting view specification (not connected/populated)
Use separate fact tables for GSC (date/query/page/country/device/search type), GA4 (date/landing page/channel/source-medium/key event) and Bing if a supported source is available. Join only at compatible, explicitly aggregated grains, such as date + normalized landing page; never join raw query rows to session rows and multiply traffic. Keep personal versus business landing-page groups, exact versus ambiguous brands, source refresh timestamps and consent caveats visible. Conversion activity means owner-approved real events, not an invented success rate. Normalize hostnames for reporting only after retaining original hostname evidence.

## Genuine official-profile consistency plan
- Personal display name: **Sony Alexis**. Link to `https://vitaflexbusinessgroup.com/sony/`. Suggested bio for review: “Learning across business, fitness, technology, and faith. Sharing personal reflections in The Open Notebook.” Add Haiti or a business reference only where it naturally fits the approved account biography.
- Business display name: **VitaFlex Business Group**. Link to the canonical homepage. Use the existing logo, not the personal portrait as an organization logo.
- Use this owner-supplied portrait consistently on confirmed personal accounts after approval; do not alter likeness or misrepresent credentials.
- Confirm LinkedIn, YouTube, Instagram or other accounts actually used before changing any of them. Public ownership and platform verification badges are different things; no paid verification is proposed.
- Align facts, not identical keyword blocks. Cross-link genuine controlled profiles and the official site; request legitimate corrections only. Do not suppress namesakes or buy backlinks/reviews.

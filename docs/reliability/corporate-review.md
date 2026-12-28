# Corporate reliability review

## Scope and results

The full local unit run at the start of this review executed 577 tests: 522 passed, 53 failed, 2 skipped. No tests or security checks were disabled. The mobile DOM harness was not required in that initial local run; CI runs its stricter dependency-installed edition.

## Repairs implemented

- Restore the existing `/#ventures` target without publishing private venture names.
- Complete social metadata for all nine corporate routes, escape values correctly, and provide canonical Organization, WebSite, WebPage and BreadcrumbList references.
- Render current navigation state in the initial HTML, not just after JavaScript.
- Document previously missing Notebook and ASSETS environment bindings with placeholders, without enabling flags or provisioning resources.
- Replace a stale hardcoded production URL in the read-only verification workflow with the current production alias.
- Add current-design regression assertions while retaining every historical test.

## Verification after this batch

- Build and syntax checks passed.
- 21 focused current-corporate, Notebook, record-edit, routine-edit and sync-mutation tests passed.
- Re-running the complete local unit suite produced 581 tests: 529 passed, 50 failed, 2 skipped. This includes four newly added current-design tests. The remaining 50 failures are not suppressed and remain a merge-readiness blocker.

## Delivery and content boundaries

No outbound mail provider or send-email binding was found in application configuration/source. Confirmed department addresses remain mailto composition targets; a secure delivery provider must be provisioned/configured before direct sending can be enabled. No email token was requested or added to the repository. No messages were sent.

No approved portfolio URLs, scopes, publication permissions or testimonials have been supplied. No portfolio work or reviews were invented. Actual-device iPad/phone verification remains outstanding; automated WebKit checks are not physical-device tests.

## Remaining CI reconciliation

This is a repair batch, not a claim that general CI is green. Several historical suites enforce mutually incompatible former designs (original corporate restoration, launch hold, portfolio chapters and current corporate direction). These require individually reviewed assertion updates, not skipped tests or bulk hash regeneration. Native-bundle and other failures remain for investigation. The full opening-run failures are listed below as an audit inventory; entries may be repaired by this batch and are not all classified as obsolete.

| Opening-run failure | Test location |
|---|---|
| not ok 44 - Approved restoration: corporate files match exact reference; manifests retain original bytes after only three route additions | `approved-restoration.test.js:5:1` |
| not ok 46 - Approved restoration: four ventures are centerpiece; exactly one bottom Sony link; rejected prototype not loaded | `approved-restoration.test.js:7:1` |
| not ok 47 - Discontinued marketing: page, offers and exclusive implementations are removed | `business.test.js:3:1` |
| not ok 48 - Focused sitemap: 56 unique public routes, no retired resources or marketing | `business.test.js:4:1` |
| not ok 73 - Founder: source uses owner-authorized identity and personal essay, not a resume or venture launch | `founder.test.js:13:1` |
| not ok 75 - Founder: chapter anchors, metadata, canonical and current-page link are correct | `founder.test.js:45:1` |
| not ok 76 - Founder: added through the group footer, not the homepage portfolio or product navigation | `founder.test.js:60:1` |
| not ok 77 - Founder: every group link, asset and fragment resolves without fabricated destinations | `founder.test.js:77:1` |
| not ok 78 - Founder: offline upgrade is deduplicated and source content is not downloaded at runtime | `founder.test.js:94:1` |
| not ok 79 - Biography update: only the definitive version is presented, with no duplicate profile | `founder.test.js:104:1` |
| not ok 93 - Group: parent identity is explicit and separate from product runtime | `group.test.js:6:1` |
| not ok 95 - Group: preserved product and offline upgrade remain available | `group.test.js:18:1` |
| not ok 96 - Group: supplied official logo replaces placeholders without changing originals | `group.test.js:25:1` |
| not ok 97 - Group: Intelligence Corp is a third development venture, not a renamed parent or private API link | `group.test.js:33:1` |
| not ok 98 - Group: Lifeline removed by owner; remaining registry and page count are preserved | `group.test.js:42:1` |
| not ok 116 - Identity SEO: factual linked graphs, canonical/social metadata, private alternate name and placeholder noindex | `identity-seo.test.js:8:1` |
| not ok 117 - Identity SEO: approved sitemap has exactly 53 preferred URLs including Notebook and excluding four placeholders | `identity-seo.test.js:11:1` |
| not ok 118 - Identity SEO: approved visible bodies, including the owner-approved portrait refresh, remain stable | `identity-seo.test.js:12:1` |
| not ok 134 - Announcement: exact owner copy, equation removed and remaining content preserved | `intelligence-announcement.test.js:3:1` |
| not ok 135 - Announcement: all unrelated existing public files preserved byte for byte | `intelligence-announcement.test.js:4:1` |
| not ok 136 - Book mystery: exact chapter order, development status, readable names and no cancellation claims | `intelligence-announcement.test.js:5:1` |
| not ok 137 - Branding: correct visible venture trio, retained Training page and truthful app status | `intelligence-branding.test.js:3:1` |
| not ok 138 - Branding: original logo pixels and corporate hero remain exact; orbit is separate | `intelligence-branding.test.js:4:1` |
| not ok 227 - Master execution: 226 original public files are byte-identical; two manifests add only authorized personal routes | `master-execution.test.js:6:1` |
| not ok 228 - Master execution: Sony presentation is explicitly redesigned; biography and safe graph remain exact | `master-execution.test.js:7:1` |
| not ok 229 - Master execution: zero-ambiguity graph retains owner-confirmed identity but no external matches or credential claims | `master-execution.test.js:12:1` |
| not ok 266 - .env.example documents every variable the code reads, with placeholders only | `native.test.js:70:1` |
| not ok 267 - native bundle is deterministic, opens in the app shell and keeps all pages reachable | `native.test.js:80:1` |
| not ok 327 - phone: instant handlers, page guards, keyboard navigation and reduced-motion support | `phone-cockpit.test.js:30:1` |
| not ok 329 - Chapters: exactly three honest ventures with their own named destinations and four lifecycle steps | `portfolio-chapters.test.js:3:1` |
| not ok 330 - Chapters: only portfolio body changes; hero/header/footer, product and Sony pages remain exact | `portfolio-chapters.test.js:4:1` |
| not ok 331 - Chapters: shared page layout, unique share images, metadata and truthful detail copy | `portfolio-chapters.test.js:5:1` |
| not ok 332 - Chapters: local assets, Haitian Creole ranks in order, reduced-motion guard and small progressive enhancement | `portfolio-chapters.test.js:6:1` |
| not ok 337 - Posters: contained artwork and offline assets remain explicit | `posters.test.js:44:1` |
| not ok 341 - Quiet presence: main homepage link is personal and holding message is patient | `quiet-presence.test.js:4:1` |
| not ok 367 - SEO: exact owner-approved identity, metadata, H1 and canonical | `seo.test.js:15:1` |
| not ok 368 - SEO: valid JSON-LD ProfilePage references the supported Person | `seo.test.js:28:1` |
| not ok 369 - SEO: group documents have unique titles/descriptions, complete social metadata, valid heading structure and alt attributes | `seo.test.js:48:1` |
| not ok 374 - Preservation: other pages remain exact; authorized Sony redesign preserves original biography | `seo.test.js:105:1` |
| not ok 376 - Entity recognition: homepage Organization/WebSite agree with existing Sony entity IDs | `seo.test.js:142:1` |
| not ok 377 - Entity recognition: HTTP audit detects noindex, broken canonical and metadata duplication | `seo.test.js:155:1` |
| not ok 378 - Footer and alias release: corporate-only deletion, one identity, app policy untouched | `seo.test.js:164:1` |
| not ok 389 - Sony refinement: approved Sony layout including education subsection and notebook introduction remains stable | `sony-biography-refinement.test.js:4:1` |
| not ok 390 - Book: exact five-part sequence, one semantic title and complete reading edition | `sony-experiences.test.js:3:1` |
| not ok 396 - Book: spiritual app explicitly under development in visual and static editions | `sony-experiences.test.js:10:1` |
| not ok 403 - Sony profile: progressive accessible menu, reduced motion and no data collection | `sony-profile.test.js:9:1` |
| not ok 404 - Sony profile: all unrelated public bytes remain unchanged except the approved three-project book | `sony-profile.test.js:10:1` |
| not ok 405 - Sony profile: retired pages absent and visible Back to Ventures link targets existing portfolio | `sony-profile.test.js:11:1` |
| not ok 409 - Sony simple: no AI-detector integration, third-party script or new tracking | `sony-simple.test.js:5:1` |
| not ok 535 - Launch hold: homepage and every venture route contain no venture identity, details, signup or email | `venture-lock.test.js:5:1` |
| not ok 536 - Launch hold: all other public files including Sony, book, products and infrastructure remain exact | `venture-lock.test.js:6:1` |
| not ok 537 - Quiet homepage: no promotional hero, slogans or discovery prompt | `venture-lock.test.js:8:1` |
| not ok 551 - Web app: linked from the whole website, excluded from website routes, native bundle and sitemap | `webapp.test.js:103:1` |

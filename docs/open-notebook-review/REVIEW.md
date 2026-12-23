# Education & The Open Notebook — preview only

## Scope
- Added the owner's exact Landmark Worldwide / Landmark Forum paragraph under Learning & building, in a distinct Continuing Education & Personal Development subsection. Participation is not classified as a degree, qualification or professional certification; existing formal-education wording stays intact.
- Added a personal publication introduction on `/sony/` and `/sony/open-notebook/` with the requested title, subtitle, purpose, six topic areas, editorial philosophy and dedicated archive.
- Empty archive: no inaugural article, research, publication date or past issues invented.
- Reusable static article pages support publication date, author, source links/citation anchors, visibly labelled reflection/research/biblical interpretation, archive links and older/newer navigation. Semantic headings, readable text, responsive Sony colors/fonts and no-JavaScript operation.
- Future articles are managed in `content/sony/open-notebook/articles.json`; instructions in the adjacent README. Drafts are omitted. Publication requires an explicit approval flag and valid actual date. This does not automate approval, research or a monthly writing schedule.

## Checks
- `npm run build`: passed. Builder integrated; no global sitemap changes in this preview.
- 15 Node checks passed, including a wrapper running five Python renderer/validation tests (evidence/tests.txt).
- Existing Sony profile suite passed eight layouts, keyboard/mobile/no-JS/reduced-motion, images and links (evidence/profile-browser.txt).
- Notebook archive and synthetic in-memory article template passed eight layouts, no horizontal overflow, keyboard skip/source anchors/navigation and no-JS. axe-core WCAG 2 A/AA and 2.1 AA automated checks passed at each layout for archive and template (screenshots/browser-results.json). Automated checks are not a guarantee of full accessibility.
- Reviewed desktop/mobile archive screenshots.
- Every pre-existing public file except `/sony/index.html` is byte-for-byte identical to HEAD c3de8af, including all Three Daily Wins HTML/CSS/JS (evidence/preservation.json).
- No third-party scripts, analytics, newsletter, corporate blog integration or new services.

## Publication boundary
**Not deployed. No inaugural article written or published.** No release workflow or production settings changed. The server is a local review preview only. Test articles exist only in memory or temporary directories, never in the public output. Future real entries should be reviewed by Sony before approval and deployment.

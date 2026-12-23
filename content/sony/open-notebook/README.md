# The Open Notebook — editorial workflow

Personal to Sony Alexis. The archive is intentionally empty. No inaugural article or publication date has been invented. Nothing in this change deploys the site or schedules content.

## Monthly process
1. Prepare one thoughtful article for a month. Research and verify claims; separate reflection, research, and biblical interpretation. Cite original sources when possible. Sony reviews the wording and sources.
2. Add an entry to `articles.json` with `status: "draft"`. Drafts are not rendered, indexed, linked, or exposed by the public build. Do not store private drafts or sensitive material in a public repository.
3. Only after explicit approval, set `approved: true`, `status: "published"` and the actual publication date (ISO YYYY-MM-DD). The builder rejects future dates, unapproved published entries, duplicate months/slugs and missing research citations. This is a validation guard, not a substitute for human approval.
4. Run `python3 scripts/sony_notebook.py` (or `npm run build`), tests and a local preview. Obtain deployment approval. There is no automatic article generation or calendar-based publishing.
5. Keep URLs stable: `/sony/open-notebook/<slug>/`. An article appears in the archive automatically with its date/title/summary; older/newer navigation is generated chronologically. The latest entry is first. Skipped months stay empty rather than receiving fabricated entries. The approved Notebook landing page is included in the public sitemap. Approved article routes are added automatically by the full site build; sitemap submission still requires authorized webmaster access. No other product content is changed.

## Entry schema (not a sample article)

- `slug`: unique lowercase words separated by hyphens; stable after publication.
- `title`, `summary`: approved article wording, plain text.
- `date`: actual publication date; omitted for a draft if not known.
- `dateModified`: optional actual substantive edit date (ISO YYYY-MM-DD), no earlier than publication and not in the future. Omit when no real update exists. Never assign a build timestamp.
- `status`: `draft` or `published`.
- `approved`: boolean; must be true to publish.
- `sections`: ordered list of objects:
  - `kind`: `reflection`, `research`, or `biblical-interpretation` (a visible label).
  - `heading`: plain text.
  - `paragraphs`: list of plain-text paragraphs; raw HTML is escaped.
  - `citations`: optional list of one-based indices into `sources`; mandatory for research sections. Links resolve to the article's source list.
  - `scripture`: reference and Bible translation, required for biblical interpretation. Confirm any quotations are accurately attributed and permitted by the translation's license.
- `sources`: list of `{ "title": ..., "url": ... }`, using HTTPS. Use descriptive titles including author/publisher/date where helpful. Verify sources yourself; a valid URL does not establish truth.

Article pages include author, semantic publication date, canonical/shareable URL, social metadata, readable text, source links, archive navigation, and older/newer links when neighbors exist. All are static and work without JavaScript. No analytics, signup, external service, or corporate-blog integration is added.

For testing only, synthetic entries are constructed in memory and temporary directories by `tests/test_sony_notebook.py`. They are never placed under `public/`.

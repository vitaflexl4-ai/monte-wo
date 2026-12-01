# Approved Open Notebook structure release

User approved deployment after preview. Scope: exact continuing-education paragraph on Sony's profile and the personal Open Notebook structure with an empty archive. No inaugural article or publication dates added. Three Daily Wins and other existing public routes remain unchanged, as verified in ../open-notebook-review/evidence/preservation.json.

Build and 15 focused Node checks (including five Python renderer tests) passed again. Existing guarded deployment workflow is pinned to prior production c790f821c294f829d4fadd80a9b10f4df3a10cfa. Added Notebook browser verification to hosted-preview and production gates, retaining existing book/profile/holding/API/SEO guards. No DNS, credentials, security rules, infrastructure or unrelated application changes.

Deployment outcome will be recorded after the workflow completes.

Initial run 46636463857 stopped at local browser verification before publication. The holding-page browser suite still expected only top-level biography paragraphs; updated its exact comparison to include the owner-approved subsections, matching the profile suite. Local holding/browser/book-return checks now pass. Production remained c790f821c294f829d4fadd80a9b10f4df3a10cfa; baseline guards unchanged.

Run 46636737273 passed local checks but stopped in hosted-preview preservation: the HTTP verifier likewise expected only top-level biography paragraphs. Its comparison now includes the exact approved subsection paragraphs, with a regression test proving removal is rejected. Sixteen Node checks pass. Local HTTP verification reached the private-API guard (not provided by a static server); this guard remains unchanged for the hosted deployment. Production still unchanged at c790f82.

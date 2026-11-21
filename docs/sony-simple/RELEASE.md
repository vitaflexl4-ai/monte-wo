# Sony — simpler personal page

Replaces the hero subtitle with “Meet Sony”; removes story-discovery controls, decorative hero copy, explanatory section notes and personal-journal branding. Headings now read About me / What matters to me / Daily practice.

Biography source other than its title is byte-equivalent after JSON serialization to the previously deployed content, enforced by a regression hash. Family gratitude, qualifications, faith, Haiti, portraits, book engine, encouragement and navigation are preserved. No AI-detector service, score or guarantee: this is a direct editorial simplification.

## Verification
- Build passed.
- 12 focused tests passed (evidence/tests.txt).
- Sony browser suite passed at eight layouts, keyboard/mobile navigation, decoded images, reduced motion and no JavaScript (evidence/profile-browser.txt).
- Mobile hero screenshot reviewed; screenshots in screenshots/.

Release uses the existing baseline-guarded workflow, pinned to production fd6e0560f07154a10aef2955ad31bd96c9ea95e0. Preview and production browser/preservation gates remain in place. No DNS, security or unrelated application changes.

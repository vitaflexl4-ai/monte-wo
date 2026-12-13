# MONTE WO · Design System v2 — "The Climb"

**Source of truth: `apps/mobile/src/theme.ts` (tokens) and `apps/mobile/src/design.tsx` (primitives).**
Screens must not introduce ad-hoc hex values or one-off type sizes. If a token is missing, add it here, not in a screen.

## The idea

The product is a climb, not an arcade. The visual language reflects that: a dark, quiet, focused ground; one
electric accent for *action*; structural hairlines like contour lines; and **gold reserved exclusively for
something the athlete actually earned**. Gold on an unearned thing is a lie, so it never decorates.

Deliberately absent: confetti, badges, coins, gradients-as-reward, mascots, emoji, and any colour that implies a
rank the athlete does not hold.

## Tokens

### Colour (`palette`)

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#04070D` | app ground |
| `inkRaised` | `#080D16` | inputs, inset rows |
| `inkCard` | `#0B1220` | surfaces |
| `hairline` / `hairlineStrong` | `#1B2839` / `#27384E` | structure, never decoration |
| `text` / `textSecondary` / `textMuted` / `textFaint` | `#F2F6FF` → `#56647A` | one clear hierarchy |
| `accent` / `accentStrong` | `#3BC9FF` / `#0A84FF` | primary action, active state, data |
| `earned` | `#F5B85A` | **only** a result the athlete produced (PR, verified rank) |
| `positive` / `caution` / `danger` | `#54E0A8` / `#F2C24E` / `#FF5D73` | meaning, used sparingly |
| `draft` | `#C79A4A` | DRAFT standard state |

Rule: **gold means earned.** If a surface shows gold, a screen test must be able to point at the record that earned it.

### Type scale (`type`)

`display 34` · `hero 27` · `title 20` · `subtitle 15` · `body 13.5` · `caption 11.5` · `overline 10 (tracked 1.5)` ·
`numeral 30` · `numeralSmall 19`.

Nine sizes replace forty. Numerals are the only place where negative tracking is used, so data reads as data.

### Space, radius, motion

- Space: 4 / 8 / 12 / 16 / 22 / 30.
- Radius: 8 / 12 / 16 / 22 / pill.
- Motion: press feedback is an **Animated spring scale to 0.97**, 140–220 ms. Screen transitions are platform-native
  (`slide_from_right` on native, default on web) with gesture-back enabled. Nothing animates in a way that shifts
  layout on a list.

### Elevation

Two levels only (`card`, `raised`), implemented as a shadow on native and `boxShadow` on web so the browser build
looks intentional rather than flat.

## Primitives (`src/design.tsx`)

| Primitive | Purpose | Notes |
| --- | --- | --- |
| `Display` `Hero` `Heading` `Body` `Caption` `Overline` | text | map 1:1 to the scale |
| `Surface` | the card | optional `accent` rule (left edge) and `raised` elevation |
| `SectionHead` | label + optional action | one rhythm for every section |
| `Action` | the button | 5 variants (`primary`, `secondary`, `ghost`, `earned`, `danger`), press spring, busy state, min 52 pt |
| `Pill` | filter/toggle | press target ≥ 36 pt, never the only affordance |
| `Stepper` | numeric entry | −/+ with large targets plus a select-all text input; the core set-logging control |
| `Sheet` | bottom sheet | slides up on native, scrim-dismiss, safe-area aware |
| `ScreenV2` | page shell | safe area, max width 600 (mobile) / 1040 (wide), consistent bottom padding |

## Screen-level rules

1. **Answer three questions in order**: what do I do next → is my work safe → how am I progressing.
2. **Honesty is design, not a warning banner.** A limitation appears as a labelled row in a table (see Method
   Check) rather than a paragraph of caveats. At most one `Notice`-style block per screen.
3. **One primary action per screen.** Everything else is `secondary` or `ghost`.
4. **Gold requires a record.** See above.
5. **Every number is traceable** to a saved record; no placeholder metrics, no "—" dressed as content.
6. **Empty states teach**, they do not apologise: they say what will appear and offer the action that makes it.

## Accessibility

- Every interactive element has `accessibilityRole` + `accessibilityLabel` (screens are test-checked for this).
- Minimum touch target 44 pt (buttons 52 pt, steppers 52 pt).
- Colour is never the only carrier of meaning — every coloured state has a text label.
- Text contrast on `ink` meets 4.5:1 for body sizes; `textMuted` is only used at ≥11.5 pt bold or for non-essential copy.

## Migration status

| Surface | System |
| --- | --- |
| Home (dashboard) | **v2** |
| Train (live session) | **v2** |
| Progress (trends) | **v2** |
| Debrief | **v2** |
| Design system + primitives | **v2** |
| History, Ranks, Discipline, Profile, Library, Performance, Reviews | v1 — next in P1 item 9 |

The v1 screens remain functional and honest during migration; both shells share the same navigation, so no user
journey breaks in the interim.

## Migration status — 2026-12-13

Screens now built on `ScreenV2` + the primitives:

| Screen | Notes |
| --- | --- |
| `HomeV2` | dashboard, next step, week strip, honest sync card |
| `LiveTrain` | the live session loop |
| `Debrief` | "WHAT THIS IS NOT" |
| `Trends` | chart, frequency, permanent anti-comparison footer |
| `Goals` | commitments, bounded progress, no deadline/streak/points |
| `Ranks` | nine ranks; DRAFT lock promoted from a `<Notice>` to a `Surface` with an `Overline` |
| `Discipline` | DRAFT lock promoted; per-discipline independence kept explicit |
| `Profile` | reference details, "software limits are not proof" kept verbatim |
| `Account` | device-first framing, privacy, deletion request |
| `Performance` | tested-single vs estimated-1RM, standard checks |

Still on v1 primitives: `Welcome`, `Library`, `Exercise`, `MuscleMap`, `Notifications`, `Nutrition`, `SignIn`,
`Reviews`, `Review`, and the account-archive screen. Each keeps its copy intact — the migration changes the shell and
type scale, never the claims a screen makes.

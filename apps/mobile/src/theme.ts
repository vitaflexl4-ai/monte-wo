// MONTE WO design system v4 — "Black Steel + Volt".
//
// Near-black neutral layers let the supplied cobalt/red MONTE WO mark and the electric-lime
// action accent lead: lime carries interactive state (CTAs, active tab, links, key stats) with
// near-black ink on top. Cobalt survives as dataBlue for provisional/estimate semantics so rank
// states never read as actions. Green, amber and coral remain reserved for semantic feedback.
// Tokens are the source of truth; screens should not introduce one-off palette values.
import { Platform, TextStyle } from "react-native";

export const palette = {
  // near-black matte surfaces (layered, neutral-cool)
  ink: "#0A0A0C",
  inkRaised: "#17171A",
  inkCard: "#121214",
  inkCardAlt: "#1B1B1F",
  hairline: "#26262B",
  hairlineStrong: "#3A3A41",
  // clear, cool-neutral text
  text: "#F4F6FA",
  textSecondary: "#B5BFCC",
  textMuted: "#8793A3",
  textFaint: "#687486",
  // electric lime — the interactive accent; ink flips to near-black on top of it
  accent: "#CDFF4F",
  accentText: "#CDFF4F",
  accentStrong: "#C8FA3C",
  accentInk: "#0B0B0D",
  accentHair: "#3D4A18",
  accentSurface: "#1C2410",
  // MONTE WO cobalt — kept for provisional/estimate data states only
  dataBlue: "#408FFF",
  dataBlueSurface: "#102543",
  brandRed: "#E32636",
  brandRedText: "#FF6B75",
  // semantic feedback
  earned: "#F3B548",
  earnedInk: "#241A08",
  positive: "#3ECF8E",
  positiveInk: "#052018",
  caution: "#F3B548",
  danger: "#FF6B75",
  draft: "#F3B548",
  draftInk: "#20180A",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

// A deliberate, small type scale. Display numerals get their own tracking.
export const type = {
  display: { fontSize: 34, lineHeight: 38, fontWeight: "800", letterSpacing: -1.1 },
  hero: { fontSize: 27, lineHeight: 32, fontWeight: "800", letterSpacing: -0.7 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: "700", letterSpacing: -0.3 },
  subtitle: { fontSize: 15, lineHeight: 21, fontWeight: "600" },
  body: { fontSize: 13.5, lineHeight: 20, fontWeight: "400" },
  bodyStrong: { fontSize: 13.5, lineHeight: 20, fontWeight: "600" },
  caption: { fontSize: 11.5, lineHeight: 16, fontWeight: "500" },
  overline: { fontSize: 10, lineHeight: 14, fontWeight: "800", letterSpacing: 1.5 },
  numeral: { fontSize: 30, lineHeight: 34, fontWeight: "800", letterSpacing: -1 },
  numeralSmall: { fontSize: 19, lineHeight: 23, fontWeight: "800", letterSpacing: -0.4 },
} satisfies Record<string, TextStyle>;

export const motion = {
  fast: 140,
  base: 220,
  slow: 340,
  // Spring presets for press feedback; no layout-shifting animation on lists.
  press: { friction: 8, tension: 240 },
  settle: { friction: 11, tension: 90 },
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;

// Platform-aware elevation without shipping one-off shadows.
export const elevation = {
  card: Platform.select({
    web: { boxShadow: "0px 10px 30px rgba(0,0,0,0.35)" } as any,
    default: { shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  }),
  raised: Platform.select({
    web: { boxShadow: "0px 16px 44px rgba(0,0,0,0.5)" } as any,
    default: { shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  }),
} as const;

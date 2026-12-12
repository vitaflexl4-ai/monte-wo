// MONTE WO design system v2 — "The Climb".
//
// One visual language for every surface: obsidian ground, contour-line structure, a single electric accent for
// action, and warm gold reserved ONLY for something actually earned. Nothing here awards or implies a rank;
// gold appears only on data the athlete produced.
//
// Tokens are the source of truth. Screens must not introduce ad-hoc hex values or one-off type scales.
import { Platform, TextStyle } from "react-native";

export const palette = {
  // ground
  ink: "#04070D",
  inkRaised: "#080D16",
  inkCard: "#0B1220",
  inkCardAlt: "#0E1626",
  hairline: "#1B2839",
  hairlineStrong: "#27384E",
  // text
  text: "#F2F6FF",
  textSecondary: "#AFBED3",
  textMuted: "#7C8CA3",
  textFaint: "#56647A",
  // action
  accent: "#3BC9FF",
  accentStrong: "#0A84FF",
  accentInk: "#062135",
  accentHair: "#1D5B85",
  // meaning (used sparingly, never decoratively)
  earned: "#F5B85A", // gold — only for something the athlete actually achieved
  earnedInk: "#241A08",
  positive: "#54E0A8",
  caution: "#F2C24E",
  danger: "#FF5D73",
  draft: "#C79A4A",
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

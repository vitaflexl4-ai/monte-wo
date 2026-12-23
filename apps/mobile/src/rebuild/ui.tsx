import React, { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight } from "lucide-react-native";
import { palette as P } from "../theme";
import { useAppData } from "./state";

export const R: Record<"bg" | "surface" | "surface2" | "surface3" | "line" | "text" | "muted" | "dim" | "blue" | "blueDark" | "dataBlue" | "dataBlueSurface" | "buttonText" | "brandRed" | "brandRedText" | "green" | "gold" | "red", string> = {
  bg: P.ink,
  surface: P.inkCard,
  surface2: P.inkCardAlt,
  surface3: P.inkRaised,
  line: P.hairline,
  text: P.text,
  muted: P.textSecondary,
  dim: P.textMuted,
  blue: P.accentText,
  blueDark: P.accentSurface,
  dataBlue: P.dataBlue,
  dataBlueSurface: P.dataBlueSurface,
  buttonText: P.accentInk,
  brandRed: P.brandRed,
  brandRedText: P.brandRedText,
  green: P.positive,
  gold: P.caution,
  red: P.danger,
};

// Both themes preserve the MONTE WO dark-and-lime identity. Only surface colors change.
export function useColors(): typeof R {
  const { data } = useAppData();
  return data.theme === "midnight"
    ? { ...R, bg: "#07111A", surface: "#101E2A", surface2: "#152737", surface3: "#1A2D3D", line: "#344A5C" }
    : R;
}

export function Screen({ children, wide = true, scrollRef }: PropsWithChildren<{ wide?: boolean; scrollRef?: React.RefObject<ScrollView | null> }>) {
  const R = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const horizontal = width >= 700 ? 22 : 14;
  return (
    <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: R.bg }} contentContainerStyle={{ paddingHorizontal: horizontal, paddingTop: 18, paddingBottom: 28 + insets.bottom, gap: 18, width: "100%", maxWidth: wide ? 1500 : 720, alignSelf: "center" }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

export function Panel({ children, style, pad = 16 }: PropsWithChildren<{ style?: any; pad?: number }>) {
  const R = useColors();
  return <View style={[{ backgroundColor: R.surface, borderRadius: 18, borderWidth: 1, borderColor: R.line, padding: pad, gap: 10 }, style]}>{children}</View>;
}

export function Heading({ children, size = 22, style }: PropsWithChildren<{ size?: number; style?: any }>) {
  const R = useColors();
  return <Text accessibilityRole="header" style={[{ color: R.text, fontSize: size, lineHeight: size + 7, fontWeight: "900", letterSpacing: -0.6 }, style]}>{children}</Text>;
}
export function Copy({ children, style }: PropsWithChildren<{ style?: any }>) {
  const R = useColors();
  return <Text style={[{ color: R.muted, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
}
export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const R = useColors();
  return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 2 }}><Heading size={17} style={{ textTransform: "uppercase", letterSpacing: 0.5 }}>{title}</Heading>{action && onAction ? <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}><Text style={{ color: R.blue, fontSize: 13, fontWeight: "900", letterSpacing: 0.3 }}>{action} ›</Text></Pressable> : null}</View>;
}
export function Button({ label, onPress, icon, variant = "blue", disabled = false, compact = false }: { label: string; onPress: () => void; icon?: React.ReactNode; variant?: "blue" | "outline" | "ghost" | "green" | "danger"; disabled?: boolean; compact?: boolean }) {
  const R = useColors();
  const skin = variant === "blue" ? { bg: P.accentStrong, border: P.accentStrong, text: P.accentInk } : variant === "green" ? { bg: R.green, border: R.green, text: P.positiveInk } : variant === "danger" ? { bg: "transparent", border: R.red, text: R.red } : variant === "outline" ? { bg: "transparent", border: R.line, text: R.text } : { bg: "transparent", border: "transparent", text: R.blue };
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ minHeight: compact ? 40 : 52, paddingHorizontal: compact ? 14 : 18, borderRadius: compact ? 12 : 16, borderWidth: variant === "ghost" ? 0 : 1, backgroundColor: skin.bg, borderColor: skin.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: disabled ? 0.45 : pressed ? 0.82 : 1 }, compact && { alignSelf: "flex-start" }]}>{icon}<Text style={{ color: skin.text, fontWeight: "900", fontSize: compact ? 12.5 : 14.5, letterSpacing: 0.3 }}>{label}</Text></Pressable>;
}
export function Tag({ children, tone = "blue" }: PropsWithChildren<{ tone?: "blue" | "brand" | "green" | "gold" | "muted" }>) {
  const R = useColors();
  const color = tone === "brand" ? R.brandRedText : tone === "green" ? R.green : tone === "gold" ? R.gold : tone === "muted" ? R.dim : R.dataBlue;
  return <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5, backgroundColor: `${color}18`, borderWidth: 1, borderColor: `${color}65` }}><Text style={{ color, fontSize: 10, fontWeight: "900", letterSpacing: 0.4 }}>{children}</Text></View>;
}
export function Field({ label, value, onChange, placeholder, keyboardType = "default", multiline = false, maxLength, secureTextEntry = false, autoCapitalize = "sentences" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; keyboardType?: "default" | "numeric" | "decimal-pad" | "email-address"; multiline?: boolean; maxLength?: number; secureTextEntry?: boolean; autoCapitalize?: "none" | "sentences" | "words" | "characters" }) {
  const R = useColors();
  return <View style={{ gap: 6 }}><Text style={{ color: R.muted, fontSize: 12, fontWeight: "700" }}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={R.dim} keyboardType={keyboardType} multiline={multiline} maxLength={maxLength} secureTextEntry={secureTextEntry} autoCapitalize={autoCapitalize} textAlignVertical={multiline ? "top" : "center"} style={{ minHeight: multiline ? 92 : undefined, color: R.text, backgroundColor: R.surface3, borderWidth: 1, borderColor: R.line, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15 }} /></View>;
}
export function Loading({ label = "Opening your training space…" }: { label?: string }) {
  const R = useColors();
  return <View style={{ flex: 1, backgroundColor: R.bg, alignItems: "center", justifyContent: "center", gap: 12 }}><ActivityIndicator color={R.blue} /><Text style={{ color: R.muted }}>{label}</Text></View>;
}
export function EmptyState({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  const R = useColors();
  return <Panel style={{ alignItems: "center", paddingVertical: 26 }}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: R.blueDark, alignItems: "center", justifyContent: "center" }}><Text style={{ color: R.blue, fontSize: 24, fontWeight: "700" }}>＋</Text></View><Heading size={18} style={{ textAlign: "center" }}>{title}</Heading><Copy style={{ textAlign: "center", maxWidth: 460 }}>{body}</Copy>{action && onAction ? <Button compact label={action} onPress={onAction} /> : null}</Panel>;
}

// Screen-opening identity block: lime overline, display title, supporting copy.
export function Intro({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  const R = useColors();
  return <View style={{ gap: 5, marginBottom: 2 }}><Text style={{ color: R.blue, fontSize: 10.5, fontWeight: "900", letterSpacing: 1.6 }}>{eyebrow.toUpperCase()}</Text><Heading size={27} style={{ textTransform: "uppercase", letterSpacing: -0.2 }}>{title}</Heading>{detail ? <Copy>{detail}</Copy> : null}</View>;
}

// Tappable navigation card with an accent icon well — shared by Explore, Train and friends routes.
export function ActionRow({ icon, title, detail, onPress, accent = R.blue }: { icon: React.ReactNode; title: string; detail: string; onPress: () => void; accent?: string }) {
  const R = useColors();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.82 : 1 }]}><Panel style={{ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 72 }}><View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: `${accent}20`, alignItems: "center", justifyContent: "center" }}>{icon}</View><View style={{ flex: 1, gap: 3 }}><Text style={{ color: R.text, fontSize: 16, fontWeight: "800" }}>{title}</Text><Text style={{ color: R.muted, fontSize: 12 }}>{detail}</Text></View><ChevronRight size={19} color={R.dim} /></Panel></Pressable>;
}

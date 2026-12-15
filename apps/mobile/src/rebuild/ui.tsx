import React, { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette as P } from "../theme";

export const R = {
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
  buttonText: P.accentInk,
  brandRed: P.brandRed,
  brandRedText: P.brandRedText,
  green: P.positive,
  gold: P.caution,
  red: P.danger,
};

export function Screen({ children, wide = true }: PropsWithChildren<{ wide?: boolean }>) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const horizontal = width >= 700 ? 22 : 14;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: R.bg }} contentContainerStyle={{ paddingHorizontal: horizontal, paddingTop: 18, paddingBottom: 28 + insets.bottom, gap: 18, width: "100%", maxWidth: wide ? 1500 : 720, alignSelf: "center" }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

export function Panel({ children, style, pad = 16 }: PropsWithChildren<{ style?: any; pad?: number }>) {
  return <View style={[{ backgroundColor: R.surface, borderRadius: 18, borderWidth: 1, borderColor: R.line, padding: pad, gap: 10 }, style]}>{children}</View>;
}

export function Heading({ children, size = 22, style }: PropsWithChildren<{ size?: number; style?: any }>) {
  return <Text accessibilityRole="header" style={[{ color: R.text, fontSize: size, lineHeight: size + 7, fontWeight: "800", letterSpacing: -0.35 }, style]}>{children}</Text>;
}
export function Copy({ children, style }: PropsWithChildren<{ style?: any }>) {
  return <Text style={[{ color: R.muted, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
}
export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 2 }}><Heading size={19}>{title}</Heading>{action && onAction ? <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}><Text style={{ color: R.blue, fontSize: 14, fontWeight: "700" }}>{action} ›</Text></Pressable> : null}</View>;
}
export function Button({ label, onPress, icon, variant = "blue", disabled = false, compact = false }: { label: string; onPress: () => void; icon?: React.ReactNode; variant?: "blue" | "outline" | "ghost" | "green" | "danger"; disabled?: boolean; compact?: boolean }) {
  const skin = variant === "blue" ? { bg: P.accentStrong, border: P.accentStrong, text: P.accentInk } : variant === "green" ? { bg: R.green, border: R.green, text: P.positiveInk } : variant === "danger" ? { bg: "transparent", border: R.red, text: R.red } : variant === "outline" ? { bg: "transparent", border: R.line, text: R.text } : { bg: "transparent", border: "transparent", text: R.blue };
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ minHeight: compact ? 38 : 48, paddingHorizontal: compact ? 13 : 16, borderRadius: compact ? 11 : 14, borderWidth: variant === "ghost" ? 0 : 1, backgroundColor: skin.bg, borderColor: skin.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: disabled ? 0.45 : pressed ? 0.82 : 1 }, compact && { alignSelf: "flex-start" }]}>{icon}<Text style={{ color: skin.text, fontWeight: "800", fontSize: compact ? 12 : 14 }}>{label}</Text></Pressable>;
}
export function Tag({ children, tone = "blue" }: PropsWithChildren<{ tone?: "blue" | "brand" | "green" | "gold" | "muted" }>) {
  const color = tone === "brand" ? R.brandRedText : tone === "green" ? R.green : tone === "gold" ? R.gold : tone === "muted" ? R.dim : R.blue;
  return <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: `${color}18`, borderWidth: 1, borderColor: `${color}65` }}><Text style={{ color, fontSize: 10, fontWeight: "800", letterSpacing: 0.3 }}>{children}</Text></View>;
}
export function Field({ label, value, onChange, placeholder, keyboardType = "default", multiline = false, maxLength, secureTextEntry = false, autoCapitalize = "sentences" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; keyboardType?: "default" | "numeric" | "decimal-pad" | "email-address"; multiline?: boolean; maxLength?: number; secureTextEntry?: boolean; autoCapitalize?: "none" | "sentences" | "words" | "characters" }) {
  return <View style={{ gap: 6 }}><Text style={{ color: R.muted, fontSize: 12, fontWeight: "700" }}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={R.dim} keyboardType={keyboardType} multiline={multiline} maxLength={maxLength} secureTextEntry={secureTextEntry} autoCapitalize={autoCapitalize} textAlignVertical={multiline ? "top" : "center"} style={{ minHeight: multiline ? 92 : undefined, color: R.text, backgroundColor: R.surface3, borderWidth: 1, borderColor: R.line, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11, fontSize: 15 }} /></View>;
}
export function Loading({ label = "Opening your training space…" }: { label?: string }) {
  return <View style={{ flex: 1, backgroundColor: R.bg, alignItems: "center", justifyContent: "center", gap: 12 }}><ActivityIndicator color={R.blue} /><Text style={{ color: R.muted }}>{label}</Text></View>;
}
export function EmptyState({ title, body, action, onAction }: { title: string; body: string; action?: string; onAction?: () => void }) {
  return <Panel style={{ alignItems: "center", paddingVertical: 26 }}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: R.blueDark, alignItems: "center", justifyContent: "center" }}><Text style={{ color: R.blue, fontSize: 24, fontWeight: "700" }}>＋</Text></View><Heading size={18} style={{ textAlign: "center" }}>{title}</Heading><Copy style={{ textAlign: "center", maxWidth: 460 }}>{body}</Copy>{action && onAction ? <Button compact label={action} onPress={onAction} /> : null}</Panel>;
}

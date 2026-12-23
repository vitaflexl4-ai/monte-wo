import React, { PropsWithChildren, useEffect, useRef } from "react";
import {
  AccessibilityRole,
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette as P, space, radius, type as T, elevation, hitSlop } from "./theme";
export { T as typography };

export { P as palette, space, radius };

/* ------------------------------------------------------------------ text */

export function Display({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text accessibilityRole="header" style={[T.display, { color: P.text }, style]}>{children}</Text>;
}
export function Hero({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text accessibilityRole="header" style={[T.hero, { color: P.text }, style]}>{children}</Text>;
}
export function Heading({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text accessibilityRole="header" style={[T.title, { color: P.text }, style]}>{children}</Text>;
}
export function Body({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text style={[T.body, { color: P.textSecondary }, style]}>{children}</Text>;
}
export function Caption({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text style={[T.caption, { color: P.textMuted }, style]}>{children}</Text>;
}
export function Overline({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text style={[T.overline, { color: P.accent }, style]}>{children}</Text>;
}

/* --------------------------------------------------------------- surfaces */

export function Surface({
  children,
  style,
  inset = true,
  accent,
  raised = false,
}: PropsWithChildren<{ style?: ViewStyle; inset?: boolean; accent?: string; raised?: boolean }>) {
  return (
    <View style={[st.surface, raised && elevation.raised, !raised && elevation.card, !inset && { padding: 0 }, style]}>
      {accent ? <View style={[st.accentRule, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
}

// A quieter section header used across screens: label + optional action.
export function SectionHead({
  label,
  action,
  onAction,
  style,
}: {
  label: string;
  action?: string;
  onAction?: () => void;
  style?: ViewStyle;
}) {
  return (
    <View style={[st.sectionHead, style]}>
      <Overline>{label}</Overline>
      {action && onAction ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} hitSlop={hitSlop}>
          <Text style={[T.caption, { color: P.accent, fontWeight: "700" }]}>{action} →</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------------------------------------------------------- buttons */

type Variant = "primary" | "secondary" | "ghost" | "earned" | "danger";

const buttonSkin: Record<Variant, { bg: string; border: string; text: string }> = {
  primary: { bg: P.accentStrong, border: "#4FA9FF", text: "#FFFFFF" },
  secondary: { bg: P.inkCard, border: P.hairlineStrong, text: P.text },
  ghost: { bg: "transparent", border: "transparent", text: P.textSecondary },
  earned: { bg: P.earned, border: "#FFD79B", text: P.earnedInk },
  danger: { bg: "transparent", border: "#5A2A33", text: P.danger },
};

export function Action({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  busy = false,
  icon,
  accessibilityLabel,
  full = true,
  accessibilityRole = "button",
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  busy?: boolean;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
  full?: boolean;
  accessibilityRole?: AccessibilityRole;
}) {
  const skin = buttonSkin[variant];
  const scale = useRef(new Animated.Value(1)).current;
  const inert = disabled || busy;
  const press = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: Platform.OS !== "web", ...{ friction: 8, tension: 240 } }).start();
  return (
    <Animated.View style={[{ transform: [{ scale }] }, !full && { alignSelf: "flex-start" }]}>
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel || label}
        accessibilityState={{ disabled: inert, busy }}
        disabled={inert}
        onPressIn={() => press(0.97)}
        onPressOut={() => press(1)}
        onPress={onPress}
        style={({ pressed }: any) => [
          st.button,
          { backgroundColor: skin.bg, borderColor: skin.border },
          inert && { opacity: 0.45 },
          pressed && Platform.OS === "web" && { opacity: 0.86 },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={skin.text} />
        ) : (
          <>
            {icon}
            <Text style={[T.subtitle, { color: skin.text, fontWeight: "700" }]}>{label}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

/* --------------------------------------------------------------- controls */

export function Pill({
  label,
  selected = false,
  onPress,
  tone = "neutral",
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: "neutral" | "earned" | "draft";
}) {
  const toneColor = tone === "earned" ? P.earned : tone === "draft" ? P.draft : P.accent;
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={[
        st.pill,
        { borderColor: selected ? toneColor : P.hairline, backgroundColor: selected ? "rgba(59,201,255,0.10)" : P.inkRaised },
        tone === "earned" && selected && { backgroundColor: "rgba(245,184,90,0.12)" },
      ]}
    >
      <Text style={[T.caption, { color: selected ? toneColor : P.textSecondary, fontWeight: "700" }]}>{label}</Text>
    </Pressable>
  );
}

// A labelled numeric field with large tap targets — the core interaction of set logging.
export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  suffix,
  decimals = false,
  compact = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  decimals?: boolean;
  compact?: boolean;
}) {
  const numeric = Number(value);
  const bump = (dir: 1 | -1) => {
    const base = Number.isFinite(numeric) && value !== "" ? numeric : min;
    let next = base + dir * step;
    if (decimals) next = Math.round(next * 1000) / 1000;
    next = Math.min(max, Math.max(min, next));
    onChange(decimals ? String(next) : String(Math.round(next)));
  };
  const format = (v: string) => (decimals ? v : v.replace(/[^\d]/g, ""));
  return (
    <View style={{ gap: space.sm, flex: 1 }}>
      <Text style={[T.overline, { color: P.textMuted }]}>{label}</Text>
      <View style={st.stepper}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label.replace(/\s*·\s*/g, " ")}`}
          onPress={() => bump(-1)}
          style={({ pressed }) => [st.stepperBtn, pressed && { backgroundColor: P.hairline }]}
        >
          <Text style={[st.stepperGlyph, compact && T.numeralSmall]}>−</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4 }}>
          <TextInput
            value={value}
            onChangeText={(t: string) => onChange(format(t))}
            keyboardType={decimals ? "decimal-pad" : "number-pad"}
            accessibilityLabel={label}
            placeholder="—"
            placeholderTextColor={P.textFaint}
            selectTextOnFocus
            style={[st.stepperInput, compact && { fontSize: 20 }]}
          />
          {suffix ? <Text style={[T.caption, { color: P.textMuted, fontWeight: "700" }]}>{suffix}</Text> : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label.replace(/\s*·\s*/g, " ")}`}
          onPress={() => bump(1)}
          style={({ pressed }) => [st.stepperBtn, pressed && { backgroundColor: P.hairline }]}
        >
          <Text style={[st.stepperGlyph, compact && T.numeralSmall]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

import { TextInput } from "react-native";

/* ---------------------------------------------------------------- sheets */

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: PropsWithChildren<{ visible: boolean; onClose: () => void; title?: string }>) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: visible ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
  }, [visible, slide]);
  if (!visible) return null;
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close sheet" style={st.scrim} onPress={onClose} />
      <Animated.View
        style={[
          st.sheet,
          { paddingBottom: insets.bottom + space.lg },
          { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [380, 0] }) }] },
        ]}
      >
        <View style={st.grabber} />
        {title ? <Heading style={{ marginBottom: space.md }}>{title}</Heading> : null}
        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }}>{children}</ScrollView>
      </Animated.View>
    </Modal>
  );
}

/* ---------------------------------------------------------------- layout */

export function Screen2({
  children,
  maxWidth = 560,
  wide = false,
  noPad = false,
}: PropsWithChildren<{ maxWidth?: number; wide?: boolean; noPad?: boolean }>) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1 }}
      contentContainerStyle={[st.screen, noPad && { paddingHorizontal: 0 }, { maxWidth: wide ? 1040 : maxWidth }]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: P.hairline }} />;
}

const st = StyleSheet.create({
  surface: {
    backgroundColor: P.inkCard,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: P.hairline,
    padding: space.lg,
    gap: space.md,
    overflow: "hidden",
  },
  accentRule: { position: "absolute", left: 0, top: 0, bottom: 0, width: 2 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: P.hairlineStrong,
    backgroundColor: P.inkRaised,
    minHeight: 62,
    overflow: "hidden",
  },
  stepperBtn: { width: 52, alignItems: "center", justifyContent: "center" },
  stepperGlyph: { color: P.accent, fontSize: 24, fontWeight: "700", lineHeight: 28 },
  stepperInput: {
    color: P.text,
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: -0.8,
    textAlign: "center",
    minWidth: 74,
    paddingVertical: 0,
  },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(1,3,7,0.72)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: P.inkCardAlt,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: P.hairlineStrong,
    padding: space.lg,
    maxWidth: 620,
    alignSelf: "center",
    width: "100%",
  },
  grabber: { width: 42, height: 4, borderRadius: 2, backgroundColor: P.hairlineStrong, alignSelf: "center", marginBottom: space.md },
  screen: {
    padding: space.xl,
    paddingBottom: 48,
    gap: space.lg,
    width: "100%",
    alignSelf: "center",
  },
});

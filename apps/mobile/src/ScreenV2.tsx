import React, { PropsWithChildren, createContext, useContext } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette as P, space } from "./theme";
import { typography as T } from "./design";

export type Head = { title: string; eyebrow?: string; subtitle?: string };
const HeadContext = createContext<{ setHead: (h: Head | null) => void }>({ setHead: () => {} });
export const HeadProvider = HeadContext.Provider;

// Screens set their own header copy; the shell renders it once so every v2 screen shares one rhythm.
export function useV2Head(h: Head) {
  const { setHead } = useContext(HeadContext);
  React.useEffect(() => { setHead(h); return () => setHead(null); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [h.title, h.eyebrow, h.subtitle]);
}

export function V2Header({ head }: { head: Head | null }) {
  if (!head) return null;
  return (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.sm, gap: 4 }}>
      {head.eyebrow ? <Text style={[T.overline, { color: P.accent }]}>{head.eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={[T.hero, { color: P.text }]}>{head.title}</Text>
      {head.subtitle ? <Text style={[T.body, { color: P.textMuted }]}>{head.subtitle}</Text> : null}
    </View>
  );
}

export function ScreenV2({ children, maxWidth = 600, scroll = true }: PropsWithChildren<{ maxWidth?: number; scroll?: boolean }>) {
  const insets = useSafeAreaInsets();
  const content = (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: 56 + insets.bottom, gap: space.lg, width: "100%", maxWidth, alignSelf: "center" }}>
      {children}
    </View>
  );
  if (!scroll) return <View style={{ flex: 1, backgroundColor: P.ink }}>{content}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: P.ink }}
      contentContainerStyle={{ flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={Platform.OS === "web"}
    >
      {content}
    </ScrollView>
  );
}

import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Apple, Compass, Dumbbell, Flame, House, Plus, Trophy, UserRound, UsersRound } from "lucide-react-native";
import { R, useColors } from "../../rebuild/ui";
import { thisWeekCount, useAppData } from "../../rebuild/state";

function AppHeader() {
  const R = useColors();
  const router = useRouter();
  const { data, active, startWorkout } = useAppData();
  const count = thisWeekCount(data.sessions);
  return <View style={{ minHeight: 76, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: R.bg, borderBottomWidth: 1, borderBottomColor: R.line, flexDirection: "row", alignItems: "center", gap: 10 }}>
    <View style={{ width: 54, height: 44, alignItems: "center", justifyContent: "center" }}><Image source={require("../../../assets/brand-emblem.webp")} resizeMode="contain" accessibilityLabel="MONTE WO emblem" style={{ width: 52, height: 30 }} /></View>
    <View style={{ flex: 1, minWidth: 100, gap: 2 }}><Text style={{ color: R.text, fontSize: 15, fontWeight: "900", letterSpacing: 0.2 }}>MONTE WO</Text><Text numberOfLines={2} style={{ color: R.dim, fontSize: 10 }}>A product of VitaFlex · {data.displayName}</Text></View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8 }}><Flame size={18} color={count ? R.gold : R.dim} /><Text style={{ color: count ? R.text : R.muted, fontWeight: "800", fontSize: 14 }}>{count}</Text><Text style={{ color: R.dim, fontSize: 10 }}>this week</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel={active ? "Resume workout in progress" : "Start an empty workout"} onPress={() => { if (!active) startWorkout(); router.push("/session"); }} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: R.blue, alignItems: "center", justifyContent: "center" }}><Plus size={22} color={R.buttonText} strokeWidth={3} /></Pressable>
  </View>;
}

export default function TabLayout() {
  const R = useColors();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: R.bg }}><AppHeader /><Tabs initialRouteName="index" screenOptions={({ route }) => ({
    headerShown: false,
    sceneStyle: { backgroundColor: R.bg },
    tabBarStyle: { height: 65 + insets.bottom, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8), backgroundColor: R.surface3, borderTopColor: R.line, borderTopWidth: 1 },
    tabBarActiveTintColor: R.blue,
    tabBarInactiveTintColor: R.dim,
    tabBarLabelStyle: { fontSize: 12, fontWeight: "800", marginTop: 2 },
    tabBarIcon: ({ color, size }) => {
      const icons: Record<string, React.ComponentType<any>> = { index: House, workout: Dumbbell, explore: Compass, profile: UserRound, ranks: Trophy, nutrition: Apple, friends: UsersRound };
      const Icon = icons[route.name] || House;
      return <Icon color={color} size={size || 23} />;
    },
  })}>
    {/* Four primary destinations. ranks/nutrition/friends stay real routes (deep links keep working)
        but leave the bar so it never crowds a phone — every feature remains reachable. */}
    <Tabs.Screen name="index" options={{ title: "Home" }} />
    <Tabs.Screen name="workout" options={{ title: "Train" }} />
    <Tabs.Screen name="explore" options={{ title: "Explore" }} />
    <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    <Tabs.Screen name="ranks" options={{ title: "Ranks", href: null }} />
    <Tabs.Screen name="nutrition" options={{ title: "Nutrition", href: null }} />
    <Tabs.Screen name="friends" options={{ title: "Friends", href: null }} />
  </Tabs></View>;
}

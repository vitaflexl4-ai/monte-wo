import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppProvider, useAppData } from "../rebuild/state";
import { Loading, R, useColors } from "../rebuild/ui";

function Navigation() {
  const R = useColors();
  const { ready } = useAppData();
  if (!ready) return <Loading />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: R.bg }, animation: "fade" }}><Stack.Screen name="(tabs)" /><Stack.Screen name="session" options={{ presentation: "modal", animation: "slide_from_bottom" }} /></Stack>;
}
export default function RootLayout() {
  return <AppProvider><StatusBar style="light" /><Navigation /></AppProvider>;
}

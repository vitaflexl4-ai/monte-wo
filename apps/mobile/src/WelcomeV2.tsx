import React from "react";
import { ImageBackground, Text, View } from "react-native";
import { Action, Body, Caption, palette as P, space, typography as T } from "./design";
import { ScreenV2, useV2Head } from "./ScreenV2";
import { Brand, WelcomeShade } from "./art";

export function WelcomeV2({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  useV2Head({ title: "Your Strength. Your Next Level.", eyebrow: "MONTE WO", subtitle: "Measure. Prove. Rank. Climb." });

  return (
    <ScreenV2 maxWidth={500}>
      <ImageBackground
        source={require("../assets/training-hero.jpg")}
        resizeMode="cover"
        imageStyle={{ opacity: 0.72, borderRadius: 18 }}
        style={{ height: 250, borderRadius: 18, overflow: "hidden", justifyContent: "flex-end" }}
      >
        <WelcomeShade />
        <View style={{ padding: space.xl, gap: space.sm }}>
          <Brand large />
          <Text style={[T.overline, { color: P.textSecondary, marginTop: space.sm }]}>MEASURE · PROVE · EARN · CLIMB</Text>
        </View>
      </ImageBackground>

      <View style={{ gap: space.md, paddingTop: space.sm }}>
        <Body style={{ color: P.textSecondary, fontSize: 15, lineHeight: 23 }}>
          Track your lifts. Build your discipline. Prove your progress.
        </Body>
        <Action label="Get Started" onPress={onStart} />
        <Action label="Sign In" variant="secondary" onPress={onSignIn} />
        <Caption style={{ textAlign: "center" }}>Explore the app without an account.</Caption>
      </View>
    </ScreenV2>
  );
}

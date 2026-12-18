// MONTE WO — Explore: the discovery center (Phase 3 of the home redesign & navigation 2.0).
// Global rankings, leaderboards, athlete discovery, community and challenges must show REAL data
// or an honest not-connected state. No invented athletes, no simulated standings, no location guessing.
import React from "react";
import { Image, View, Text } from "react-native";
import { useRouter } from "expo-router";
import { Apple, BarChart3, Trophy, UsersRound } from "lucide-react-native";
import { ActionRow, Button, Copy, EmptyState, Intro, Panel, R, Screen, Section, Tag, useColors } from "./ui";
import { rankArtwork } from "./screens";
import rankCatalog from "../generated/ranks.json";

const RANKS = rankCatalog as Array<{ id: string; name: string; ordinal: number }>;

export function ExploreScreen() {
  const R = useColors();
  const router = useRouter();
  return (
    <Screen>
      <Intro
        eyebrow="Explore"
        title="Standards, standings, community"
        detail="Real data only: rank standards today, leaderboards and friends when the services exist."
      />

      <Section title="Rank standards" action="Your rank profile" onAction={() => router.push("/(tabs)/ranks")} />
      <Panel style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
          {RANKS.map((rank) => (
            <View key={rank.id} style={{ width: "30%", alignItems: "center", gap: 4, paddingVertical: 5 }}>
              <Image source={rankArtwork[rank.id]} resizeMode="contain" accessibilityLabel={`${rank.name} rank emblem`} style={{ width: 54, height: 54 }} />
              <Text style={{ color: R.text, fontSize: 12, fontWeight: "800", textAlign: "center" }}>{rank.name}</Text>
              <Text style={{ color: R.dim, fontSize: 9 }}>RANK {String(rank.ordinal).padStart(2, "0")}</Text>
            </View>
          ))}
        </View>
        <View style={{ gap: 6 }}>
          <Tag tone="gold">DRAFT — NOT OFFICIAL</Tag>
          <Copy style={{ fontSize: 12 }}>Nine earned ranks across four independent disciplines — squat, bench press, deadlift and biceps curl. Standards stay draft until independently published; nothing on this screen awards a rank.</Copy>
        </View>
        <Button compact variant="outline" label="Open calculator, bodygraph & analysis" onPress={() => router.push("/(tabs)/ranks")} icon={<BarChart3 size={14} color={R.text} />} />
      </Panel>

      <Section title="Leaderboards" />
      <EmptyState
        title="No leaderboards yet"
        body="Global standings will appear only when a real, consented ranking service exists. No standings, positions or results are fabricated."
      />

      <Section title="Athletes" />
      <EmptyState
        title="Athlete discovery is not connected"
        body="Profiles and nearby competitors load only when privacy controls and the account service are ready. Location is never guessed and no athletes are invented."
      />

      <Section title="Challenges" />
      <EmptyState
        title="No open challenges"
        body="Competitions will list here once they are real, scheduled and approved. Nothing is simulated."
      />

      {/* Menu hub: every destination that left the tab bar to save space lives here.
          Any future feature that would crowd the four primary tabs gets a row in this section. */}
      <Section title="Your tools" />
      <ActionRow
        icon={<Trophy color={R.gold} size={22} />}
        title="Your rank profile"
        detail="Discipline ranks, provisional vs verified status, and personal standards"
        onPress={() => router.push("/(tabs)/ranks")}
        accent={R.gold}
      />
      <ActionRow
        icon={<Apple color={R.green} size={22} />}
        title="Food & water log"
        detail="Food search, meals and water — records saved on this device"
        onPress={() => router.push("/(tabs)/nutrition")}
        accent={R.green}
      />
      <ActionRow
        icon={<UsersRound color={R.brandRed} size={22} />}
        title="Friends & community"
        detail="Requests, visibility and controls arrive with the account service — no fake feeds"
        onPress={() => router.push("/(tabs)/friends")}
        accent={R.brandRed}
      />
      <ActionRow
        icon={<BarChart3 color={R.blue} size={22} />}
        title="Standards & your standing"
        detail="Draft methodology, published D1 results, and what still needs review"
        onPress={() => router.push("/(tabs)/ranks")}
        accent={R.blue}
      />

      <Copy style={{ textAlign: "center", fontSize: 11 }}>A product of VitaFlex · every number here comes from a real service or your own device.</Copy>
    </Screen>
  );
}

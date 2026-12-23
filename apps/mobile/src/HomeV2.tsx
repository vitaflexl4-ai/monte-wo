import React, { useMemo } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { ArrowRight, ChevronRight, Dumbbell, ShieldCheck, TrendingUp, CloudOff, CheckCircle2 } from "lucide-react-native";
import {
  Action,
  Body,
  Caption,
  Heading,
  Hero,
  Overline,
  SectionHead,
  Surface,
  palette as P,
  space,
  radius,
  typography as T,
} from "./design";
import { ScreenV2, useV2Head } from "./ScreenV2";
import { NextStep, WeekStrip, nextActionRoute } from "./NextStep";

// The dashboard answers three questions in order: what do I do next, is my work safe, and how am I progressing.
// It never shows a rank the athlete has not earned, a fabricated metric, or a streak to protect.
export function HomeV2({ api, navigation }: { api: any; navigation: any }) {
  const first = api.profile?.bodyweight ? api.profile.name || "Athlete" : null;
  useV2Head({ title: first ? `Welcome back.` : `Welcome to the climb.`, eyebrow: "MONTE WO" });

  const sessions = api.localWorkouts || [];
  const week = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const start = Date.parse(today + "T00:00:00Z") - 6 * 86400000;
    const days = new Set(sessions.filter((w: any) => Date.parse(w.performedOn + "T00:00:00Z") >= start).map((w: any) => w.performedOn));
    return days.size;
  }, [sessions]);

  const queue = api.queue || { pending: 0, blocked: 0, rejected: 0 };
  const syncState = !api.me
    ? { tone: P.textMuted, icon: CloudOff, title: "On this device", detail: "Saved locally. Sign in to copy workouts to your account — nothing uploads on its own." }
    : queue.pending > 0
      ? { tone: P.caution, icon: CloudOff, title: `${queue.pending} waiting to sync`, detail: "Your workouts are safe on this device. They upload when the connection is available." }
      : queue.rejected > 0
        ? { tone: P.danger, icon: CloudOff, title: `${queue.rejected} could not sync`, detail: "Open History to see which workout the account refused. The device copy is unchanged." }
        : { tone: P.positive, icon: CheckCircle2, title: "Synced", detail: "Every saved workout is in your account." };

  return (
    <ScreenV2>
      <NextStep next={api.nextAction} onPress={() => navigation.navigate("Main", nextActionRoute(api.nextAction))} />

      {/* sync + this-week, side by side on wider screens */}
      <Surface style={{ gap: space.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <syncState.icon size={16} color={syncState.tone} />
          <Text style={[T.bodyStrong, { color: P.text }]}>{syncState.title}</Text>
          <View style={{ marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={[T.caption, { color: P.textMuted }]}>{week}/7 this week</Text>
          </View>
        </View>
        <Caption>{syncState.detail}</Caption>
        <WeekStrip
          todayIso={new Date().toISOString().slice(0, 10)}
          dates={[...sessions.map((w: any) => w.performedOn), ...(api.performanceDates || [])]}
        />
      </Surface>

      <View style={{ flexDirection: "row", gap: space.md }}>
        <QuickAction icon={<Dumbbell size={20} color={P.accent} />} title="Train" detail="Log a session" onPress={() => navigation.navigate("Train")} />
        <QuickAction icon={<TrendingUp size={20} color={P.accent} />} title="Progress" detail="See the trend" onPress={() => navigation.navigate("History")} />
      </View>
      <QuickAction icon={<ShieldCheck size={20} color={P.earned} />} title="Earn a verified rank" detail="A qualifying performance, reviewed by a person who is not you" onPress={() => navigation.navigate("Performance")} earned wide />

      <SectionHead label="DISCIPLINES" action="The nine ranks" onAction={() => navigation.navigate("Ranks")} />
      <View style={{ gap: space.sm }}>
        {api.disciplines.map((d: any) => (
          <DisciplineRow key={d.id} d={d} api={api} onPress={() => navigation.navigate("Discipline", { id: d.id })} />
        ))}
      </View>
      <Caption>Four independent disciplines. A rank in one never transfers to another, and no combined score exists.</Caption>

      <SectionHead label="TRAINING LIBRARY" action="Browse" onAction={() => navigation.navigate("Library", { source: "pack", group: "all" })} />
      <Pressable accessibilityRole="button" accessibilityLabel="Open the exercise library" onPress={() => navigation.navigate("Library", { source: "pack", group: "all" })} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
        <Surface style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[T.bodyStrong, { color: P.text }]}>{api.libraryCount} guided exercises</Text>
            <Caption>Movement guides, muscle maps and safety notes — written, not hidden behind a paywall.</Caption>
          </View>
          <ChevronRight size={18} color={P.textMuted} />
        </Surface>
      </Pressable>

      <View style={{ alignItems: "center", gap: 4, marginTop: space.md }}>
        <Text style={[T.overline, { color: P.textFaint }]}>MEASURE · PROVE · EARN · CLIMB</Text>
        <Caption style={{ textAlign: "center" }}>MONTE WO Strength Index™ · standards published only after independent approval</Caption>
      </View>
    </ScreenV2>
  );
}

function QuickAction({ icon, title, detail, onPress, earned = false, wide = false }: { icon: React.ReactNode; title: string; detail: string; onPress: () => void; earned?: boolean; wide?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${detail}`} onPress={onPress} style={({ pressed }) => [{ flex: wide ? undefined : 1 }, pressed && { opacity: 0.85 }]}>
      <Surface style={{ gap: 6, borderColor: earned ? "rgba(245,184,90,0.35)" : P.hairline, minHeight: 96 }}>
        {icon}
        <Text style={[T.subtitle, { color: P.text, fontWeight: "700" }]}>{title}</Text>
        <Caption>{detail}</Caption>
      </Surface>
    </Pressable>
  );
}

function DisciplineRow({ d, api, onPress }: { d: any; api: any; onPress: () => void }) {
  const card = api.me?.disciplines?.find((c: any) => c.discipline === d.id);
  const approved = card?.modelApproved && card?.ruleApproved;
  const rank = approved ? card.verified || card.provisional : null;
  const mine = (api.performances || []).filter((p: any) => p.discipline === d.id);
  const best = mine.sort((a: any, b: any) => b.kg - a.kg)[0] || null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}: ${rank ? `rank ${rank.rankId}` : best ? `best ${best.kg} kg` : "no performance yet"}`} onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <Surface style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md }}>
        <View style={{ width: 38, height: 38, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: P.inkRaised, borderWidth: 1, borderColor: P.hairline }}>
          <Dumbbell size={17} color={P.accent} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[T.bodyStrong, { color: P.text }]}>{d.name}</Text>
          <Caption>{rank ? "Verified and provisional tracked separately" : best ? "Best recorded attempt" : "No qualifying performance yet"}</Caption>
        </View>
        <View style={{ alignItems: "flex-end", gap: 1 }}>
          <Text style={[T.numeralSmall, { color: P.text }]}>{best ? `${Math.round(best.kg)}` : "—"}{best ? <Text style={[T.caption, { color: P.textMuted }]}> kg</Text> : null}</Text>
          <Text style={[T.caption, { color: rank ? P.earned : P.textFaint, fontSize: 10, fontWeight: "700" }]}>{rank ? "RANK EARNED" : "NO RANK"}</Text>
        </View>
      </Surface>
    </Pressable>
  );
}

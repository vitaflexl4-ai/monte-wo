import React from "react";
import { Text, View } from "react-native";
import { Award, CheckCircle2, TrendingUp } from "lucide-react-native";
import type { SessionSummary } from "../../../shared/live-session.js";
import { Action, Body, Caption, Hero, Overline, Surface, palette as P, space, typography as T } from "./design";
import { ScreenV2 } from "./ScreenV2";

// The post-session debrief: facts from the athlete's own record and at most one honest highlight.
// No coins, no confetti, no fabricated praise. If there is no record to celebrate, we say so plainly.
export function Debrief({ summary, nameOf, onDone, onTrainAgain, syncNote }: {
  summary: SessionSummary;
  nameOf: (id: string) => string;
  onDone: () => void;
  onTrainAgain: () => void;
  syncNote: string;
}) {
  const highlight = summary.highlight;
  return (
    <ScreenV2>
      <View style={{ gap: 6, marginTop: space.md }}>
        <Overline>SESSION SAVED</Overline>
        <Hero>{summary.isFirstSession ? "Your record starts here." : "Work logged."}</Hero>
        <Body>{syncNote}</Body>
      </View>

      <Surface style={{ gap: space.lg }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Stat value={String(summary.sets)} label="SETS" />
          <Stat value={String(Math.round(summary.volumeKg))} label="VOLUME" suffix="kg" />
          <Stat value={String(summary.bestKg)} label="TOP LOAD" suffix="kg" />
        </View>
        <View style={{ height: 1, backgroundColor: P.hairline }} />
        <View style={{ gap: 6 }}>
          <Caption>{summary.exercises} exercise{summary.exercises === 1 ? "" : "s"} · saved on this device first, synced separately</Caption>
        </View>
      </Surface>

      {highlight ? (
        <Surface accent={P.earned} style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Award size={16} color={P.earned} />
            <Overline style={{ color: P.earned }}>YOUR BEST YET · {nameOf(highlight.exerciseId).toUpperCase()}</Overline>
          </View>
          <Text style={[T.title, { color: P.text }]}>+{highlight.gainedKg} kg over your previous best</Text>
          <Caption>Measured against your own saved sessions only — never against other people, never a rank.</Caption>
        </Surface>
      ) : (
        <Surface style={{ gap: space.sm, flexDirection: "row", alignItems: "flex-start" }}>
          <CheckCircle2 size={16} color={P.positive} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={[T.bodyStrong, { color: P.text }]}>{summary.isFirstSession ? "This is your baseline." : "Consistent work, no new top load today."}</Text>
            <Caption>Progress is a trend across weeks, not a single session. Your record is kept either way.</Caption>
          </View>
        </Surface>
      )}

      {summary.records.length > 1 && (
        <Surface style={{ gap: space.sm }}>
          <Overline>OTHER GAINS THIS SESSION</Overline>
          {summary.records.slice(1).map((r) => (
            <View key={r.exerciseId} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={[T.body, { color: P.textSecondary }]}>{nameOf(r.exerciseId)}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <TrendingUp size={13} color={P.positive} />
                <Text style={[T.bodyStrong, { color: P.positive }]}>+{r.gainedKg} kg</Text>
              </View>
            </View>
          ))}
        </Surface>
      )}

      <Surface style={{ gap: space.xs }}>
        <Overline>WHAT THIS IS NOT</Overline>
        <Body>A saved workout is a training record. It does not earn a Discipline Rank, a streak bonus or points. A rank comes only from a qualifying performance under a published MONTE Standard, reviewed by a person who is not you.</Body>
      </Surface>

      <Action label="Done" onPress={onDone} />
      <Action label="Train again" variant="secondary" onPress={onTrainAgain} />
      <Caption style={{ textAlign: "center" }}>Rest is part of the plan.</Caption>
    </ScreenV2>
  );
}

function Stat({ value, label, suffix }: { value: string; label: string; suffix?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[T.numeral, { color: P.text }]}>{value}{suffix ? <Text style={[T.caption, { color: P.textMuted }]}> {suffix}</Text> : null}</Text>
      <Text style={[T.overline, { color: P.textMuted, fontSize: 9 }]}>{label}</Text>
    </View>
  );
}

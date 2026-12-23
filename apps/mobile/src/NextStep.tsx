import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import {
  UserRound,
  ShieldCheck,
  Repeat,
  ClipboardList,
  ArrowRight,
  type LucideIcon,
} from "lucide-react-native";
import type { NextAction } from "../../../shared/next-action.js";
import {
  logHonesty,
  estimateOneRepMax,
  honestyNote,
  type LogHonesty,
} from "../../../shared/rank-honesty.js";
import { Card, Label, Body, C } from "./ui";

const ICONS: Record<string, LucideIcon> = {
  profile: UserRound,
  performance: ClipboardList,
  evidence: ShieldCheck,
  retest: Repeat,
};

// Where each honest next step actually lives. No action is a dead end.
export const nextActionRoute = (n: NextAction): { screen: string; params?: any } => {
  if (n.action === "evidence" && n.discipline)
    return { screen: "Discipline", params: { id: n.discipline } };
  if (n.action === "profile") return { screen: "Profile" };
  return { screen: "Performance" };
};

// Honest-method notes (limits live in shared/rank-honesty.js so they are unit-tested): a ranking app should
// publish what a score cannot say, next to the score — not only in a methodology page nobody opens.
export function DisciplineScorecard({
  discipline,
  performances,
  standardsStatus,
  onLog,
}: {
  discipline: string;
  performances: { load: string; unit: "kg" | "lb"; reps: number; resultType: string; performedOn: string }[];
  standardsStatus: "draft" | "approved";
  onLog: () => void;
}) {
  const mine = performances.filter((p) => Number.isFinite(p.reps) && Number(p.load) > 0);
  const latest = mine[0] || null;
  const honesty: LogHonesty = latest ? logHonesty(latest.reps) : "unknown";
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Label>METHOD CHECK</Label>
        <View style={st.draftPill}>
          <Text style={st.draftText}>{standardsStatus === "approved" ? "APPROVED STANDARD" : "DRAFT — NOT OFFICIAL"}</Text>
        </View>
      </View>
      <Text style={st.section}>What your log can and cannot say</Text>
      <View style={st.rows}>
        <ScoreRow label="Estimated 1RM" value={latest ? estimateLabel(latest) : "—"} note="Epley · weight × (1 + reps ÷ 30), reps capped at 30. An estimate, never a tested max." />
        <ScoreRow label="Sample depth" value={String(mine.length) + (mine.length === 1 ? " log" : " logs")} note={mine.length < 3 ? "Thin sample: one or two logs describe a day, not a standard." : "Enough to watch a trend, not enough to claim a rank."} />
        <ScoreRow label="Range quality" value={honesty === "optimal" ? "Reliable" : honesty === "high-rep" ? "Drifting" : honesty === "repeat-range" ? "Weak" : "—"} note={latest ? honestyNote(latest.reps) : "No performance logged yet."} />
        <ScoreRow label="Verification" value="Self-reported" note={standardsStatus === "approved" ? "Above the verification floor this needs reviewed footage, not a screenshot." : "Nothing here is verified, and no rank can be awarded until the standard is approved."} />
      </View>
      <Text style={st.note}>
        Most ranking apps publish a score and leave its limits out. We show them next to your log.
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Log a ${discipline} performance`} onPress={onLog} style={({ pressed }) => [st.action, pressed && { opacity: 0.75 }]}>
        <Text style={st.actionText}>Log a qualifying {discipline} attempt</Text>
        <ArrowRight size={16} color={C.cyan} />
      </Pressable>
    </Card>
  );
}

const estimateLabel = (p: { load: string; unit: "kg" | "lb"; reps: number }) => {
  const raw = estimateOneRepMax(p.load, p.reps);
  return raw === null ? "—" : raw.toFixed(1) + " " + p.unit + " est.";
};

function ScoreRow({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <View style={st.scoreRow}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
        <Text style={st.scoreLabel}>{label}</Text>
        <Text style={st.scoreValue}>{value}</Text>
      </View>
      <Text style={st.scoreNote}>{note}</Text>
    </View>
  );
}

export function NextStep({
  next,
  onPress,
  compact = false,
}: {
  next: NextAction;
  onPress: () => void;
  compact?: boolean;
}) {
  const Icon = ICONS[next.action] || ArrowRight;
  return (
    <Card style={st.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={st.badge}>
          <Icon size={14} color={C.cyan} />
        </View>
        <Label>YOUR NEXT STEP</Label>
      </View>
      <Text style={st.headline}>{next.headline}</Text>
      {!compact && <Body>{next.detail}</Body>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={next.cta}
        onPress={onPress}
        style={({ pressed }) => [st.action, pressed && { opacity: 0.75 }]}
      >
        <Text style={st.actionText}>{next.cta}</Text>
        <ArrowRight size={16} color={C.cyan} />
      </Pressable>
      <Text style={st.note}>
        One step at a time · nothing is awarded for showing up
      </Text>
    </Card>
  );
}

// Last seven days of real activity: a saved session or a logged performance. No streak, no reward currency, no penalty
// for resting — rest days read as "rest", not as a failure.
export function WeekStrip({
  dates,
  todayIso,
}: {
  dates: string[];
  todayIso: string;
}) {
  const active = new Set(dates);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(todayIso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
    return { iso, label: "SMTWTFS"[d.getUTCDay()], on: active.has(iso) };
  });
  const count = days.filter((d) => d.on).length;
  return (
    <Card>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={st.section}>This week</Text>
        <Text style={st.count}>{count} of 7 logged</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 6, justifyContent: "space-between" }}>
        {days.map((d) => (
          <View
            key={d.iso}
            accessible
            accessibilityLabel={`${d.iso}: ${d.on ? "logged" : "rest"}`}
            style={st.day}
          >
            <View style={[st.dot, d.on && st.dotOn]} />
            <Text style={st.dayLabel}>{d.label}</Text>
          </View>
        ))}
      </View>
      <Text style={st.note}>
        A training record, not a streak. Resting is part of the plan.
      </Text>
    </Card>
  );
}

const st = StyleSheet.create({
  card: { gap: 10 },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#083b64",
    borderWidth: 1,
    borderColor: "#1d6ea8",
  },
  headline: { color: C.text, fontSize: 20, fontWeight: "800", lineHeight: 25, letterSpacing: -0.3 },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2c9aff",
    backgroundColor: "#0a2c4b",
  },
  actionText: { color: C.text, fontWeight: "700", fontSize: 13 },
  note: { color: "#7f97ad", fontSize: 10, letterSpacing: 0.2 },
  section: { color: C.text, fontSize: 15, fontWeight: "700" },
  count: { color: C.muted, fontSize: 11 },
  day: { alignItems: "center", gap: 5, flex: 1 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: "#27435f", backgroundColor: "#061322" },
  dotOn: { backgroundColor: C.cyan, borderColor: C.cyan },
  dayLabel: { color: C.muted, fontSize: 9, fontWeight: "700" },
  draftPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5, borderWidth: 1, borderColor: "#8a6320", backgroundColor: "#231a08" },
  draftText: { color: "#f0c46a", fontSize: 8, fontWeight: "800", letterSpacing: 0.8 },
  rows: { gap: 9 },
  scoreRow: { gap: 3, paddingBottom: 9, borderBottomWidth: 1, borderBottomColor: "#12283d" },
  scoreLabel: { color: C.muted, fontSize: 11, fontWeight: "600" },
  scoreValue: { color: C.text, fontSize: 12, fontWeight: "700" },
  scoreNote: { color: "#8ba3b8", fontSize: 10, lineHeight: 15 },
});

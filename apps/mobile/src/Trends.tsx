import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Defs, LinearGradient, Stop } from "react-native-svg";
import { TrendingUp, TrendingDown, Minus, Sparkles, CalendarDays } from "lucide-react-native";
import {
  Action,
  Body,
  Caption,
  Heading,
  Hero,
  Overline,
  Pill,
  Surface,
  palette as P,
  space,
  radius,
  typography as T,
} from "./design";
import { ScreenV2, useV2Head } from "./ScreenV2";

import {
  exerciseSeries,
  weeklyTrend,
  weeklyFrequency,
  consistencyWeeks,
  liftLeaders,
  trendReading,
  type TrendPoint as Point,
} from "../../../shared/trends.js";

// ---- screen ---------------------------------------------------------------------------------------------
export function Trends({ api, nameOf, onTrain }: { api: any; nameOf: (id: string) => string; onTrain: () => void }) {
  useV2Head({ title: "Progress", eyebrow: "YOUR RECORD", subtitle: "Facts from your own sessions — no ranks, no guesswork." });
  const workouts = api.history || [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selected, setSelected] = useState<string | null>(null);

  const exercises = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of workouts) for (const e of w.exercises || []) counts.set(e.exerciseId, (counts.get(e.exerciseId) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }, [workouts]);

  const current = selected || exercises[0] || null;
  const series = useMemo(() => (current ? exerciseSeries(workouts, current) : []), [workouts, current]);
  const trend = useMemo(() => weeklyTrend(series), [series]);
  const freq = useMemo(() => weeklyFrequency(workouts, todayIso, 8), [workouts, todayIso]);
  const streak = useMemo(() => consistencyWeeks(workouts, todayIso), [workouts, todayIso]);
  const leaders = useMemo(() => liftLeaders(workouts), [workouts]);

  if (!workouts.length) {
    return (
      <ScreenV2>
        <Surface style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Sparkles size={16} color={P.accent} /><Overline>NOTHING TO CHART YET</Overline></View>
          <Heading>Your record starts with one session.</Heading>
          <Body>Progress here is built only from workouts you actually save. There are no placeholder charts and no invented numbers.</Body>
          <Action label="Start training" onPress={onTrain} />
        </Surface>
      </ScreenV2>
    );
  }

  return (
    <ScreenV2>
      {current && (
        <Surface style={{ gap: space.md }} raised>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ gap: 2 }}>
              <Overline>TOP SET OVER TIME</Overline>
              <Heading>{nameOf(current)}</Heading>
            </View>
            {trend && <TrendBadge perWeek={trend.perWeek} />}
          </View>
          <Chart points={series} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Caption>{series.length} session{series.length === 1 ? "" : "s"} with this lift</Caption>
            {trend ? <Caption>Net {trend.changeKg >= 0 ? "+" : ""}{trend.changeKg} kg over the window</Caption> : <Caption>Trend needs 3+ sessions</Caption>}
          </View>
          {trend && (
            <Body>{trendReading(trend)}</Body>
          )}
        </Surface>
      )}

      <View>
        <Overline style={{ marginBottom: space.sm }}>CHOOSE A LIFT</Overline>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {exercises.slice(0, 10).map((id) => (
            <Pill key={id} label={nameOf(id)} selected={current === id} onPress={() => setSelected(id)} />
          ))}
        </View>
      </View>

      <Surface style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <CalendarDays size={15} color={P.accent} />
          <Overline>TRAINING FREQUENCY · LAST 8 WEEKS</Overline>
        </View>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 84 }}>
          {freq.map((w, i) => {
            const max = Math.max(1, ...freq.map((x) => x.sessions));
            return (
              <View key={w.startIso} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                <View style={{ width: "100%", height: Math.max(4, (w.sessions / max) * 60), borderRadius: 5, backgroundColor: i === freq.length - 1 ? P.accent : P.hairlineStrong }} />
                <Text style={[T.caption, { color: P.textFaint, fontSize: 9 }]}>{w.sessions}</Text>
              </View>
            );
          })}
        </View>
        <Caption>
          {streak > 1
            ? `${streak} weeks in a row with at least one session. Consistency is the one thing every strength programme agrees on.`
            : "Weekly session counts from your saved workouts. A week off is not a failure — the record just shows the gap."}
        </Caption>
      </Surface>

      {(leaders.improved || leaders.stalled.length > 0) && (
        <Surface style={{ gap: space.sm }}>
          <Overline>WHAT MOVED</Overline>
          {leaders.improved && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TrendingUp size={15} color={P.positive} />
              <Text style={[T.body, { color: P.textSecondary, flex: 1 }]}>Best gain: <Text style={{ color: P.text, fontWeight: "700" }}>{nameOf(leaders.improved.id)}</Text></Text>
              <Text style={[T.bodyStrong, { color: P.positive }]}>+{leaders.improved.changeKg} kg</Text>
            </View>
          )}
          {leaders.stalled.map((id) => (
            <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Minus size={15} color={P.textMuted} />
              <Text style={[T.body, { color: P.textSecondary, flex: 1 }]}>{nameOf(id)} holding</Text>
              <Text style={[T.caption, { color: P.textMuted }]}>flat</Text>
            </View>
          ))}
        </Surface>
      )}
      {/* Permanent, not conditional. This is the screen's honesty guard and it must be present before an athlete has
          enough history for the leaders block — otherwise the promise is only made to people who already trust it. */}
      <Caption style={{ textAlign: "center" }}>
        Compared across your own sessions. No comparison with other people is made or implied.
      </Caption>
    </ScreenV2>
  );
}

function TrendBadge({ perWeek }: { perWeek: number }) {
  const up = perWeek > 0.15, down = perWeek < -0.15;
  const Icon = up ? TrendingUp : down ? TrendingDown : Minus;
  const color = up ? P.positive : down ? P.danger : P.textMuted;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: P.hairline, backgroundColor: P.inkRaised }}>
      <Icon size={13} color={color} />
      <Text style={[T.caption, { color, fontWeight: "700" }]}>{up ? "+" : ""}{perWeek} kg/wk</Text>
    </View>
  );
}

function Chart({ points }: { points: Point[] }) {
  const W = 320, H = 132, PAD = 10;
  const kgs = points.map((p) => p.kg);
  const min = Math.min(...kgs), max = Math.max(...kgs);
  const span = Math.max(1, max - min);
  const xs = points.length === 1 ? [W / 2] : points.map((_, i) => PAD + (i / (points.length - 1)) * (W - PAD * 2));
  const ys = points.map((p) => H - PAD - ((p.kg - min) / span) * (H - PAD * 2));
  const d = points.length === 1 ? `M ${xs[0]} ${ys[0]}` : xs.map((x, i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(" ");
  const area = points.length > 1 ? `${d} L ${xs[xs.length - 1]} ${H - PAD} L ${xs[0]} ${H - PAD} Z` : "";
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={`Top set chart, ${points.length} points from ${points[0]?.kg} to ${points[points.length - 1]?.kg} kilograms`}>
      <Defs>
        <LinearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={P.accent} stopOpacity="0.30" />
          <Stop offset="1" stopColor={P.accent} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <Line key={f} x1={PAD} x2={W - PAD} y1={PAD + f * (H - PAD * 2)} y2={PAD + f * (H - PAD * 2)} stroke={P.hairline} strokeWidth="1" />
      ))}
      {area ? <Path d={area} fill="url(#trendFill)" /> : null}
      {points.length > 1 ? <Path d={d} fill="none" stroke={P.accent} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /> : null}
      {points.map((p, i) => (
        <Circle key={p.date} cx={xs[i]} cy={ys[i]} r={i === points.length - 1 ? 4.5 : 3} fill={i === points.length - 1 ? P.accent : P.inkCard} stroke={P.accent} strokeWidth="1.6" />
      ))}
    </Svg>
  );
}

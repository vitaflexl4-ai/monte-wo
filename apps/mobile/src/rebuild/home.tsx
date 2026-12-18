// MONTE WO — athlete-first Home (Phase 2 of the home redesign & navigation 2.0).
// The athlete, the rank, and the climb are the hero: identity, approved-rank state, progression,
// performance, activity, and an honest competitive preview — then START TRAINING.
// Hard rules (pinned by tests/rank-honesty.test.js and the webapp browser claim scan):
//   * never render an unapproved/unawarded rank as earned;
//   * never derive rank progress from insufficient data — the ladder shows identity and
//     position only, and no progress ratio is ever computed on the client;
//   * local bests are labelled training estimates (Epley), never results;
//   * competitive surfaces show real data or honest "not connected" states — no fabricated athletes.
import React, { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Activity, CalendarDays, Dumbbell, Trophy, UsersRound } from "lucide-react-native";
import { Button, Copy, EmptyState, Heading, Panel, R, Screen, Section, Tag, useColors } from "./ui";
import { bestLoggedEstimate, summarizeExerciseProgress, summarizeTrainingSnapshot } from "./model.js";
import { normalizeD1RankProfile, type D1DisciplineRank, type D1RankProfile } from "./rank-profile.js";
import { useAppData } from "./state";
import { formatWeight } from "./weight-units.js";
import { DISCIPLINES, Metric, formatTrainingDate, rankArtwork, timeOfDayGreeting } from "./screens";
import { request as requestMobileApi, restoreSession } from "../api";
import rankCatalog from "../generated/ranks.json";

// Layered hero photo (spec: assets/home) — trimmed, exported @1x/@2x/@3x; typography and CTA
// are native layers on top so text stays sharp at every density.
const athleteHero = require("../../assets/home/athlete-hero.webp");
const athleteFocus = require("../../assets/home/athlete/focus.webp");
const athleteDrive = require("../../assets/home/athlete/drive.webp");


type RankPick = { discipline: string; rankId: string } | null;

const RANKS = rankCatalog as Array<{ id: string; name: string; ordinal: number }>;

function rankOrdinal(id: string) {
  return RANKS.find((rank) => rank.id === id)?.ordinal ?? 0;
}
function rankName(id: string | null) {
  return id ? RANKS.find((rank) => rank.id === id)?.name || null : null;
}
function highestRank(cards: Record<string, D1DisciplineRank> | undefined, field: "verifiedRankId" | "provisionalRankId"): RankPick {
  let best: RankPick = null;
  for (const discipline of DISCIPLINES) {
    const rankId = cards?.[discipline.id]?.[field] || null;
    if (!rankId) continue;
    if (!best || rankOrdinal(rankId) > rankOrdinal(best.rankId)) best = { discipline: discipline.name, rankId };
  }
  return best;
}
// Same classification order and wording as the Ranks screen so Home and Ranks can never disagree.
function disciplineBadge(d1: D1DisciplineRank | undefined, hasProfile: boolean): { label: string; tone: "green" | "blue" | "gold" | "muted" } {
  const verifiedName = rankName(d1?.verifiedRankId || null);
  const provisionalName = rankName(d1?.provisionalRankId || null);
  if (verifiedName) return { label: `MONTE VERIFIED · ${verifiedName}`, tone: "green" };
  if (provisionalName) return { label: `PROVISIONAL · ${provisionalName}`, tone: "blue" };
  if (d1 && !d1.approved) return { label: "DRAFT · NO AWARD", tone: "muted" };
  if (d1?.pending || d1?.latestStatus === "verification-required") return { label: "REVIEW PENDING", tone: "gold" };
  return { label: hasProfile ? "NO RANK YET" : "NOT RANKED", tone: "muted" };
}

function DisciplinePR({ name, best, unit }: { name: string; unit: "kg" | "lb"; best: { estimateKg: number; loadKg: number; reps: number } | null }) {
  const R = useColors();
  return (
    <Panel pad={13} style={{ flex: 1, minWidth: 150, gap: 5 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ color: R.muted, fontSize: 12, fontWeight: "700" }}>{name}</Text>
        {best ? <Tag tone="green">BEST LOG</Tag> : <Tag tone="muted">NO LOG</Tag>}
      </View>
      <Text style={{ color: best ? R.dataBlue : R.dim, fontSize: 26, fontWeight: "900", letterSpacing: -0.8 }}>{best ? formatWeight(best.estimateKg, unit) : "—"}</Text>
      <Copy style={{ fontSize: 11 }}>{best ? `Est. 1RM from ${formatWeight(best.loadKg, unit)} × ${best.reps}` : "Log a 1–12 rep set to fill this slot"}</Copy>
    </Panel>
  );
}

export function HomeScreen() {
  const R = useColors();
  const router = useRouter();
  const { data, startWorkout } = useAppData();
  const snapshot = summarizeTrainingSnapshot(data.sessions);
  const progress = summarizeExerciseProgress(data.sessions);
  const firstName = data.displayName.trim().split(/\s+/)[0] || "Athlete";
  const initials = data.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "A";
  const [rankProfile, setRankProfile] = useState<D1RankProfile | null>(null);

  // Read-only D1 profile load when a session exists (same contract as the Ranks screen: never submits).
  useEffect(() => {
    let active = true;
    restoreSession()
      .then(async (session) => {
        if (!active) return;
        if (!session) return;
        try {
          const profile = normalizeD1RankProfile(
            await requestMobileApi("/strength/me"),
            DISCIPLINES.map((discipline) => discipline.id),
            RANKS.map((rank) => rank.id)
          );
          if (active) setRankProfile(profile);
        } catch {
          if (active) setRankProfile(null);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const personalRecords = new Map(DISCIPLINES.map((discipline) => [discipline.name, bestLoggedEstimate(data.sessions, discipline.exercises)]));
  const strongest = DISCIPLINES
    .map((discipline) => ({ discipline, best: personalRecords.get(discipline.name) }))
    .filter((entry) => entry.best)
    .sort((a, b) => (b.best!.estimateKg - a.best!.estimateKg))[0] || null;
  const topGain = progress.find((item) => item.trend === "up") || null;
  const hasAnyLog = [...personalRecords.values()].some(Boolean);

  const verifiedPick = highestRank(rankProfile?.cards, "verifiedRankId");
  const provisionalPick = highestRank(rankProfile?.cards, "provisionalRankId");
  const heroRank = verifiedPick || provisionalPick;
  const heroVerified = !!verifiedPick;
  const heroOrdinal = heroRank ? rankOrdinal(heroRank.rankId) : 0;
  const nextRank = heroRank && heroOrdinal < RANKS.length ? RANKS.find((rank) => rank.ordinal === heroOrdinal + 1) || null : null;

  const begin = () => { startWorkout(data.plan || undefined); router.push("/session"); };
  const latest = snapshot.recentSessions[0] || null;

  return (
    <Screen>
      {/* Layered hero: photo layer, scrim, then native type — the CTA stays a real button. */}
      <View style={{ borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: R.line, backgroundColor: R.surface2 }}>
        <Image source={snapshot.sessionsThisWeek > 0 ? athleteDrive : snapshot.totalSessions > 0 ? athleteFocus : athleteHero} resizeMode="cover" accessibilityLabel="MONTE WO training inspiration" style={{ width: "100%", aspectRatio: 864 / 535 }} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 14, paddingTop: 30, backgroundColor: "rgba(10, 10, 12, 0.78)" }}>
          <Text style={{ color: R.blue, fontSize: 11, fontWeight: "900", letterSpacing: 1.6 }}>LIFT. RANK. CLIMB HIGH.</Text>
          <View style={{ marginTop: 9 }}>
            <Button compact label="Open workout tracker" onPress={() => router.push("/(tabs)/workout")} icon={<Dumbbell size={15} color={R.buttonText} />} />
          </View>
        </View>
      </View>

      {/* A + F — athlete identity hero with the dominant START TRAINING action. */}
      <Panel style={{ borderColor: R.brandRed, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {data.avatar ? (
            <Image source={{ uri: data.avatar }} accessibilityLabel="Profile picture" style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: R.blue }} />
          ) : (
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: R.blueDark, borderWidth: 2, borderColor: R.blue, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: R.blue, fontSize: 22, fontWeight: "900" }}>{initials}</Text>
            </View>
          )}
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: R.blue, fontSize: 11, fontWeight: "900", letterSpacing: 1.4 }}>YOUR CLIMB</Text>
            <Heading size={24}>{data.displayName}</Heading>
            <Copy style={{ fontSize: 12 }}>{timeOfDayGreeting()}, {firstName} · every session is a step forward.</Copy>
          </View>
          {heroRank ? <Image source={rankArtwork[heroRank.rankId]} resizeMode="contain" accessibilityLabel={`${rankName(heroRank.rankId)} rank emblem`} style={{ width: 66, height: 66 }} /> : null}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {heroRank ? (
            <Tag tone={heroVerified ? "green" : "blue"}>{heroVerified ? `MONTE VERIFIED · ${rankName(heroRank.rankId)}` : `PROVISIONAL · ${rankName(heroRank.rankId)}`}</Tag>
          ) : (
            <Tag tone="muted">NOT RANKED</Tag>
          )}
          <Tag tone={rankProfile && rankProfile.approvedCount > 0 ? "gold" : "muted"}>
            {rankProfile ? `${rankProfile.approvedCount} of ${DISCIPLINES.length} standards published` : "DRAFT STANDARDS"}
          </Tag>
          {strongest ? <Tag tone="blue">TRAINING ESTIMATE</Tag> : null}
        </View>

        {heroRank ? (
          <Copy style={{ fontSize: 12 }}>{heroRank.discipline} discipline · {heroVerified ? "independent D1 result" : "self-reported, awaiting independent review"}.</Copy>
        ) : (
          <Copy style={{ fontSize: 12 }}>No awarded rank yet. Local estimates never award one — official results come only from the published D1 service.</Copy>
        )}
        {strongest ? (
          <Copy style={{ fontSize: 12 }}>Strongest estimate · {strongest.discipline.name} {formatWeight(strongest.best!.estimateKg, data.workoutWeightUnit)} ({formatWeight(strongest.best!.loadKg, data.workoutWeightUnit)} × {strongest.best!.reps}).</Copy>
        ) : null}

        {/* B — progression: the ladder shows identity and position only, never a fabricated progress ratio. */}
        <View accessibilityLabel="Rank ladder" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 4 }}>
          {RANKS.map((rank) => {
            const isCurrent = !!heroRank && rank.ordinal === heroOrdinal;
            const isNext = !!heroRank && rank.ordinal === heroOrdinal + 1;
            return (
              <View key={rank.id} style={{ alignItems: "center", width: "10.5%", opacity: !heroRank ? 0.4 : isCurrent ? 1 : rank.ordinal < heroOrdinal ? 0.6 : 0.35 }}>
                <View style={{ borderRadius: 999, borderWidth: isCurrent ? 2 : isNext ? 1 : 0, borderColor: isCurrent ? R.gold : R.dataBlue, padding: 2 }}>
                  <Image source={rankArtwork[rank.id]} resizeMode="contain" accessibilityLabel={`${rank.name} rank`} style={{ width: 30, height: 30 }} />
                </View>
              </View>
            );
          })}
        </View>
        <Copy style={{ fontSize: 11 }}>
          {heroRank
            ? `Current · ${rankName(heroRank.rankId)}${nextRank ? ` → Next · ${nextRank.name}` : " · highest rung held"}`
            : "Reference ladder · rank identities, not personal results"}
        </Copy>

        <Button label="START TRAINING" onPress={begin} icon={<Dumbbell size={18} color={R.buttonText} strokeWidth={2.5} />} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button compact variant="outline" label="View my rank" onPress={() => router.push("/(tabs)/ranks")} />
          <Button compact variant="outline" label="Explore athletes" onPress={() => router.push("/(tabs)/explore")} />
          <Button compact variant="outline" label="View performance" onPress={() => router.push("/(tabs)/profile")} />
        </View>
      </Panel>

      {/* B — rank progression detail: real D1 state per discipline, never merged or inferred. */}
      <Section title="Rank progression" action="Full profile" onAction={() => router.push("/(tabs)/ranks")} />
      <Panel style={{ gap: 9 }}>
        {rankProfile ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            <Tag tone="green">{`${rankProfile.verifiedCount} MONTE Verified`}</Tag>
            <Tag tone="blue">{`${rankProfile.provisionalCount} Provisional`}</Tag>
            <Tag tone="gold">{`${rankProfile.approvedCount} of ${DISCIPLINES.length} standards published`}</Tag>
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <Tag tone="gold">DRAFT — NOT OFFICIAL</Tag>
            <Copy style={{ fontSize: 12 }}>MONTE’s bundled standards are draft. No local workout estimate awards a rank; an official result appears only when the D1 service returns a result under published standards.</Copy>
          </View>
        )}
        {DISCIPLINES.map((discipline) => {
          const badge = disciplineBadge(rankProfile?.cards?.[discipline.id], !!rankProfile);
          return (
            <View key={discipline.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: R.surface3, borderWidth: 1, borderColor: R.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }}>
              <Text style={{ color: R.text, fontSize: 13, fontWeight: "800" }}>{discipline.name}</Text>
              <Tag tone={badge.tone}>{badge.label}</Tag>
            </View>
          );
        })}
        <Copy style={{ fontSize: 11 }}>Verified, pending and draft states stay separate. Nothing here is guessed from incomplete data.</Copy>
      </Panel>

      {/* C — performance snapshot from actual stored records. */}
      <Section title="Performance snapshot" action="Details" onAction={() => router.push("/(tabs)/profile")} />
      {hasAnyLog ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {DISCIPLINES.map((discipline) => <DisciplinePR key={discipline.id} name={discipline.name} best={personalRecords.get(discipline.name) || null} unit={data.workoutWeightUnit} />)}
          </View>
          {topGain ? (
            <Panel pad={13} style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Activity size={16} color={R.green} />
                <Text style={{ color: R.green, fontSize: 12, fontWeight: "800" }}>RECENT GAIN · {topGain.exercise}</Text>
              </View>
              <Copy style={{ fontSize: 12 }}>Estimated {topGain.changeKg! > 0 ? "+" : ""}{formatWeight(topGain.changeKg!, data.workoutWeightUnit)} versus your previous exposure ({formatWeight(topGain.latest.loadKg, data.workoutWeightUnit)} × {topGain.latest.reps}).</Copy>
            </Panel>
          ) : null}
          <Copy style={{ fontSize: 11 }}>Epley estimates from your own logged sets (1–12 reps). Training estimates are not verified results or ranks.</Copy>
        </>
      ) : (
        <EmptyState
          title="Your performance board starts with one set"
          body="Log a 1–12 rep set on squat, bench, deadlift or curl and your real best estimates appear here — never as a rank."
          action="Log your first set"
          onAction={begin}
        />
      )}

      {/* D — training activity from the saved record. */}
      <Section title="Training activity" action="Open Train" onAction={() => router.push("/(tabs)/workout")} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Metric icon={<Dumbbell size={16} color={R.blue} />} label="Sessions · last 7 days" value={`${snapshot.sessionsThisWeek}`} />
        <Metric icon={<Activity size={16} color={R.green} />} label="Sets · last 7 days" value={`${snapshot.setsThisWeek}`} tone={R.green} />
        <Metric icon={<CalendarDays size={16} color={R.gold} />} label="Training days · last 7" value={`${snapshot.trainingDaysThisWeek}`} tone={R.gold} />
      </View>
      {latest ? (
        <Panel style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: R.blueDark, alignItems: "center", justifyContent: "center" }}>
            <Dumbbell size={19} color={R.blue} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Heading size={15}>{latest.session.name || "Workout"}</Heading>
            <Copy style={{ fontSize: 12 }}>{formatTrainingDate(latest.session.completedAt)} · {latest.session.logs?.length || 0} movements · {latest.setCount} sets</Copy>
          </View>
          <Button compact label="Continue" onPress={begin} icon={<Dumbbell size={14} color={R.buttonText} />} />
        </Panel>
      ) : (
        <EmptyState
          title="Your first session starts the record"
          body="Finish a workout and it appears here with real sets, dates and totals — never estimated activity."
          action="Start a workout"
          onAction={begin}
        />
      )}
      <Copy style={{ fontSize: 11 }}>{snapshot.totalSessions} saved session{snapshot.totalSessions === 1 ? "" : "s"} · {snapshot.totalSets} logged sets · all stored on this device.</Copy>

      {/* E — competitive discovery preview: real destinations, honest states, zero fabricated activity. */}
      <Section title="Competitive discovery" />
      <Panel style={{ gap: 9 }}>
        {rankProfile ? (
          <Copy style={{ fontSize: 12 }}>Your standing in D1 · {rankProfile.verifiedCount} verified and {rankProfile.provisionalCount} provisional results published.</Copy>
        ) : (
          <Copy style={{ fontSize: 12 }}>Leaderboards, featured athletes and challenges appear only when real, consented services exist. Nothing here is simulated.</Copy>
        )}
        <Button compact variant="outline" label="Standards & standings" onPress={() => router.push("/(tabs)/explore")} icon={<Trophy size={14} color={R.text} />} />
        <Button compact variant="outline" label="Community & friends" onPress={() => router.push("/(tabs)/friends")} icon={<UsersRound size={14} color={R.text} />} />
      </Panel>

      <Copy style={{ textAlign: "center", fontSize: 11 }}>A product of VitaFlex · built around your real training record.</Copy>
    </Screen>
  );
}

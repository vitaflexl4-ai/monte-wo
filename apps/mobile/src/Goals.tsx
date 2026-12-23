import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Target, Check, Plus, ChevronRight } from "lucide-react-native";
import {
  Action,
  Body,
  Caption,
  Heading,
  Hero,
  Overline,
  Pill,
  Stepper,
  Surface,
  palette as P,
  space,
  radius,
  typography as T,
} from "./design";
import { ScreenV2, useV2Head } from "./ScreenV2";
import { bestSetG, createGoal, goalProgress, orderGoals, restoreGoals, toGrams, fromGrams, MAX_GOALS, type Goal } from "../../../shared/goals.js";

// A goal is a commitment the athlete makes to themselves. This screen has exactly three jobs:
//   1. show honestly how far their own logged sets are from the number they chose,
//   2. let them choose or change that number,
//   3. never pretend the goal is a rank, a streak, or a score.
// There is deliberately no deadline picker, no reminder, no celebration animation and no progress bar that can
// exceed 100%.

const KG = "kg" as const;
const LB = "lb" as const;

export function Goals({
  api,
  nameOf,
  onSave,
}: {
  api: { history: any[]; goals: Goal[] };
  nameOf: (id: string) => string;
  onSave: (goals: Goal[]) => Promise<void> | void;
}) {
  useV2Head({
    title: "Goals",
    eyebrow: "COMMITMENTS",
    subtitle: "Numbers you chose, measured against sets you actually logged.",
  });

  const workouts = api.history || [];
  const [goals, setGoals] = useState<Goal[]>(() => restoreGoals(api.goals));
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [composing, setComposing] = useState(false);
  const [target, setTarget] = useState("");
  const [error, setError] = useState<string | null>(null);

  const ordered = useMemo(() => orderGoals(goals, workouts), [goals, workouts]);

  // Only lifts the athlete has actually logged can be goals — there is no invented starting point.
  const trained = useMemo(() => {
    const best = new Map<string, number>();
    for (const g of goals) best.set(g.exerciseId, 0);
    for (const w of workouts) for (const e of w.exercises || []) {
      if (!(e.sets || []).length) continue;
      const b = bestSetG(workouts, e.exerciseId);
      if (b) best.set(e.exerciseId, Math.max(best.get(e.exerciseId) || 0, b));
    }
    return [...best.entries()].filter(([, g]) => g > 0).sort((a, b) => b[1] - a[1]);
  }, [workouts, goals]);

  const [picked, setPicked] = useState<string | null>(null);
  const exerciseId = picked || trained[0]?.[0] || null;
  const currentBest = exerciseId ? bestSetG(workouts, exerciseId) : null;

  const commit = async (next: Goal[], message?: string) => {
    setGoals(next);
    setError(null);
    try {
      await onSave(next);
      if (message) setError(message);
    } catch (e: any) {
      setError(e?.message || "Could not save this goal on the device.");
      // The list is not rolled back: it reflects what the athlete asked for, and the error says it did not persist.
    }
  };

  const add = async () => {
    if (!exerciseId) { setError("Log a set for a lift before setting a goal for it."); return; }
    try {
      const targetG = toGrams(target, unit);
      if (goals.length >= MAX_GOALS) throw Error(`You can keep ${MAX_GOALS} goals at a time.`);
      if (goals.some((g) => g.exerciseId === exerciseId && g.targetG === targetG)) throw Error("That goal is already on your list.");
      const goal = createGoal({
        id: makeId(),
        exerciseId,
        targetG,
        workouts,
        createdAt: new Date().toISOString(),
      });
      await commit([...goals, goal], "Goal saved on this device.");
      setComposing(false);
      setTarget("");
    } catch (e: any) {
      setError(humanise(e));
    }
  };

  const remove = async (id: string) => {
    await commit(goals.filter((g) => g.id !== id), "Goal removed. Your logged sets are unchanged.");
  };

  return (
    <ScreenV2>
      <Surface style={{ gap: space.md }} raised>
        <Overline>A COMMITMENT, NOT A BADGE</Overline>
        <Hero>Pick a number. Earn it honestly.</Hero>
        <Body>
          A goal is measured against sets you have already logged — never a projection, never a comparison with someone
          else. Meeting one is a fact about your training. It is not a rank: a rank requires a reviewed performance.
        </Body>
        {!composing ? (
          <Action
            label={goals.length ? "Add another goal" : "Set a goal"}
            icon={<Plus size={17} color="#fff" />}
            onPress={() => { setComposing(true); setError(null); }}
          />
        ) : null}
      </Surface>

      {composing ? (
        <Surface style={{ gap: space.md }}>
          <Overline>WHICH LIFT</Overline>
          {trained.length === 0 ? (
            <Body style={{ color: P.textMuted }}>
              No lift has a logged set yet. Finish a session in Train and the lifts you train will appear here.
            </Body>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {trained.map(([id, best]) => (
                <Pill
                  key={id}
                  label={`${nameOf(id)} · ${fromGrams(best, unit)} ${unit}`}
                  selected={exerciseId === id}
                  onPress={() => setPicked(id)}
                />
              ))}
            </View>
          )}

          {exerciseId ? (
            <>
              <Overline>YOUR TARGET</Overline>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Stepper label={`TARGET · ${unit.toUpperCase()}`} value={target} onChange={setTarget} step={2.5} decimals min={1} max={2204} />
                <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                  <Pill label="kg" selected={unit === "kg"} onPress={() => setUnit("kg")} />
                  <Pill label="lb" selected={unit === "lb"} onPress={() => setUnit("lb")} />
                </View>
              </View>
              <Caption>
                Your best logged {nameOf(exerciseId)} is {currentBest ? `${fromGrams(currentBest, unit)} ${unit}` : "—"}.
                A goal must be above that; a number you have already hit is a record, not a goal.
              </Caption>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Action label="Save goal" onPress={add} disabled={!target || !trained.length} />
                </View>
                <View style={{ flex: 1 }}>
                  <Action label="Cancel" variant="secondary" onPress={() => { setComposing(false); setTarget(""); setError(null); }} />
                </View>
              </View>
            </>
          ) : null}
        </Surface>
      ) : null}

      {error ? (
        <Surface style={{ gap: space.xs, borderColor: P.hairlineStrong }}>
          <Caption style={{ color: P.textSecondary }}>{error}</Caption>
        </Surface>
      ) : null}

      {ordered.length === 0 && !composing ? (
        <Surface style={{ alignItems: "center", gap: space.sm }}>
          <Target size={22} color={P.textMuted} />
          <Body style={{ textAlign: "center", color: P.textMuted }}>
            No goals yet. When you have one, this is where its honest progress will live.
          </Body>
        </Surface>
      ) : null}

      {ordered.map(({ goal, progress }) => (
        <GoalCard
          key={goal.id}
          name={nameOf(goal.exerciseId)}
          progress={progress}
          unit={unit}
          onRemove={() => remove(goal.id)}
        />
      ))}

      {ordered.length > 0 ? (
        <Caption style={{ textAlign: "center" }}>
          Goals are stored on this device. Nothing about them is shared, ranked, or shown to anyone else.
        </Caption>
      ) : null}
    </ScreenV2>
  );
}

function GoalCard({
  name,
  progress,
  unit,
  onRemove,
}: {
  name: string;
  progress: any;
  unit: "kg" | "lb";
  onRemove: () => void;
}) {
  const pct = Math.round(progress.progress * 100);
  const current = fromGrams(progress.currentG, unit);
  const target = fromGrams(progress.targetG, unit);
  return (
    <Surface style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        {progress.achieved ? <Check size={16} color={P.earned} /> : <Target size={16} color={P.accent} />}
        <Heading style={{ flex: 1, fontSize: 16 }}>{name}</Heading>
        <Text style={[T.numeralSmall, { color: progress.achieved ? P.earned : P.text }]}>{current} / {target} {unit}</Text>
      </View>

      {/* A bounded bar. It cannot exceed 100%, because that would read as a score. */}
      <View style={{ height: 8, borderRadius: 4, backgroundColor: P.hairline, overflow: "hidden" }}>
        <View style={{ width: `${Math.min(100, pct)}%`, height: "100%", backgroundColor: progress.achieved ? P.earned : P.accent }} />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Caption style={{ flex: 1 }}>{progress.note}</Caption>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove the ${name} goal`}
          onPress={onRemove}
          hitSlop={8}
          style={{ paddingHorizontal: 8, paddingVertical: 4 }}
        >
          <ChevronRight size={15} color={P.textMuted} />
        </Pressable>
      </View>
    </Surface>
  );
}

function makeId(): string {
  // A local id is enough: a goal is a device record, and duplicates are prevented by exercise + target.
  return "goal-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function humanise(e: any): string {
  const code = String(e?.code || "");
  if (code === "target-already-met") return "You have already logged that number. Choose a target above your best.";
  if (code === "no-history-for-exercise") return "Log a set for this lift first. A goal needs a real starting point.";
  if (code === "target-too-light") return "That target is too light to be a strength goal.";
  if (code === "invalid-load") return "Enter a target weight as a number.";
  return e?.message || "That goal could not be set.";
}

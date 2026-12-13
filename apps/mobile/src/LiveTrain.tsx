import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import * as Crypto from "expo-crypto";
import { ChevronRight, Plus, Repeat, Timer, Trash2, X } from "lucide-react-native";
import {
  startSession,
  putSet,
  addExercise,
  startFromTemplate,
  removeSet,
  repeatLastSet,
  setRestSeconds,
  totalSets,
  totalVolumeKg,
  isSessionEmpty,
  toWorkoutRecord,
  sessionSummary,
  SessionError,
  type LiveSession,
} from "../../../shared/live-session.js";
import { buildTemplates, templateReading, templateToExercises } from "../../../shared/templates.js";
import { validateSet, validateWorkout } from "../../../shared/workouts.js";
import { Action, Body, Caption, Heading, Hero, Overline, Pill, Sheet, Stepper, Surface, palette as P, space, radius, typography as T } from "./design";
import { ScreenV2, useV2Head } from "./ScreenV2";

const today = () => new Date().toISOString().slice(0, 10);
const errorText = (e: unknown) => {
  const code = (e as any)?.code;
  if (code) return String(code).replaceAll("-", " ");
  return e instanceof Error ? e.message : String(e);
};

export function LiveTrain({ api, onSave, onFinish, onOpenLibrary }: {
  api: any;
  onSave: (workout: any) => Promise<void>;
  onFinish: (summary: ReturnType<typeof sessionSummary>) => void;
  onOpenLibrary: () => void;
}) {
  const [session, setSession] = useState<LiveSession | null>(null);
  const [status, setStatus] = useState("Loading your session…");
  const [banner, setBanner] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [search, setSearch] = useState("");
  // On resume, open the exercise that was last trained. A returning athlete must see what they logged, not a list of
  // collapsed cards — otherwise "Resumed where you left off" is a claim the screen does not honour.
  const [expanded, setExpanded] = useState<string | null>(null);
  const seededExpanded = useRef(false);
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useV2Head({ title: "Train", eyebrow: "LIVE SESSION" });

  // Restore an in-progress session on open: this is the "close the app and lose nothing" guarantee.
  useEffect(() => {
    mounted.current = true;
    (async () => {
      try {
        const saved = await api.session.load();
        if (!mounted.current) return;
        setSession(saved);
        setStatus(saved ? "Resumed where you left off." : "Ready when you are.");
      } catch (e) {
        setStatus("Saved session could not be read. It was not overwritten.");
      }
    })();
    return () => { mounted.current = false; };
  }, [api]);

  useEffect(() => {
    if (!rest) return;
    const h = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(h);
  }, [rest]);

  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;

  useEffect(() => {
    if (seededExpanded.current || !session?.exercises?.length) return;
    seededExpanded.current = true;
    // The last exercise with a logged set, else the last added one.
    const withSets = [...session.exercises].reverse().find((e: any) => e.sets?.length);
    setExpanded((withSets || session.exercises[session.exercises.length - 1]).exerciseId);
  }, [session]);

  // Every mutation is persisted immediately, before any UI acknowledgement.
  const commit = async (next: LiveSession, message?: string) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setSession(stamped);
    try {
      await api.session.save(stamped);
      setStatus("Saved on this device.");
      if (message) setBanner(message);
    } catch (e) {
      setBanner(`Not saved: ${errorText(e)}`);
    }
  };

  const ensure = async (): Promise<LiveSession> => {
    if (session) return session;
    const fresh = { ...startSession({ id: Crypto.randomUUID(), performedOn: today() }), startedAt: new Date().toISOString() };
    await commit(fresh);
    return fresh;
  };

  const logSet = async (exerciseId: string, load: string, reps: string, unit: "kg" | "lb", index: number | null = null) => {
    try {
      validateSet({ load, reps: Number(reps), unit });
      const base = await ensure();
      const next = putSet(base, { exerciseId, set: { load, reps: Number(reps), unit }, index });
      await commit(next);
      setRest({ until: Date.now() + (next.restSeconds || 90) * 1000, total: next.restSeconds || 90 });
      setBanner(index === null ? "Set logged · saved on this device." : "Set updated.");
      return true;
    } catch (e) {
      setBanner(errorText(e));
      return false;
    }
  };

  // Adding a movement must actually add it to the session. It records no set, so it cannot invent a number.
  const doAdd = async (id: string, name: string) => {
    try {
      const base = await ensure();
      await commit(addExercise(base, id), `${name} ready. Log your first set.`);
      setExpanded(id);
    } catch (e) { setBanner(errorText(e)); }
  };

  const doRepeat = async (exerciseId: string) => {
    try {
      const base = await ensure();
      const next = repeatLastSet(base, exerciseId);
      await commit(next, "Same set added.");
      setRest({ until: Date.now() + (next.restSeconds || 90) * 1000, total: next.restSeconds || 90 });
    } catch (e) { setBanner(errorText(e)); }
  };

  const doRemove = async (exerciseId: string, index: number) => {
    if (!session) return;
    try { await commit(removeSet(session, exerciseId, index), "Set removed."); }
    catch (e) { setBanner(errorText(e)); }
  };

  const discard = () => confirmAction("Discard this session?", "The sets recorded in this session are removed from this device. Saved workouts are not affected.", async () => {
    await api.session.clear();
    setSession(null);
    setRest(null);
    setBanner("Session discarded. Nothing was saved.");
  });

  const finish = async () => {
    if (!session || isSessionEmpty(session)) { setBanner("Log at least one set before finishing."); return; }
    setBusy(true);
    try {
      const current = session;
      const record = toWorkoutRecord(current);
      // Validate against the catalog the app actually ships, so a saved session is always restorable.
      validateWorkout(record, new Set(api.exerciseIds));
      const summary = sessionSummary(current, api.history || []);
      await onSave(record);
      await api.session.clear();
      setSession(null);
      setRest(null);
      onFinish(summary);
    } catch (e) {
      setBanner(`Could not finish: ${errorText(e)}`);
    } finally { setBusy(false); }
  };

  const catalog = api.catalog;
  const nameOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of catalog) map.set(e.id, e.name);
    return (id: string) => map.get(id) || id;
  }, [catalog]);

  const previousSets = useMemo(() => {
    const map = new Map<string, { performedOn: string; sets: any[] }>();
    for (const w of api.history || []) {
      for (const e of w.exercises || []) if (!map.has(e.exerciseId) && e.sets?.length) map.set(e.exerciseId, { performedOn: w.performedOn, sets: e.sets });
    }
    return map;
  }, [api.history]);

  const sets = session ? totalSets(session) : 0;
  const volume = session ? totalVolumeKg(session) : 0;
  const elapsed = session?.startedAt ? Math.max(0, Math.floor((now - Date.parse(session.startedAt)) / 60000)) : 0;

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalog.slice();
    if (!q) return list.slice(0, 40);
    return list.filter((e: any) => e.name.toLowerCase().includes(q) || (e.muscles || []).some((m: string) => m.includes(q)) || (e.group || "").includes(q)).slice(0, 40);
  }, [catalog, search]);

  // Templates are built from the athlete's own saved sessions. No history means no suggestions, and we say so.
  const templates = useMemo(() => buildTemplates(api.history || [], { limit: 3, nameOf }), [api.history, nameOf]);

  const startFrom = async (template: any) => {
    try {
      const fresh = startFromTemplate(
        { id: Crypto.randomUUID(), performedOn: today(), title: template.label },
        templateToExercises(template),
      );
      await commit({ ...fresh, startedAt: new Date().toISOString() }, `${template.label} ready. Loads are from ${template.performedOn}; nothing is logged until you log it.`);
      setBanner(`${template.label} ready. Loads are from ${template.performedOn}; nothing is logged until you log it.`);
    } catch (e) { setBanner(errorText(e)); }
  };

  return (
    <ScreenV2>
      {/* status line — honest, quiet, always present */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={[st.dot, { backgroundColor: session ? P.accent : P.textFaint }]} />
        <Caption>{banner ?? status}</Caption>
        {session ? <Caption style={{ marginLeft: "auto" }}>{elapsed} min</Caption> : null}
      </View>

      {!session ? (
        <Surface style={{ gap: space.lg }} raised>
          <Overline>START A SESSION</Overline>
          <Hero>One set at a time.</Hero>
          <Body>Everything you log is saved on this device the moment you add it — close the app mid-set and pick up exactly where you left off.</Body>
          <Action label="Begin a session" onPress={async () => { await ensure(); }} />
          <Action label="Pick from the library" variant="secondary" onPress={onOpenLibrary} />
        </Surface>
      ) : null}

      {!session && templates.length > 0 ? (
        <Surface style={{ gap: space.sm }}>
          <Overline>REPEAT ONE OF YOURS</Overline>
          <Caption>
            Built from sessions you saved. Each one shows the loads you actually used — a record, not a recommendation.
          </Caption>
          {templates.map((t: any) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`Start ${t.label}, trained ${t.timesPerformed} times`}
              onPress={() => startFrom(t)}
              style={({ pressed }) => [st.pickRow, pressed && { backgroundColor: P.inkCardAlt }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[T.bodyStrong, { color: P.text }]}>{t.label}</Text>
                <Text style={[T.caption, { color: P.textMuted }]}>{templateReading(t)}</Text>
              </View>
              <ChevronRight size={16} color={P.textMuted} />
            </Pressable>
          ))}
        </Surface>
      ) : null}

      {!session && templates.length === 0 ? (
        <Caption>
          No repeats yet. Finish a session and it becomes a starting point you can use again.
        </Caption>
      ) : null}

      {session ? (
        <>
          <Surface style={{ gap: space.md, borderColor: restLeft > 0 ? P.accentHair : P.hairline }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ gap: 2 }}>
                <Overline>{session.performedOn}</Overline>
                <Heading>{session.title}</Heading>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Discard session" onPress={discard} hitSlop={8} style={st.iconBtn}>
                <Trash2 size={16} color={P.textMuted} />
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", gap: space.lg }}>
              <Metric label="SETS" value={String(sets)} />
              <Metric label="VOLUME" value={`${Math.round(volume)}`} suffix="kg" />
              <Metric label="EXERCISES" value={String(session.exercises.length)} />
            </View>
            {restLeft > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Resting, ${restLeft} seconds left. Tap to skip.`} onPress={() => setRest(null)} style={st.restBar}>
                <View style={[st.restFill, { width: `${Math.min(100, (restLeft / (rest?.total || 90)) * 100)}%` }]} />
                <View style={st.restInner}>
                  <Timer size={14} color={P.accent} />
                  <Text style={[T.caption, { color: P.text, fontWeight: "800" }]}>REST {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}</Text>
                  <Text style={[T.caption, { color: P.textMuted, marginLeft: "auto" }]}>tap to skip</Text>
                </View>
              </Pressable>
            )}
          </Surface>

          {session.exercises.map((exercise) => (
            <ExerciseCard
              key={exercise.exerciseId}
              name={nameOf(exercise.exerciseId)}
              sets={exercise.sets}
              previous={previousSets.get(exercise.exerciseId)}
              expanded={expanded === exercise.exerciseId}
              onToggle={() => setExpanded(expanded === exercise.exerciseId ? null : exercise.exerciseId)}
              onLog={(load, reps, unit) => logSet(exercise.exerciseId, load, reps, unit)}
              onUpdate={(index, load, reps, unit) => logSet(exercise.exerciseId, load, reps, unit, index)}
              onRepeat={() => doRepeat(exercise.exerciseId)}
              onRemove={(index) => doRemove(exercise.exerciseId, index)}
            />
          ))}

          {!session.exercises.length && (
            <Surface style={{ alignItems: "center", gap: space.sm }}>
              <Body style={{ textAlign: "center" }}>Nothing logged yet. Add your first exercise below.</Body>
            </Surface>
          )}

          <Action label={session.exercises.length ? "Add another exercise" : "Add an exercise"} icon={<Plus size={17} color="#fff" />} onPress={() => setPicker(true)} />
          <Action label={busy ? "Saving…" : "Finish & save workout"} variant="earned" busy={busy} disabled={!sets} onPress={finish} />
          <Caption style={{ textAlign: "center" }}>Saving a workout records training. It never awards a rank — that only comes from a reviewed performance.</Caption>
        </>
      ) : null}

      <Sheet visible={picker} onClose={() => setPicker(false)} title="Add an exercise">
        <View style={{ marginBottom: space.md }}>
          <StepperSearch value={search} onChange={setSearch} />
        </View>
        <View style={{ gap: space.sm }}>
          {suggestions.map((e: any) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={`Add ${e.name}`}
              onPress={async () => {
                setPicker(false);
                setSearch("");
                await doAdd(e.id, e.name);
              }}
              style={({ pressed }) => [st.pickRow, pressed && { backgroundColor: P.inkCardAlt }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[T.bodyStrong, { color: P.text }]}>{e.name}</Text>
                <Text style={[T.caption, { color: P.textMuted }]}>{(e.muscles || []).join(" · ")}</Text>
              </View>
              <ChevronRight size={16} color={P.textMuted} />
            </Pressable>
          ))}
          {!suggestions.length && <Caption>No exercise matches “{search}”.</Caption>}
        </View>
      </Sheet>

      <RestSheet session={session} onChange={async (seconds) => { if (session) await commit(setRestSeconds(session, seconds)); }} />
    </ScreenV2>
  );
}

function StepperSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { TextInput } = require("react-native");
  return (
    <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: P.hairlineStrong, backgroundColor: P.inkRaised, paddingHorizontal: space.md }}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Search exercises, muscles, equipment…"
        placeholderTextColor={P.textFaint}
        accessibilityLabel="Search exercises"
        autoCorrect={false}
        autoCapitalize="none"
        style={{ color: P.text, fontSize: 15, paddingVertical: 13 }}
      />
    </View>
  );
}

function Metric({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <View style={{ gap: 1 }}>
      <Text style={[T.numeralSmall, { color: P.text }]}>{value}{suffix ? <Text style={[T.caption, { color: P.textMuted }]}> {suffix}</Text> : null}</Text>
      <Text style={[T.overline, { color: P.textMuted, fontSize: 9 }]}>{label}</Text>
    </View>
  );
}

function RestSheet({ session, onChange }: { session: LiveSession | null; onChange: (s: number) => void }) {
  const [open, setOpen] = useState(false);
  if (!session) return null;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Change rest timer" onPress={() => setOpen(true)} hitSlop={8}>
        <Text style={[T.caption, { color: P.accent, textAlign: "center", fontWeight: "700" }]}>Rest timer · {session.restSeconds}s</Text>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Rest timer">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {[45, 60, 90, 120, 150, 180, 240].map((s) => (
            <Pill key={s} label={`${s}s`} selected={session.restSeconds === s} onPress={() => { onChange(s); setOpen(false); }} />
          ))}
        </View>
        <Caption style={{ marginTop: space.md }}>Applies to new sets in this session. Rest is part of training, not a penalty.</Caption>
      </Sheet>
    </>
  );
}

function ExerciseCard({ name, sets, previous, expanded, onToggle, onLog, onUpdate, onRepeat, onRemove }: {
  name: string;
  sets: { load: string; reps: number; unit: "kg" | "lb" }[];
  previous?: { performedOn: string; sets: any[] };
  expanded: boolean;
  onToggle: () => void;
  onLog: (load: string, reps: string, unit: "kg" | "lb") => Promise<boolean>;
  onUpdate: (index: number, load: string, reps: string, unit: "kg" | "lb") => Promise<boolean>;
  onRepeat: () => void;
  onRemove: (index: number) => void;
}) {
  const last = sets[sets.length - 1] || previous?.sets?.[previous.sets.length - 1];
  const [load, setLoad] = useState(last ? String(last.load) : "");
  const [reps, setReps] = useState(last ? String(last.reps) : "5");
  const [unit, setUnit] = useState<"kg" | "lb">(last?.unit || "kg");
  const [editing, setEditing] = useState<number | null>(null);

  useEffect(() => {
    if (editing === null && last) { setLoad(String(last.load)); setReps(String(last.reps)); setUnit(last.unit); }
    // Only re-seed when the exercise switches or the last set changes identity.
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const ok = editing === null ? await onLog(load, reps, unit) : await onUpdate(editing, load, reps, unit);
    setEditing(null);
    if (!ok) return;
  };

  return (
    <Surface style={{ gap: space.md }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${sets.length} sets`} onPress={onToggle} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[T.subtitle, { color: P.text, fontWeight: "700" }]}>{name}</Text>
          <Text style={[T.caption, { color: P.textMuted }]}>
            {sets.length ? `${sets.length} set${sets.length === 1 ? "" : "s"} · best ${bestOf(sets)}` : "No sets yet"}
            {previous ? ` · last ${previous.performedOn}` : ""}
          </Text>
        </View>
        <ChevronRight size={17} color={P.textMuted} style={expanded ? { transform: [{ rotate: "90deg" }] } : undefined} />
      </Pressable>

      {(expanded || sets.length === 0) && (
        <>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Stepper label={`LOAD · ${unit.toUpperCase()}`} value={load} onChange={setLoad} step={2.5} decimals min={0} max={2204} />
            <Stepper label="REPS" value={reps} onChange={setReps} step={1} min={1} max={1000} />
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Pill label="kg" selected={unit === "kg"} onPress={() => setUnit("kg")} />
            <Pill label="lb" selected={unit === "lb"} onPress={() => setUnit("lb")} />
            {previous && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Use last session values ${previous.sets.map((s) => `${s.load}${s.unit}×${s.reps}`).join(", ")}`}
                onPress={() => { const p2 = previous.sets[previous.sets.length - 1]; setLoad(String(p2.load)); setReps(String(p2.reps)); setUnit(p2.unit); }}
                style={st.prevChip}
              >
                <Text style={[T.caption, { color: P.accent, fontWeight: "700" }]}>LAST {previous.sets[0].load}{previous.sets[0].unit}×{previous.sets[0].reps}</Text>
              </Pressable>
            )}
          </View>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Action label={editing === null ? "Log set" : "Update set"} onPress={submit} />
            </View>
            {sets.length > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel="Repeat the last set" onPress={onRepeat} style={st.repeatBtn}>
                <Repeat size={18} color={P.accent} />
              </Pressable>
            )}
          </View>

          {sets.length > 0 && (
            <View style={{ gap: 6 }}>
              {sets.map((s, i) => (
                <View key={i} style={[st.setRow, editing === i && { borderColor: P.accent }]}>
                  <Text style={[T.caption, { color: P.textMuted, width: 22 }]}>{i + 1}</Text>
                  <Text style={[T.bodyStrong, { color: P.text, flex: 1 }]}>{s.load} {s.unit} × {s.reps}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Edit set ${i + 1}`} hitSlop={6} onPress={() => { setEditing(i); setLoad(String(s.load)); setReps(String(s.reps)); setUnit(s.unit); }}>
                    <Text style={[T.caption, { color: P.accent, fontWeight: "700" }]}>Edit</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove set ${i + 1}`} hitSlop={6} onPress={() => { if (editing === i) setEditing(null); onRemove(i); }}>
                    <X size={14} color={P.textFaint} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </Surface>
  );
}

const bestOf = (sets: { load: string; unit: string }[]) =>
  sets.reduce((best, s) => {
    const kg = Number(s.load) * (s.unit === "lb" ? 0.45359237 : 1);
    return kg > best.kg ? { kg, label: `${s.load} ${s.unit}` } : best;
  }, { kg: 0, label: "—" }).label;

function confirmAction(title: string, message: string, action: () => void) {
  if (Platform.OS === "web") {
    const ok = typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`);
    if (ok) action();
    return;
  }
  Alert.alert(title, message, [{ text: "Cancel", style: "cancel" }, { text: "Confirm", style: "destructive", onPress: action }]);
}

const st: any = {
  dot: { width: 7, height: 7, borderRadius: 4 },
  iconBtn: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: P.hairline, backgroundColor: P.inkRaised },
  restBar: { height: 38, borderRadius: radius.sm, backgroundColor: P.inkRaised, overflow: "hidden", justifyContent: "center" },
  restFill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: "rgba(59,201,255,0.18)" },
  restInner: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: space.md },
  prevChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: P.hairline, backgroundColor: P.inkRaised },
  repeatBtn: { width: 52, height: 52, borderRadius: radius.md, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: P.accentHair, backgroundColor: "rgba(59,201,255,0.08)" },
  setRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 9, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: P.hairline, backgroundColor: P.inkRaised },
  pickRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: 12, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: P.hairline, backgroundColor: P.inkRaised },
};

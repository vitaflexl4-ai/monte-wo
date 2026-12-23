import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { deviceStrength, strengthMessage, localAssessmentResult, type StrengthState, type PerformanceInput } from "../strength-local";
import { ruleFor, today } from "../model";
import rankCatalog from "../generated/ranks.json";
import { Button, Copy, Field, Heading, Panel, Tag, useColors } from "./ui";

const lifts = [
  { id: "squat", name: "Squat" }, { id: "bench", name: "Bench Press" },
  { id: "deadlift", name: "Deadlift" }, { id: "curl", name: "Strict Curl" },
];
type Unit = "kg" | "lb";
type Category = "male" | "female" | "unclassified";

/** A device-only assessment. Self-reported ratings are not official or verified. */
export function InitialAssessment({ defaultUnit, selection, onChange }: { defaultUnit: Unit; selection?: { id: string; request: number } | null; onChange?: (state: StrengthState) => void }) {
  const R = useColors();
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<StrengthState | null>(null);
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [bodyweight, setBodyweight] = useState("");
  const [age, setAge] = useState("");
  const [profileUnit, setProfileUnit] = useState<Unit>(defaultUnit);
  const [discipline, setDiscipline] = useState("squat");
  const [load, setLoad] = useState("");
  const [unit, setUnit] = useState<Unit>(defaultUnit);
  const [reps, setReps] = useState("1");
  const [date, setDate] = useState(today());
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const rule = ruleFor(discipline);
  useEffect(() => {
    let active = true;
    deviceStrength.load().then((saved) => {
      if (!active) return;
      setState(saved);
      if (saved.profile) {
        setBodyweight(saved.profile.bodyweight); setAge(String(saved.profile.ageYears));
        setProfileUnit(saved.profile.unit); setCategory(saved.profile.sexCategory);
      }
      setReady(true);
    }).catch((error) => { if (active) { setMessage(strengthMessage(error)); setReady(false); } });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (state) onChange?.(state); }, [state, onChange]);
  useEffect(() => {
    if (selection && lifts.some((lift) => lift.id === selection.id)) {
      setDiscipline(selection.id); setEditingId(null); setLoad(""); setChecks({}); setOpened(true);
    }
  }, [selection]);
  const saveProfile = async () => {
    if (!category) { setMessage("Choose a reference category before saving."); return; }
    setBusy(true); setMessage("");
    try {
      const saved = await deviceStrength.saveProfile({ bodyweight: bodyweight.trim(), unit: profileUnit, sexCategory: category, ageYears: Number(age) });
      setState(saved); setMessage("Profile saved on this device. Enter your lift below and save the assessment to see your rating. Nothing was uploaded.");
    } catch (error) { setMessage(strengthMessage(error)); } finally { setBusy(false); }
  };
  const saveLift = async () => {
    if (!rule) return;
    if (!load.trim()) { setMessage("Enter the total weight you lifted before saving."); return; }
    if (!rule.checks.every((check: { id: string }) => checks[check.id] === true)) { setMessage("Confirm every standard below that you met before saving. Do not check a standard you did not meet."); return; }
    setBusy(true); setMessage("");
    try {
      const count = Number(reps);
      const input: PerformanceInput = { discipline, load: load.trim(), unit, reps: count, resultType: count === 1 ? "tested" : "estimated", performedOn: date.trim(), checks };
      const result = editingId ? { state: await deviceStrength.editPerformance(editingId, input), id: editingId } : await deviceStrength.addPerformance(input).then(({ state, record }) => ({ state, id: record.id }));
      const record = result.state.performances.find(item => item.id === result.id);
      const rating = record ? localAssessmentResult(record) : null;
      setState(result.state); setLoad(""); setChecks({}); setEditingId(null);
      if (rating?.status === "ranked") {
        const name = (rankCatalog as { id: string; name: string }[]).find(rank => rank.id === rating.rankId)?.name || rating.rankId;
        setMessage(`${rating.resultType === "estimated" ? "Estimated" : "Self-reported"} rating: ${name}.${rating.verificationRequired ? " A higher rating requires a tested lift and independent review." : ""} Saved on this device and was not uploaded.`);
      } else if (rating?.status === "below-first") setMessage("Assessment saved on this device. This result is below the Debitan threshold, so no rank is assigned yet. It was not uploaded.");
      else setMessage("Assessment saved on this device, but no rating is available for this reference category or bodyweight. It was not uploaded.");
    } catch (error) { setMessage(strengthMessage(error)); } finally { setBusy(false); }
  };
  const startEdit = (record: NonNullable<StrengthState>["performances"][number]) => {
    setEditingId(record.id); setDiscipline(record.data.discipline); setLoad(record.data.load); setUnit(record.data.unit); setReps(String(record.data.reps)); setDate(record.data.performedOn); setChecks({}); setMessage("Edit the assessment above and confirm all required checks again. The original profile snapshot is retained.");
  };
  const remove = async (id: string) => {
    setBusy(true); setMessage("");
    try { setState(await deviceStrength.removePerformance(id)); setConfirmDelete(null); if (editingId === id) setEditingId(null); setMessage("Local assessment deleted."); }
    catch (error) { setMessage(strengthMessage(error)); } finally { setBusy(false); }
  };
  const clearAll = async () => {
    setBusy(true); setMessage("");
    try {
      setState(await deviceStrength.clearAll()); setBodyweight(""); setAge(""); setCategory(null);
      setConfirmClear(false); setConfirmDelete(null); setMessage("Local assessment profile and records deleted. Workout and account data were not changed.");
    } catch (error) { setMessage(strengthMessage(error)); } finally { setBusy(false); }
  };
  const option = (label: string, selected: boolean, onPress: () => void) => <Pressable key={label} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: selected ? R.blue : R.line, backgroundColor: selected ? R.surface3 : R.surface2 }}><Text style={{ color: R.text, fontWeight: selected ? "900" : "600" }}>{label}</Text></Pressable>;
  return <Panel style={{ gap: 10 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}><Heading size={17}>Initial strength assessments</Heading><Tag tone="gold">LOCAL · SELF-REPORTED</Tag></View>
    <Copy>Record each of the four lifts separately. These entries stay on this device and are not submitted or synced. Official ranks require approved standards and a qualifying service.</Copy>
    <Button compact variant="outline" label={opened ? "Close assessments" : "Open assessments"} onPress={() => setOpened(!opened)} />
    {opened ? <>
      <Heading size={16}>1. Your reference profile</Heading>
      <Copy>Reference category is separate from your identity. Personal references support adults 18–100 and bodyweight 50–140 kg (male reference) or 40–120 kg (female reference). Unclassified and other bodyweights can be logged but have no reference.</Copy>
      <Field label={`Bodyweight (${profileUnit})`} value={bodyweight} onChange={setBodyweight} keyboardType="decimal-pad" placeholder="e.g. 70" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["kg", "lb"] as Unit[]).map((item) => option(item, profileUnit === item, () => { setProfileUnit(item); setBodyweight(""); }))}</View>
      <Field label="Age (18–100)" value={age} onChange={setAge} keyboardType="numeric" placeholder="Age" />
      <Text style={{ color: R.text, fontWeight: "800" }}>Reference category</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["female", "male", "unclassified"] as Category[]).map((item) => option(item === "unclassified" ? "Unclassified" : item === "male" ? "Male" : "Female", category === item, () => setCategory(item)))}</View>
      <Button compact label="Save profile locally" disabled={!ready || busy} onPress={() => void saveProfile()} />
      {state?.profile ? <Copy>Saved profile: {state.profile.bodyweight} {state.profile.unit} · age {state.profile.ageYears} · {state.profile.sexCategory}. Saving a new profile does not change previous assessments.</Copy> : null}
      {state?.profile ? <View style={{ gap: 5 }}>
        {confirmClear ? <><Copy>This permanently removes the assessment profile and all assessment records on this device, not your workouts or account.</Copy><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Button compact variant="danger" label="Confirm delete all assessments" disabled={busy} onPress={() => void clearAll()} /><Button compact variant="outline" label="Cancel" onPress={() => setConfirmClear(false)} /></View></> : <Button compact variant="outline" label="Delete assessment profile and records" onPress={() => setConfirmClear(true)} />}
      </View> : null}
      <Heading size={16}>{editingId ? "2. Edit assessment" : "2. Record a lift"}</Heading>{editingId ? <><Copy>Original bodyweight, age and category are retained. Reconfirm the form checks before saving.</Copy><Button compact variant="outline" label="Cancel editing" onPress={() => { setEditingId(null); setLoad(""); setChecks({}); }} /></> : null}
      <Copy>Enter the weight and completed reps, then confirm the standards you met. A single uses the entered weight; 2–10 reps use an approximate Epley estimate. Both ratings are self-reported and not verified. Use safe loads and support.</Copy>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{lifts.map((lift) => option(lift.name, discipline === lift.id, () => { setDiscipline(lift.id); setChecks({}); }))}</View>
      <Field label={`Total weight lifted (${unit})`} value={load} onChange={setLoad} keyboardType="decimal-pad" placeholder="e.g. 40" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["kg", "lb"] as Unit[]).map((item) => option(item, unit === item, () => { setUnit(item); setLoad(""); }))}</View>
      <Field label="Repetitions (1–10)" value={reps} onChange={setReps} keyboardType="numeric" placeholder="1" />
      <Field label="Date performed (YYYY-MM-DD)" value={date} onChange={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />
      {rule ? <><Copy>Required variation: {rule.variation}. Equipment: {rule.equipment.join(", ")}.</Copy><Copy>{rule.safety}</Copy>
        {rule.checks.map((check: { id: string; text: string }) => <Pressable key={check.id} accessibilityRole="checkbox" accessibilityState={{ checked: !!checks[check.id] }} onPress={() => setChecks((previous) => ({ ...previous, [check.id]: !previous[check.id] }))} style={{ flexDirection: "row", gap: 9, paddingVertical: 7 }}><Text style={{ color: checks[check.id] ? R.blue : R.muted, fontSize: 18 }}>{checks[check.id] ? "☑" : "☐"}</Text><Text style={{ flex: 1, color: R.text, fontSize: 13, lineHeight: 19 }}>{check.text}</Text></Pressable>)}
      </> : null}
      {!state?.profile ? <Copy>Save your reference profile above before entering an assessment.</Copy> : null}
      {message ? <Text accessibilityRole="alert" style={{ color: R.text, fontSize: 13 }}>{message}</Text> : null}
      <Button compact label={editingId ? "Save changes and see rating" : "Save and see rating"} disabled={!ready || busy || !state?.profile} onPress={() => void saveLift()} />
      <Heading size={16}>3. Your saved assessments</Heading>
      {state?.performances.length ? state.performances.map((record) => <View key={record.id} style={{ gap: 5, padding: 10, borderWidth: 1, borderColor: R.line, borderRadius: 10 }}>
        <Text style={{ color: R.text, fontWeight: "800" }}>{lifts.find((lift) => lift.id === record.data.discipline)?.name || record.data.discipline} · {record.data.load} {record.data.unit} × {record.data.reps}</Text>
        <Copy>{record.data.resultType === "tested" ? "Self-reported single" : "Multi-rep record · estimate"} · {record.data.performedOn} · Not an official rank</Copy>
        <Button compact variant="outline" label="Edit assessment" onPress={() => startEdit(record)} />{confirmDelete === record.id ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Button compact variant="danger" label="Confirm delete" disabled={busy} onPress={() => void remove(record.id)} /><Button compact variant="outline" label="Cancel" onPress={() => setConfirmDelete(null)} /></View> : <Button compact variant="outline" label="Delete assessment" onPress={() => setConfirmDelete(record.id)} />}
      </View>) : <Copy>No assessments saved yet.</Copy>}
    </> : null}
    {!opened && message ? <Text accessibilityRole="alert" style={{ color: R.text, fontSize: 13 }}>{message}</Text> : null}
  </Panel>;
}

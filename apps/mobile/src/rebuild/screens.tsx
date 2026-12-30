import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AppState, Image, Linking, Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Activity, Apple, ArrowLeftRight, BarChart3, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Dumbbell, Heart, Trophy, UserRound, UsersRound, X, Zap, Droplets, Trash2 } from "lucide-react-native";
import { ActionRow, Button, Copy, EmptyState, Field, Heading, Intro, Panel, R, Screen, Section, Tag, useColors } from "./ui";
import { bestLoggedEstimate, calendarGrid, localDateKey, summarizeExerciseProgress, summarizeMovementSets, summarizeNutrition, summarizeTrainingSnapshot, sumWater, swapCandidates } from "./model.js";
import { normalizeD1RankProfile, type D1RankProfile } from "./rank-profile.js";
import { RankDiagram } from "./RankDiagram";
import { InitialAssessment } from "./InitialAssessment";
import { localAssessmentResult, localReferences, type StrengthState } from "../strength-local";
import { singleRepDisplay } from "./single-rep-display.js";
import { estimateOneRepMax, isNetworkError, MovementPrescription, Routine, SetLog, STARTER_ROUTINES, thisWeekCount, useAppData, webOffline } from "./state";
import { workoutPosters } from "../workout-posters";
import { onboardingStore } from "../session-store";
import { LIMITLESS_SPLIT, formatPrescription, routineForProgramDay } from "./limitless-split.js";
import { requestNutritionEstimate, searchNutritionFoods, type FoodSearchItem } from "./nutrition-services.js";
import { nutritionApiBase } from "./nutrition-api-base";
import { remindersSupported, reminderStatus, enableReminder, disableReminder } from "./reminders";
import type { ReminderState } from "./reminder-core.js";
import { formatWeight, fromKg, toKg } from "./weight-units.js";

// Generated brand + exercise artwork (webp). require() keeps Metro inlining the bytes for both web and native.
import { errorMessage as mobileAuthErrorMessage, onSessionCleared, request as requestMobileApi, restoreSession, signIn as signInToRankProfile, signOut as signOutOfRankProfile } from "../api";
import rankCatalog from "../generated/ranks.json";
import exerciseCatalog from "../generated/exercises.json";
import workoutLibrary from "../generated/workout-library.json";
import * as ImagePicker from "expo-image-picker";
import { computeFolders, computeMuscleGroups } from "./muscle-tiers.js";
import type { BodyView, MuscleRegion } from "../muscle-map";

const movementCatalog = [
  ...(exerciseCatalog as any).exercises.map((item: any) => ({ name: item.name, group: item.group, aliases: item.aliases || [] })),
  ...(workoutLibrary as any).records.map((item: any) => ({ name: item.manifest.name_en, group: item.manifest.category, aliases: [] })),
  { name: "Squat", group: "Legs", aliases: [] },
  { name: "Biceps Curl", group: "Arms", aliases: [] },
  { name: "Deadlift", group: "Legs", aliases: [] },
  { name: "Bench Press", group: "Chest", aliases: [] },
];

// Organized role assets (spec: assets/blueprint + assets/folders), trimmed and exported
// @1x/@2x/@3x. Displayed only as layers bound to live session data — never with baked numbers.
const figureFront = require("../../assets/blueprint/front.webp");
const figureBack = require("../../assets/blueprint/back.webp");
const silhouettePush = require("../../assets/folders/push_chest_silhouette.webp");
const silhouetteLegs = require("../../assets/folders/legs_core_silhouette.webp");
// Supplied athlete portraits are decorative training posters, never exercise demonstrations or user avatars.
const trainingPosters = {
  tracker: require("../../assets/training-posters/focus.webp"),
  programs: require("../../assets/training-posters/flex.webp"),
  history: require("../../assets/training-posters/back.webp"),
};

export const rankArtwork: Record<string, number> = { debitan: require("../../assets/ranks/debitan.webp"), bati: require("../../assets/ranks/bati.webp"), solid: require("../../assets/ranks/solid.webp"), fo: require("../../assets/ranks/fo.webp"), avanse: require("../../assets/ranks/avanse.webp"), met: require("../../assets/ranks/met.webp"), chanpyon: require("../../assets/ranks/chanpyon.webp"), titan: require("../../assets/ranks/titan.webp"), lejand: require("../../assets/ranks/lejand.webp") };
const posterIds: Record<string, string> = { "Seated Cable Row": "seated-cable-row", "Lat Pulldown": "lat-pulldown", "Barbell Shrug": "dumbbell-shrug", "Biceps Curl": "barbell-curl", Squat: "back-squat", Deadlift: "deadlift", "Lying Leg Curl": "standing-leg-curl", "Calf Raise": "calf-raise", "Bench Press": "bench-press", "Overhead Press": "overhead-press", "Incline Dumbbell Press": "incline-dumbbell-press", "Triceps Pushdown": "triceps-pushdown" };
function ExerciseArt({ name, size = 38 }: { name: string; size?: number }) {
  const R = useColors();
  const image = workoutPosters[posterIds[name]];
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: R.surface3, borderWidth: 1, borderColor: R.line, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>{image ? <Image source={image} resizeMode="cover" style={{ width: size, height: size }} /> : <Dumbbell size={size * 0.45} color={R.blue} />}</View>;
}

export function Metric({ icon, label, value, tone = R.blue }: { icon: React.ReactNode; label: string; value: string; tone?: string }) {
  const R = useColors();
  return <Panel pad={13} style={{ flex: 1, minWidth: 120, gap: 5 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>{icon}<Text style={{ color: R.muted, fontSize: 12 }}>{label}</Text></View><Text style={{ color: tone, fontSize: 23, fontWeight: "900" }}>{value}</Text></Panel>;
}
function Segments({ items, value, onChange }: { items: string[]; value: string; onChange: (value: string) => void }) {
  const R = useColors();
  return <View style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: R.line, gap: 3 }}>{items.map((item) => <Pressable key={item} onPress={() => onChange(item)} accessibilityRole="tab" accessibilityState={{ selected: value === item }} style={{ flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", borderBottomWidth: value === item ? 2 : 0, borderBottomColor: R.blue }}><Text style={{ color: value === item ? R.blue : R.muted, fontWeight: value === item ? "800" : "500", fontSize: 13 }}>{item}</Text></Pressable>)}</View>;
}
function SimpleModal({ visible, title, children, onClose }: React.PropsWithChildren<{ visible: boolean; title: string; onClose: () => void }>) {
  const R = useColors();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}><View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", padding: 18 }}><Panel style={{ width: "100%", maxWidth: 520, alignSelf: "center", maxHeight: "90%", padding: 20 }}><View style={{ flexDirection: "row", alignItems: "center" }}><Heading size={19} style={{ flex: 1 }}>{title}</Heading><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}><X color={R.muted} size={22} /></Pressable></View>{children}</Panel></View></Modal>;
}

export function WorkoutScreen() {
  const R = useColors();
  const router = useRouter();
  const { data, active, startWorkout, createPlan, clearPlan, addRoutine, editRoutine, removeRoutine, editSession, removeSession, storageStatus } = useAppData();
  const snapshot = summarizeTrainingSnapshot(data.sessions);
  const [trackerTab, setTrackerTab] = useState("Tracker");
  const [planOpen, setPlanOpen] = useState(false);
  const [routineOpen, setRoutineOpen] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [deleteRoutineId, setDeleteRoutineId] = useState<string | null>(null);
  const [deletePlanPending, setDeletePlanPending] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [sessionName, setSessionName] = useState("");
  const [sessionLogs, setSessionLogs] = useState<{ exercise: string; sets: { reps: string; loadKg: string }[] }[]>([]);
  const [planName, setPlanName] = useState("My training plan");
  const [routineName, setRoutineName] = useState("");
  const [routineExercises, setRoutineExercises] = useState("Squat, Bench Press, Seated Cable Row");
  const [planRoutineId, setPlanRoutineId] = useState(STARTER_ROUTINES[0].id);
  const [message, setMessage] = useState("");
  const { width } = useWindowDimensions();
  const cols = width > 940;
  // An in-progress session is never silently replaced: resume it (cancel first to start another).
  const begin = (routine?: Routine) => { if (!active) startWorkout(routine); router.push("/session"); };
  const openPlan = () => {
    setMessage(""); setPlanName(data.plan?.name || "My training plan");
    setPlanRoutineId(data.plan ? "__current_plan__" : (data.routines[0]?.id || "")); setPlanOpen(true);
  };
  const openNewRoutine = () => { setMessage(""); setEditingRoutineId(null); setRoutineName(""); setRoutineExercises(""); setRoutineOpen(true); };
  const openEditRoutine = (routine: Routine) => { setMessage(""); setEditingRoutineId(routine.id); setRoutineName(routine.name); setRoutineExercises(routine.exercises.join(", ")); setRoutineOpen(true); };
  const deleteRoutine = async () => {
    if (!deleteRoutineId) return;
    try { await removeRoutine(deleteRoutineId); setDeleteRoutineId(null); setMessage("Routine deleted on this device. Saved plans and workouts were not changed."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Routine was not deleted."); }
  };
  const deletePlan = async () => {
    try { await clearPlan(); setDeletePlanPending(false); setMessage("Plan removed on this device. Your routines and workouts were not changed."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Plan was not removed."); }
  };
  const openSession = (session: typeof data.sessions[number]) => {
    setSessionName(session.name); setSessionLogs(session.logs.map(log => ({ exercise: log.exercise, sets: log.sets.map(set => ({ reps: String(set.reps), loadKg: String(set.loadKg) })) }))); setMessage(""); setEditingSessionId(session.id);
  };
  const saveSession = async () => {
    if (!editingSessionId) return;
    try {
      const logs = sessionLogs.map(log => ({ exercise: log.exercise, sets: log.sets.map(set => ({ reps: set.reps.trim() ? Number(set.reps) : NaN, loadKg: set.loadKg.trim() ? Number(set.loadKg) : NaN })) }));
      await editSession(editingSessionId, sessionName, logs); setEditingSessionId(null); setMessage("Workout updated locally. Choose Sync to send eligible changes to your backup.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Workout could not be saved."); }
  };
  const deleteSession = async () => {
    if (!deletingSessionId) return;
    try { await removeSession(deletingSessionId); setDeletingSessionId(null); setMessage("Workout deleted locally. Choose Sync to update your backup."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Workout could not be deleted."); }
  };
  const savePlan = async () => {
    try { await createPlan(planName, planRoutineId); setPlanOpen(false); setTrackerTab("My Plan"); setMessage("Plan saved on this device."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Plan was not saved."); }
  };
  const saveRoutine = async () => {
    const exercises = routineExercises.split(",").map((name) => name.trim()).filter(Boolean);
    try { if (editingRoutineId) await editRoutine(editingRoutineId, routineName, exercises); else await addRoutine(routineName, exercises); setRoutineOpen(false); setRoutineName(""); setRoutineExercises("Squat, Bench Press, Seated Cable Row"); setMessage("Routine saved on this device."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Routine was not saved."); }
  };
  const generate = async () => {
    const routine = data.routines[data.sessions.length % data.routines.length] || STARTER_ROUTINES[0];
    try { await createPlan(`${routine.name} · Suggested`, routine.id); setTrackerTab("My Plan"); setMessage("A suggested session was built from your routine library and saved locally."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Suggestion was not saved."); }
  };
  return <Screen>
    <View style={{ borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: R.line, backgroundColor: R.surface2, flexDirection: "row", alignItems: "center", minHeight: 190 }}>
      <View style={{ flex: 1, minWidth: 0, padding: 16, gap: 7 }}>
        <Tag tone="brand">LOCAL TRAINING</Tag>
        <Heading size={17}>Every session is a step forward.</Heading>
        <Copy>Build a routine. Log your work. Climb higher.</Copy>
      </View>
      <Image source={trackerTab === "History" ? trainingPosters.history : trackerTab === "Programs" ? trainingPosters.programs : trainingPosters.tracker} resizeMode="contain" accessibilityLabel="Training inspiration poster" style={{ width: "43%", maxWidth: 340, height: 200, alignSelf: "flex-end" }} />
    </View>
    <Segments items={["Tracker", "My Plan", "Programs", "History"]} value={trackerTab} onChange={setTrackerTab} />
    {trackerTab === "Tracker" ? <>
      <Section title="Planned Workout" action="＋ Create" onAction={openPlan} />
      {data.plan ? <Panel style={{ borderColor: R.blue, gap: 12 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={{ flex: 1 }}><Tag tone="blue">UP NEXT</Tag><Heading size={19} style={{ marginTop: 8 }}>{data.plan.name}</Heading><Copy>{data.plan.exercises.length} movements · saved locally</Copy></View><CalendarDays color={R.blue} size={34} /></View><View style={{ flexDirection: "row", gap: 9, flexWrap: "wrap" }}><Button compact label="Start plan" onPress={() => begin(data.plan!)} icon={<Dumbbell size={15} color={R.buttonText} />} /><Button compact label="Edit plan" variant="outline" onPress={openPlan} /><Button compact label="Remove plan" variant="outline" onPress={() => setDeletePlanPending(true)} /></View></Panel> : <ActionRow icon={<CalendarDays color={R.blue} size={24} />} title="Create Plan" detail="Choose a starter routine and name your next session" onPress={openPlan} />}
      <Section title="New Workout" />
      <View style={{ gap: 10, flexDirection: cols ? "row" : "column" }}>
        <View style={{ flex: 1 }}><ActionRow icon={<Dumbbell color={R.blue} size={24} />} title="Start Empty Workout" detail="Build your session as you go" onPress={() => begin()} /></View>
        <View style={{ flex: 1 }}><ActionRow icon={<Zap color={R.green} size={24} />} title="Generate Workout" detail="Create a suggestion from your saved routines" onPress={() => void generate()} accent={R.green} /></View>
      </View>
      <Section title="Nutrition" />
      <ActionRow icon={<Apple color={R.green} size={24} />} title="Food & water log" detail="Search foods, review serving basis, and log meals on this device" onPress={() => router.push("/(tabs)/nutrition")} accent={R.green} />
      <Section title="Routines" action="＋ Add" onAction={openNewRoutine} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><ChevronDown size={16} color={R.muted} /><Text style={{ color: R.text, fontWeight: "800", fontSize: 14 }}>Starter & My Routines</Text><Text style={{ color: R.dim, fontWeight: "700" }}>{data.routines.length}</Text></View>
      <View style={{ gap: 10, flexDirection: cols ? "row" : "column", flexWrap: "wrap" }}>{data.routines.map((routine) => <RoutineCard key={routine.id} routine={routine} onStart={() => begin(routine)} onEdit={() => openEditRoutine(routine)} onDelete={() => setDeleteRoutineId(routine.id)} wide={cols} />)}</View>
    </> : trackerTab === "My Plan" ? <>
      <Intro eyebrow="Workout plan" title={data.plan?.name || "No plan yet"} detail={data.plan ? "A local plan you can start when you're ready." : "Build a simple repeatable plan from your routine templates."} />
      {data.plan ? <Panel><Heading size={18}>{data.plan.name}</Heading><Copy>{data.plan.exercises.join(" · ")}</Copy><Button label="Start planned workout" onPress={() => begin(data.plan!)} icon={<Dumbbell size={18} color={R.buttonText} />} /><Button label="Edit plan" variant="outline" onPress={openPlan} /><Button label="Remove plan" variant="ghost" onPress={() => setDeletePlanPending(true)} /></Panel> : <EmptyState title="Plan your next session" body="Choose a routine template, make it yours, and keep the plan saved on this device." action="Create a plan" onAction={openPlan} />}
    </> : trackerTab === "History" ? <>
      <Intro eyebrow="Training history" title="Your training memory" detail="Every session saved on this device — by day, by movement, and by week." />
      <TrainingCalendar sessions={data.sessions} />
      <WeeklyMovementMap sessions={data.sessions} />
      <Section title="Recent workouts" />
      <Copy>Edits and deletions stay on this device until you choose Sync. Conflicting or older changes without a sync baseline are preserved for review.</Copy>
      {data.sessions.length ? [...data.sessions].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)).map((session) => <Panel key={session.id} style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: R.blueDark, alignItems: "center", justifyContent: "center" }}><Dumbbell size={19} color={R.blue} /></View>
        <View style={{ flex: 1, gap: 2 }}><Heading size={15}>{session.name || "Workout"}</Heading><Copy>{formatTrainingDate(session.completedAt)} · {session.logs.length} movements · {session.logs.reduce((total, log) => total + log.sets.length, 0)} sets</Copy></View></View>
        <View style={{ flexDirection: "row", gap: 8 }}><Button compact label="Edit" variant="outline" onPress={() => openSession(session)} /><Button compact label="Delete" variant="outline" onPress={() => { setMessage(""); setDeletingSessionId(session.id); }} /></View>
      </Panel>) : <EmptyState title="Your training history starts here" body="Finish a workout and your real sessions, sets and movement balance appear here." action="Start a workout" onAction={() => begin()} />}
    </> : <LimitlessProgramScreen onStart={begin} />}
    <Copy style={{ fontSize: 11, textAlign: "center" }}>{storageStatus}{message ? ` · ${message}` : ""}</Copy>
    <SimpleModal visible={!!deletingSessionId} title="Delete workout?" onClose={() => setDeletingSessionId(null)}><Copy>This deletes the workout on this device. Choose Sync to propagate eligible deletions; conflicting cloud copies are kept.</Copy>{message ? <Copy>{message}</Copy> : null}<Button label="Delete local workout" variant="danger" onPress={() => void deleteSession()} /><Button label="Cancel" variant="outline" onPress={() => setDeletingSessionId(null)} /></SimpleModal>
    <SimpleModal visible={!!editingSessionId} title="Edit workout" onClose={() => setEditingSessionId(null)}><ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 500 }}><View style={{ gap: 10 }}><Copy>Loads are in kg. Choose Sync to propagate eligible changes; conflicting copies are kept.</Copy><Field label="Workout name" value={sessionName} onChange={setSessionName} maxLength={80} />{sessionLogs.map((log, index) => <Panel key={index} pad={10}><Field label={`Movement ${index + 1}`} value={log.exercise} onChange={value => setSessionLogs(current => current.map((item, i) => i === index ? { ...item, exercise: value } : item))} maxLength={80} />{log.sets.map((set, setIndex) => <View key={setIndex} style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}><View style={{ flex: 1 }}><Field label={`Set ${setIndex + 1} reps`} value={set.reps} keyboardType="numeric" onChange={value => setSessionLogs(current => current.map((item, i) => i !== index ? item : { ...item, sets: item.sets.map((v, j) => j === setIndex ? { ...v, reps: value } : v) }))} /></View><View style={{ flex: 1 }}><Field label="Load (kg)" value={set.loadKg} keyboardType="decimal-pad" onChange={value => setSessionLogs(current => current.map((item, i) => i !== index ? item : { ...item, sets: item.sets.map((v, j) => j === setIndex ? { ...v, loadKg: value } : v) }))} /></View><Button compact variant="outline" label="Remove" onPress={() => setSessionLogs(current => current.map((item, i) => i !== index ? item : { ...item, sets: item.sets.filter((_, j) => j !== setIndex) }))} /></View>)}<View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}><Button compact variant="outline" label="Add set" onPress={() => setSessionLogs(current => current.map((item, i) => i !== index ? item : { ...item, sets: [...item.sets, { reps: "", loadKg: "" }] }))} /><Button compact variant="outline" label="Remove movement" onPress={() => setSessionLogs(current => current.filter((_, i) => i !== index))} /></View></Panel>)}<Button compact variant="outline" label="Add movement" onPress={() => setSessionLogs(current => [...current, { exercise: "", sets: [{ reps: "", loadKg: "" }] }])} />{message ? <Copy>{message}</Copy> : null}<Button label="Save changes" onPress={() => void saveSession()} /><Button label="Cancel" variant="outline" onPress={() => setEditingSessionId(null)} /></View></ScrollView></SimpleModal>
    <SimpleModal visible={!!deleteRoutineId} title="Delete this routine?" onClose={() => setDeleteRoutineId(null)}><Copy>This only removes the custom routine on this device. Saved plans, active sessions, and workout history stay unchanged.</Copy>{message ? <Copy>{message}</Copy> : null}<Button label="Delete routine" variant="danger" onPress={() => void deleteRoutine()} /><Button label="Cancel" variant="outline" onPress={() => setDeleteRoutineId(null)} /></SimpleModal>
    <SimpleModal visible={deletePlanPending} title="Remove your plan?" onClose={() => setDeletePlanPending(false)}><Copy>This removes the saved plan on this device, not your routines or workout history.</Copy>{message ? <Copy>{message}</Copy> : null}<Button label="Remove plan" variant="danger" onPress={() => void deletePlan()} /><Button label="Cancel" variant="outline" onPress={() => setDeletePlanPending(false)} /></SimpleModal>
    <SimpleModal visible={planOpen} title={data.plan ? "Edit workout plan" : "Create a workout plan"} onClose={() => setPlanOpen(false)}><Field label="Plan name" value={planName} onChange={setPlanName} placeholder="For example, Upper body" /><Text style={{ color: R.muted, fontSize: 12, fontWeight: "700" }}>Choose a routine to start from</Text><ScrollView style={{ maxHeight: 230 }} keyboardShouldPersistTaps="handled">{data.plan ? <Pressable accessibilityRole="radio" accessibilityState={{ checked: planRoutineId === "__current_plan__" }} onPress={() => setPlanRoutineId("__current_plan__")} style={{ borderWidth: 1, borderColor: planRoutineId === "__current_plan__" ? R.blue : R.line, backgroundColor: R.surface3, borderRadius: 12, padding: 11 }}><Text style={{ color: R.text, fontWeight: "700" }}>Keep current movements</Text><Text style={{ color: R.muted, fontSize: 11 }}>{data.plan.exercises.join(" · ")}</Text></Pressable> : null}{data.routines.map((routine) => <Pressable key={routine.id} accessibilityRole="radio" accessibilityState={{ checked: planRoutineId === routine.id }} onPress={() => setPlanRoutineId(routine.id)} style={{ borderWidth: 1, borderColor: planRoutineId === routine.id ? R.blue : R.line, backgroundColor: R.surface3, borderRadius: 12, padding: 11 }}><Text style={{ color: R.text, fontWeight: "700" }}>{routine.name}</Text><Text style={{ color: R.muted, fontSize: 11 }}>{routine.exercises.slice(0, 3).join(" · ")}</Text></Pressable>)}</ScrollView>{message ? <Copy>{message}</Copy> : null}<Button label="Save plan" onPress={() => void savePlan()} /></SimpleModal>
    <SimpleModal visible={routineOpen} title={editingRoutineId ? "Edit routine" : "Add a routine"} onClose={() => setRoutineOpen(false)}><Copy>Choose your movement names. Separate entries with commas; you can log sets when you start the workout.</Copy><Field label="Routine name" value={routineName} onChange={setRoutineName} placeholder="For example, Full body" /><Field label="Movements · comma-separated" value={routineExercises} onChange={setRoutineExercises} placeholder="Squat, Push-up, Row" /><Copy>{routineExercises.split(",").map((item) => item.trim()).filter(Boolean).length} movements · up to 20 unique names</Copy>{message ? <Copy>{message}</Copy> : null}<Button label="Save routine" onPress={() => void saveRoutine()} disabled={!routineName.trim()} /></SimpleModal>
  </Screen>;
}
function RoutineCard({ routine, onStart, onEdit, onDelete, wide }: { routine: Routine; onStart: () => void; onEdit: () => void; onDelete: () => void; wide: boolean }) {
  const R = useColors();
  return <Panel style={{ flex: wide ? 1 : undefined, minWidth: wide ? 260 : undefined, gap: 10 }}><View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}><View style={{ flex: 1 }}><Heading size={17}>{routine.name}</Heading><Copy>{routine.source === "custom" ? "Your local routine" : "Starter template"} · {routine.exercises.length} movements</Copy></View><Tag tone={routine.source === "custom" ? "brand" : "muted"}>{routine.source === "custom" ? "CUSTOM" : "STARTER"}</Tag></View>{routine.exercises.slice(0, 3).map((name) => <View key={name} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ExerciseArt name={name} size={34} /><Text style={{ color: R.text, fontSize: 13, flex: 1 }}>{name}</Text><Text style={{ color: R.dim, fontSize: 11 }}>3 sets</Text></View>)}{routine.exercises.length > 3 ? <Copy>and {routine.exercises.length - 3} more…</Copy> : null}<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Button compact label="Start" onPress={onStart} icon={<Dumbbell size={14} color={R.buttonText} />} />{routine.source === "custom" ? <><Button compact label="Edit" variant="outline" onPress={onEdit} /><Button compact label="Delete" variant="outline" onPress={onDelete} /></> : null}</View>
  </Panel>;
}

function LimitlessProgramScreen({ onStart }: { onStart: (routine?: Routine) => void }) {
  const R = useColors();
  const { data } = useAppData();
  const folders = computeFolders(data.sessions);
  const [selectedDay, setSelectedDay] = useState(1);
  const day = LIMITLESS_SPLIT.days.find((item) => item.number === selectedDay);
  const isRestDay = selectedDay === LIMITLESS_SPLIT.restDay.number;
  const routine = day ? routineForProgramDay(day.number) : null;
  return <>
    <Intro eyebrow="Free for now" title={LIMITLESS_SPLIT.title} detail={LIMITLESS_SPLIT.subtitle} />
    <Panel style={{ borderColor: R.gold, gap: 8 }}><Tag tone="green">FREE FOR NOW · NO PAYWALL</Tag><Heading size={17}>{LIMITLESS_SPLIT.tagline}</Heading><Copy>{LIMITLESS_SPLIT.credit}</Copy><Copy>Six training days followed by a planned rest day. Adjust exercises and loads to your experience; the rep targets are guides from the supplied program.</Copy></Panel>
    <Section title="Workout folders" action="Tap to open its day" />
    <View style={{ flexDirection: "row", gap: 10 }}>
      {folders.map((folder) => (
        <Pressable key={folder.id} accessibilityRole="button" accessibilityLabel={`${folder.title}, ${folder.sessionsCompleted} of ${folder.sessionsTarget} sessions, ${folder.rankTitle} local tier. Opens the ${folder.dayTitle} day.`} onPress={() => setSelectedDay(LIMITLESS_SPLIT.days.find((item) => item.title === folder.dayTitle)?.number || 1)} style={{ flex: 1, minWidth: 150, gap: 7, padding: 11, borderRadius: 14, borderWidth: 1, borderColor: R.line, backgroundColor: R.surface2 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: R.text, fontSize: 14, fontWeight: "900" }}>{folder.title}</Text>
            <Text style={{ color: R.muted, fontSize: 9, fontWeight: "900" }}>{folder.code}</Text>
          </View>
          <Image source={folder.id === "folder_push_chest" ? silhouettePush : silhouetteLegs} resizeMode="cover" accessibilityLabel={`${folder.title} exercise artwork`} style={{ width: "100%", height: 96, borderRadius: 9, borderWidth: 1, borderColor: R.line }} />
          <Text style={{ color: R.muted, fontSize: 11 }}>{folder.featuredExercise} · {folder.recommendedReps} reps · {folder.targetMuscles.join(", ")}</Text>
          <View style={{ height: 5, borderRadius: 4, backgroundColor: R.surface3, overflow: "hidden" }}><View style={{ height: 5, width: `${folder.progressPercent}%`, backgroundColor: folder.accentHex, borderRadius: 4 }} /></View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: folder.accentHex, fontSize: 11, fontWeight: "900" }}>{folder.rankTitle}</Text>
            <Text style={{ color: R.muted, fontSize: 10 }}>{folder.sessionsCompleted}/{folder.sessionsTarget} · {folder.progressPercent}%</Text>
          </View>
        </Pressable>
      ))}
    </View>
    <Section title="Choose a day" />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
      {[...LIMITLESS_SPLIT.days, LIMITLESS_SPLIT.restDay].map((item) => {
        const selected = selectedDay === item.number;
        const rest = item.number === LIMITLESS_SPLIT.restDay.number;
        return <Pressable key={item.number} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedDay(item.number)} style={{ minWidth: 68, flexGrow: 1, borderRadius: 12, padding: 10, alignItems: "center", borderWidth: 1, borderColor: selected ? R.blue : R.line, backgroundColor: selected ? R.blueDark : R.surface2 }}><Text style={{ color: selected ? R.blue : R.muted, fontSize: 11, fontWeight: "900" }}>{rest ? "REST" : `DAY ${item.number}`}</Text><Text numberOfLines={1} style={{ color: R.text, fontSize: 12, fontWeight: "700" }}>{item.title}</Text></Pressable>;
      })}
    </View>
    {isRestDay ? <Panel style={{ gap: 8 }}><Tag tone="gold">DAY 7 · REST</Tag><Heading size={18}>Rest and recover</Heading><Copy>The supplied split designates Day 7 as the rest day before starting the next cycle.</Copy></Panel> : day ? <>
      <Panel style={{ gap: 5 }}><Tag tone="blue">DAY {day.number} · {day.title.toUpperCase()}</Tag><Heading size={18}>{day.focus}</Heading><Copy>{day.exercises.length} movements · {day.exercises.reduce((sum, exercise) => sum + exercise.targets.length, 0)} prescribed sets</Copy></Panel>
      {day.exercises.map((exercise) => <Panel key={exercise.name} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><ExerciseArt name={exercise.name} size={38} /><View style={{ flex: 1, gap: 3 }}><Heading size={15}>{exercise.name}</Heading><Copy>{formatPrescription(exercise.targets)} reps</Copy>{exercise.note ? <Text style={{ color: R.dim, fontSize: 11 }}>{exercise.note}</Text> : null}</View></Panel>)}
      <Button label={`Start Day ${day.number} workout`} onPress={() => { if (routine) onStart(routine); }} icon={<Dumbbell size={17} color={R.buttonText} />} />
    </> : null}
    <Copy style={{ fontSize: 11, textAlign: "center" }}>This is a creator-provided plan. MONTE WO does not claim to have medically reviewed or independently validated the program.</Copy>
  </>;
}

function TrainingCalendar({ sessions }: { sessions: import("./state").Session[] }) {
  const R = useColors();
  const today = localDateKey() || "";
  const [monthShift, setMonthShift] = useState(0);
  const [selectedDay, setSelectedDay] = useState(today);
  const month = new Date(new Date().getFullYear(), new Date().getMonth() + monthShift, 1);
  const monthDays = calendarGrid(month.getFullYear(), month.getMonth());
  const workoutDays = new Map<string, number>();
  for (const session of sessions) {
    const key = localDateKey(session.completedAt);
    if (key) workoutDays.set(key, (workoutDays.get(key) || 0) + 1);
  }
  const daySessions = sessions.filter((session) => localDateKey(session.completedAt) === selectedDay);
  const moveMonth = (direction: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonthShift((value) => value + direction);
    setSelectedDay(localDateKey(next) || today);
  };
  const selectedDate = selectedDay ? new Date(`${selectedDay}T12:00:00`) : new Date();
  return <Panel style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1 }}><Tag tone="blue">TRAINING MEMORIES</Tag><Heading size={18} style={{ marginTop: 5 }}>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Heading></View><Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => moveMonth(-1)} hitSlop={10}><ChevronLeft color={R.muted} size={22} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => moveMonth(1)} hitSlop={10}><ChevronRight color={R.muted} size={22} /></Pressable></View>
    <View style={{ flexDirection: "row" }}>{["M", "T", "W", "T", "F", "S", "S"].map((day, i) => <Text key={`${day}-${i}`} style={{ width: "14.285%", color: R.dim, textAlign: "center", fontSize: 11, fontWeight: "800", paddingVertical: 5 }}>{day}</Text>)}</View>
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{monthDays.map((key, index) => {
      if (!key) return <View key={`empty-${index}`} style={{ width: "14.285%", height: 39 }} />;
      const day = Number(key.slice(-2));
      const count = workoutDays.get(key) || 0;
      const selected = key === selectedDay;
      const isToday = key === today;
      return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${new Date(`${key}T12:00:00`).toLocaleDateString()}${count ? `, ${count} workouts` : ", no workouts"}`} accessibilityState={{ selected }} onPress={() => setSelectedDay(key)} style={{ width: "14.285%", height: 39, alignItems: "center", justifyContent: "center" }}><View style={{ width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: selected ? R.blueDark : R.surface3, borderWidth: isToday ? 1 : 0, borderColor: R.blue }}><Text style={{ color: selected ? R.blue : R.text, fontSize: 12, fontWeight: selected || isToday ? "900" : "500" }}>{day}</Text></View>{count > 0 ? <View style={{ position: "absolute", bottom: 1, width: 4, height: 4, borderRadius: 2, backgroundColor: R.green }} /> : null}</Pressable>;
    })}</View>
    <View style={{ height: 1, backgroundColor: R.line }} />
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><CalendarDays size={17} color={R.blue} /><Text style={{ color: R.text, fontWeight: "800", flex: 1 }}>{selectedDate.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</Text><Tag tone={daySessions.length ? "green" : "muted"}>{daySessions.length} SESSION{daySessions.length === 1 ? "" : "S"}</Tag></View>
    {daySessions.length ? daySessions.slice(0, 3).map((session) => <View key={session.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Dumbbell size={15} color={R.blue} /><Text style={{ color: R.muted, flex: 1, fontSize: 13 }}>{session.name}</Text><Text style={{ color: R.dim, fontSize: 11 }}>{session.logs.reduce((n, log) => n + log.sets.length, 0)} sets</Text></View>) : <Copy style={{ fontSize: 12 }}>No saved session on this day. Markers appear only for workouts you log.</Copy>}
  </Panel>;
}

function WeeklyMovementMap({ sessions }: { sessions: import("./state").Session[] }) {
  const R = useColors();
  const [view, setView] = useState<BodyView>("f");
  const summary = summarizeMovementSets(sessions, movementCatalog);
  const groups = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Cardio"];
  const maximum = Math.max(1, ...groups.map((group) => summary.counts[group] || 0));
  return <Panel style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><View style={{ flex: 1 }}><Tag tone="blue">LAST 7 DAYS</Tag><Heading size={18} style={{ marginTop: 5 }}>Movement balance</Heading></View><Text style={{ color: R.blue, fontWeight: "900" }}>{summary.totalSets} sets</Text></View>
    <Segments items={["Front", "Back"]} value={view === "f" ? "Front" : "Back"} onChange={(next) => setView(next === "Front" ? "f" : "b")} />
    <View style={{ height: 250, maxWidth: 390, width: "100%", alignSelf: "center" }}><Image source={view === "f" ? figureFront : figureBack} resizeMode="contain" accessibilityLabel={`${view === "f" ? "Front" : "Back"} anatomical figure`} style={{ width: "100%", height: 250 }} /></View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>{groups.map((group) => {
      const count = summary.counts[group] || 0;
      const width = Math.round((count / maximum) * 100);
      return <View key={group} style={{ width: "47%", flexGrow: 1, gap: 4 }}><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: R.muted, fontSize: 11 }}>{group}</Text><Text style={{ color: R.text, fontSize: 11, fontWeight: "800" }}>{count}</Text></View><View style={{ height: 5, borderRadius: 4, backgroundColor: R.surface3, overflow: "hidden" }}><View style={{ height: 5, width: `${width}%`, backgroundColor: count ? R.blue : R.line, borderRadius: 4 }} /></View></View>;
    })}</View>
    <Copy style={{ fontSize: 11 }}>{summary.sessionCount} saved workout{summary.sessionCount === 1 ? "" : "s"} · counts are logged sets by primary exercise category, not muscle activation or rank.{summary.unmappedSets ? ` ${summary.unmappedSets} set${summary.unmappedSets === 1 ? "" : "s"} from custom/unmatched movements are kept separate.` : ""}</Copy>
  </Panel>;
}

export function formatTrainingDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Date unavailable";
}
export function timeOfDayGreeting(hour = new Date().getHours()) {
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

const RANK_SECTIONS = ["Your Rank", "Bodygraph", "Leagues", "Gallery", "Calculator", "Analysis"];
export const DISCIPLINES = [
  { id: "squat", name: "Squat", exercises: ["Squat", "Back Squat", "Front Squat"] },
  { id: "bench", name: "Bench Press", exercises: ["Bench Press", "Barbell Bench Press"] },
  { id: "deadlift", name: "Deadlift", exercises: ["Deadlift", "Conventional Deadlift"] },
  { id: "curl", name: "Biceps Curl", exercises: ["Biceps Curl", "Barbell Curl", "Dumbbell Curl"] },
];
function rankName(id: string | null) {
  return id ? (rankCatalog as any[]).find((rank) => rank.id === id)?.name || null : null;
}
export function RanksScreen() {
  const R = useColors();
  const router = useRouter();
  const { data } = useAppData();
  // Deep links (Home blueprint card, Explore rows) can open a specific segment: ?view=Bodygraph|Calculator|Analysis.
  const params = useLocalSearchParams<{ view?: string }>();
  const initialView = ["Bodygraph", "Calculator", "Analysis"].includes(String(params.view)) ? String(params.view) : "Your Rank";
  const [view, setView] = useState(initialView);
  const [bodyView, setBodyView] = useState<BodyView>("f");
  const [bothViews, setBothViews] = useState(false);
  const muscleGroups = computeMuscleGroups(data.sessions, movementCatalog);
  const [load, setLoad] = useState("");
  const [reps, setReps] = useState("5");
  const [rankProfile, setRankProfile] = useState<D1RankProfile | null>(null);
  const [localStrength, setLocalStrength] = useState<StrengthState | null>(null);
  const references = localReferences(localStrength);
  const [rankSessionPresent, setRankSessionPresent] = useState(false);
  const [rankBusy, setRankBusy] = useState(false);
  const [rankMessage, setRankMessage] = useState("");
  const rankScroll = useRef<ScrollView>(null);
  const assessmentY = useRef(0);
  const [assessmentSelection, setAssessmentSelection] = useState<{ id: string; request: number } | null>(null);
  const estimate = estimateOneRepMax(toKg(Number(load), data.workoutWeightUnit), Number(reps));
  useEffect(() => { setLoad(""); }, [data.workoutWeightUnit]);
  const personalRecords = new Map(DISCIPLINES.map((discipline) => [discipline.name, bestLoggedEstimate(data.sessions, discipline.exercises)]));
  const exerciseProgress = summarizeExerciseProgress(data.sessions);
  const disciplinesWithTrainingData = [...personalRecords.values()].filter(Boolean).length;
  const fetchD1RankProfile = useCallback(async () => {
    const session = await restoreSession();
    if (!session) throw new Error("Sign in to your enrolled MONTE rank account first.");
    return normalizeD1RankProfile(await requestMobileApi("/strength/me"), DISCIPLINES.map((discipline) => discipline.id), (rankCatalog as any[]).map((rank) => rank.id));
  }, []);
  const refreshRankProfile = useCallback(async () => {
    setRankBusy(true);
    setRankMessage("");
    try {
      const current = await fetchD1RankProfile();
      setRankSessionPresent(true);
      setRankProfile(current);
      setRankMessage("Rank profile refreshed from the D1 Strength Index.");
    } catch (error) {
      setRankSessionPresent(!!await restoreSession().catch(() => null));
      setRankProfile(null);
      setRankMessage(mobileAuthErrorMessage(error));
    } finally { setRankBusy(false); }
  }, [fetchD1RankProfile]);
  const connectRankProfile = useCallback(async () => {
    setRankBusy(true);
    setRankMessage("");
    try {
      await signInToRankProfile();
      const current = await fetchD1RankProfile();
      setRankSessionPresent(true);
      setRankProfile(current);
      setRankMessage("Your read-only rank profile is connected to D1.");
    } catch (error) {
      setRankSessionPresent(!!await restoreSession().catch(() => null));
      setRankProfile(null);
      setRankMessage(mobileAuthErrorMessage(error));
    } finally { setRankBusy(false); }
  }, [fetchD1RankProfile]);
  const disconnectRankProfile = useCallback(async () => {
    setRankBusy(true);
    setRankMessage("");
    try { await signOutOfRankProfile(); setRankMessage("Signed out of the rank service. Device workouts and backup settings are unchanged."); }
    catch (error) { setRankMessage(mobileAuthErrorMessage(error)); }
    finally { setRankSessionPresent(false); setRankProfile(null); setRankBusy(false); }
  }, []);
  useEffect(() => {
    let active = true;
    const removeSessionListener = onSessionCleared(() => { if (active) { setRankSessionPresent(false); setRankProfile(null); } });
    void restoreSession().then((session) => { if (!active) return; setRankSessionPresent(!!session); if (session) void refreshRankProfile(); }).catch((error) => { if (active) setRankMessage(mobileAuthErrorMessage(error)); });
    return () => { active = false; removeSessionListener(); };
  }, [refreshRankProfile]);
  return <Screen scrollRef={rankScroll}>
    <Segments items={RANK_SECTIONS} value={view} onChange={setView} />
    {view === "Your Rank" ? <>
      <Intro eyebrow={`${data.displayName} · MONTE Climb Scale`} title="Your Discipline Ranks" detail="Ranks are separate by discipline. No overall rank, streak score, or transferable result." />
      <Panel style={{ borderColor: rankProfile ? R.green : rankSessionPresent ? R.gold : R.line, gap: 9 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><Heading size={17}>D1 rank profile</Heading><Tag tone={rankProfile ? "green" : rankSessionPresent ? "gold" : "muted"}>{rankProfile ? "CONNECTED" : rankSessionPresent ? "SIGNED IN · PROFILE UNAVAILABLE" : "NOT CONNECTED"}</Tag></View>
        <Copy>Sign in with your existing MONTE pilot account to load your actual Provisional and MONTE Verified results from D1. Provisional is self-reported; Verified requires an independent evidence review. Profile lookup is read-only; it does not submit performances or sync workouts.</Copy>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {rankSessionPresent ? <><Button compact label={rankBusy ? "Refreshing…" : "Refresh D1 ranks"} onPress={() => void refreshRankProfile()} disabled={rankBusy} /><Button compact label="Sign out of rank profile" variant="outline" onPress={() => void disconnectRankProfile()} disabled={rankBusy} /></> : <Button compact label={rankBusy ? "Connecting…" : "Sign in to your rank profile"} onPress={() => void connectRankProfile()} disabled={rankBusy} icon={<UserRound size={15} color={R.buttonText} />} />}
        </View>
        {rankProfile ? <Copy>{rankProfile.verifiedCount} MONTE Verified result{rankProfile.verifiedCount === 1 ? "" : "s"} · {rankProfile.provisionalCount} Provisional result{rankProfile.provisionalCount === 1 ? "" : "s"} · {rankProfile.approvedCount} of {DISCIPLINES.length} standards published in D1.</Copy> : rankSessionPresent ? <Copy>Your D1 session is active, but the current profile request did not load results. Retry, or sign out; local records remain available below.</Copy> : <Copy>Cloudflare Access sign-in is for enrolled pilot accounts only; signup remains disabled. Without a D1 session, this page will show only your device-local training estimates.</Copy>}
        {rankMessage ? <Copy>{rankMessage}</Copy> : null}
      </Panel>
      <Panel style={{ borderColor: rankProfile?.approvedCount === DISCIPLINES.length ? R.green : R.gold }}>
        {rankProfile?.approvedCount === DISCIPLINES.length ? <><Tag tone="green">APPROVED D1 METHODOLOGY</Tag><Copy>Current results below come from your authenticated D1 profile. Verified and Provisional labels are kept distinct.</Copy></> : rankProfile?.approvedCount ? <><Tag tone="gold">PARTIAL METHODOLOGY</Tag><Copy>Only independently published disciplines can display ranks. Remaining draft standards cannot award a rank.</Copy></> : <><Tag tone="gold">SELF-REPORTED · NOT VERIFIED</Tag><Copy>Your assessment produces a self-reported rating from the owner-approved, unvalidated tables. For 2–10 reps it uses an approximate Epley one-rep-max estimate. The highest saved result for each lift uses the profile recorded with that result. These ranks stay on this device and are not official or verified. Titan and Lejand require independent verification. Supported bodyweight: male reference 50–140 kg, female reference 40–120 kg; adults 18–100.</Copy></>}
      </Panel>
      <RankDiagram profile={rankProfile} ranks={rankCatalog as { id: string; name: string }[]} references={references} onChoose={(id) => { setAssessmentSelection((previous) => ({ id, request: (previous?.request || 0) + 1 })); rankScroll.current?.scrollTo({ y: Math.max(0, assessmentY.current - 15), animated: true }); }} />
      <View onLayout={(event) => { assessmentY.current = event.nativeEvent.layout.y; }}><InitialAssessment defaultUnit={data.workoutWeightUnit} selection={assessmentSelection} onChange={setLocalStrength} /></View>
      <Panel style={{ gap: 12 }}>
        <Heading size={17}>Single-repetition results</Heading>
        <Copy>Separate records: your best logged training single and latest saved single-rep assessment for each discipline. They may be different attempts. Training exercise names are only used to find training sets, never to qualify a lift.</Copy>
        {DISCIPLINES.map((discipline) => {
          const { training, assessment } = singleRepDisplay(data.sessions, localStrength?.performances || [], discipline.id, discipline.exercises);
          const rating = assessment ? localAssessmentResult(assessment) : null;
          const result = rating?.status === "ranked" ? `Self-reported rating: ${rankName(rating.rankId) || rating.rankId}${rating.verificationRequired ? " · higher rating requires review" : ""}` : rating?.status === "below-first" ? "Below Debitan · no rating" : "Rating unavailable";
          return <View key={discipline.id} style={{ gap: 5, paddingVertical: 6 }}>
            <Heading size={16}>{discipline.name}</Heading>
            <Text style={{ color: R.text, fontWeight: "800" }}>Training Estimate</Text>
            <Copy>{training ? `${formatWeight(training.estimateKg, data.workoutWeightUnit)} estimated 1RM · ${training.exercise}, ${formatWeight(training.loadKg, data.workoutWeightUnit)} × 1 · ${formatTrainingDate(training.completedAt)}. Training only; not a qualifying performance.` : "No single-rep training set recorded."}</Copy>
            <Text style={{ color: R.text, fontWeight: "800" }}>Assessment Result</Text>
            <Copy>{!localStrength ? "Assessments are loading or unavailable. Open assessments for details." : assessment ? `${assessment.data.load} ${assessment.data.unit} × 1 · ${assessment.data.performedOn} · ${result}. Self-reported, not verified.` : "No single-rep assessment saved."}</Copy>
          </View>;
        })}
      </Panel>
      <Panel style={{ gap: 10 }}>
        <Heading size={17}>Your starting point</Heading>
        <Copy>Your best logged training estimates for each discipline stay on this device. They are not an initial rank or a qualifying submission; official starting ranks require published standards and an eligible assessment.</Copy>
        {DISCIPLINES.map((discipline) => {
          const best = personalRecords.get(discipline.name);
          return <View key={discipline.id} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 5 }}>
            <Text style={{ color: R.text, fontWeight: "800" }}>{discipline.name}</Text>
            <Text style={{ color: R.muted }}>{best ? `Estimated ${formatWeight(best.estimateKg, data.workoutWeightUnit)} · ${formatWeight(best.loadKg, data.workoutWeightUnit)} × ${best.reps}` : "No matching training set yet"}</Text>
          </View>;
        })}
        <Button compact label="Log a training set" onPress={() => router.push("/(tabs)/workout")} />
      </Panel>
      <Panel><Heading size={17}>MONTE Climb Scale</Heading><Copy>Reference ladder · rank identities, not personal results</Copy><View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>{(rankCatalog as any[]).map((rank) => <View key={rank.id} style={{ width: "30%", alignItems: "center", gap: 4, paddingVertical: 5 }}><Image source={rankArtwork[rank.id]} resizeMode="contain" style={{ width: 54, height: 54 }} /><Text style={{ color: R.text, fontSize: 12, fontWeight: "800", textAlign: "center" }}>{rank.name}</Text><Text style={{ color: R.dim, fontSize: 9 }}>RANK {String(rank.ordinal).padStart(2, "0")}</Text></View>)}</View></Panel>
      {DISCIPLINES.map((discipline) => {
        const best = personalRecords.get(discipline.name);
        const d1 = rankProfile?.cards[discipline.id];
        const verifiedName = rankName(d1?.verifiedRankId || null);
        const provisionalName = rankName(d1?.provisionalRankId || null);
        const badge = verifiedName ? `MONTE VERIFIED · ${verifiedName}` : provisionalName ? `PROVISIONAL · ${provisionalName}` : d1 && !d1.approved ? "DRAFT · NO AWARD" : d1?.pending || d1?.latestStatus === "verification-required" ? "REVIEW PENDING" : rankProfile ? "NO RANK YET" : "NOT RANKED";
        const tone = verifiedName ? "green" : provisionalName ? "blue" : d1?.pending ? "gold" : "muted";
        return <Panel key={discipline.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: R.surface3, alignItems: "center", justifyContent: "center" }}><Dumbbell color={R.blue} size={20} /></View>
          <View style={{ flex: 1, gap: 3 }}><Heading size={16}>{discipline.name}</Heading><Copy>{verifiedName ? `D1 verified result · ${verifiedName}` : provisionalName ? `D1 provisional result · ${provisionalName}` : d1?.pending || d1?.latestStatus === "verification-required" ? "D1 result is awaiting an independent evidence review" : d1 && !d1.approved ? "No rank: this discipline’s D1 methodology is still draft" : rankProfile ? "No awarded D1 rank for this discipline yet" : best ? `Training estimate ${formatWeight(best.estimateKg, data.workoutWeightUnit)} · from ${formatWeight(best.loadKg, data.workoutWeightUnit)} × ${best.reps}` : "No matching training set recorded yet"}</Copy>
            {verifiedName && provisionalName ? <Text style={{ color: R.dim, fontSize: 11 }}>Self-reported result: Provisional · {provisionalName}</Text> : null}
            <Text style={{ color: R.dim, fontSize: 11 }}>{rankProfile ? "D1 result · independent discipline" : "Independent discipline · personal training data only"}</Text>
          </View>
          <Tag tone={tone}>{badge}</Tag>
        </Panel>;
      })}
      {!rankProfile && disciplinesWithTrainingData > 0 ? <Copy>{disciplinesWithTrainingData} disciplines have local training estimates; they are not results from D1 and cannot be treated as rank awards.</Copy> : null}
      <Panel><Heading size={17}>Your workout record</Heading><Copy>{data.sessions.length} saved session{data.sessions.length === 1 ? "" : "s"}. Workout logs are not rank decisions.</Copy></Panel>
    </> : view === "Calculator" ? <>
      <Intro eyebrow="Training estimate" title="Estimate a one-rep max" detail="A training estimate only. It is not a Discipline Rank or a verified performance." />
      <Panel><Field label={`Weight lifted (${data.workoutWeightUnit})`} value={load} onChange={setLoad} keyboardType="decimal-pad" placeholder="e.g. 60" /><Field label="Repetitions (1–12)" value={reps} onChange={setReps} keyboardType="numeric" placeholder="5" /><View style={{ backgroundColor: R.surface3, borderRadius: 14, padding: 18, alignItems: "center", gap: 3 }}><Text style={{ color: R.muted, fontSize: 12 }}>ESTIMATED 1RM</Text><Text style={{ color: R.dataBlue, fontSize: 32, fontWeight: "900" }}>{estimate ? formatWeight(estimate, data.workoutWeightUnit) : "—"}</Text><Text style={{ color: R.dim, fontSize: 11 }}>Epley estimate · not an official result</Text></View></Panel>
    </> : view === "Analysis" ? <>
      <Intro eyebrow="Analysis" title="Your training activity" detail="Computed only from sessions you saved on this device." />
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}><Metric icon={<Dumbbell size={16} color={R.blue} />} label="Sessions" value={`${data.sessions.length}`} /><Metric icon={<BarChart3 size={16} color={R.blue} />} label="Sets recorded" value={`${data.sessions.reduce((sum, s) => sum + s.logs.reduce((n, l) => n + l.sets.length, 0), 0)}`} tone={R.blue} /></View>
      <Section title="Progress since last exposure" />
      {exerciseProgress.length ? exerciseProgress.slice(0, 8).map((item) => {
        const tone = item.trend === "up" ? R.green : item.trend === "down" ? R.gold : item.trend === "first" ? R.dim : R.blue;
        const label = item.trend === "up" ? `EST. +${formatWeight(item.changeKg || 0, data.workoutWeightUnit)}` : item.trend === "down" ? `EST. −${formatWeight(Math.abs(item.changeKg || 0), data.workoutWeightUnit)}` : item.trend === "steady" ? "EST. ABOUT EVEN" : "FIRST LOG";
        const values = item.exposures.map((exposure) => exposure.estimateKg);
        const min = Math.min(...values), span = Math.max(0.1, Math.max(...values) - min);
        return <Panel key={item.exercise} style={{ gap: 9 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Heading size={16} style={{ flex: 1 }}>{item.exercise}</Heading><Tag tone={item.trend === "up" ? "green" : item.trend === "down" ? "gold" : item.trend === "first" ? "muted" : "blue"}>{label}</Tag></View>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4, height: 34 }} accessibilityLabel={`${values.length} estimated performance points, oldest to newest`}>
            {item.exposures.map((exposure, index) => <View key={`${exposure.completedAt}-${index}`} style={{ flex: 1, minWidth: 5, height: 7 + ((exposure.estimateKg - min) / span) * 25, borderRadius: 3, backgroundColor: index === item.exposures.length - 1 ? tone : R.blueDark }} />)}
          </View>
          <Copy>Latest top set {formatWeight(item.latest.loadKg, data.workoutWeightUnit)} × {item.latest.reps} · Epley estimate {formatWeight(item.latest.estimateKg, data.workoutWeightUnit)} · {new Date(item.latest.completedAt).toLocaleDateString()}</Copy>
          {item.previous ? <Copy>Previous {formatWeight(item.previous.loadKg, data.workoutWeightUnit)} × {item.previous.reps} · estimate {formatWeight(item.previous.estimateKg, data.workoutWeightUnit)} · {new Date(item.previous.completedAt).toLocaleDateString()}</Copy> : <Copy>This is your first comparable logged set for this movement.</Copy>}
        </Panel>;
      }) : <EmptyState title="No comparable working sets yet" body="Log a set of 1–12 reps on a movement to build a private, personal progress view. No ranks or peer comparisons." />}
      <Copy style={{ fontSize: 11 }}>Comparisons use the best Epley estimate from each exposure, up to six logged exposures. Estimates are approximate, depend on rep count, and are not verified strength or ranks.</Copy>
      <Section title="Recent sessions" />
      {data.sessions.length ? data.sessions.slice(0, 14).map((s) => <Panel key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><CalendarDays size={19} color={R.blue} /><View style={{ flex: 1 }}><Heading size={15}>{s.name}</Heading><Copy>{new Date(s.completedAt).toLocaleDateString()} · {s.logs.length} movements</Copy></View></Panel>) : <EmptyState title="No training history yet" body="Finish a workout to start building your local activity history." />}
    </> : view === "Bodygraph" ? <>
      <Intro eyebrow="Muscle regions" title="Your body. Your blueprint." detail="Toggle the front, back, or combined figures. Cards show local session milestones, not discipline ranks." />
      <Segments items={["Front", "Back", "Both"]} value={bothViews ? "Both" : bodyView === "f" ? "Front" : "Back"} onChange={(next) => { setBothViews(next === "Both"); if (next !== "Both") setBodyView(next === "Front" ? "f" : "b"); }} />
      {bothViews ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Image source={figureFront} resizeMode="contain" accessibilityLabel="Front anatomical figure" style={{ flex: 1, height: 330 }} />
          <Image source={figureBack} resizeMode="contain" accessibilityLabel="Back anatomical figure" style={{ flex: 1, height: 330 }} />
        </View>
      ) : (
        <Image source={bodyView === "f" ? figureFront : figureBack} resizeMode="contain" accessibilityLabel={`${bodyView === "f" ? "Front" : "Back"} anatomical figure`} style={{ width: "100%", height: 330 }} />
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
        {muscleGroups.filter((group) => bothViews || group.views.includes(bodyView === "f" ? "front" : "back")).map((group) => (
          <View key={group.id} style={{ width: "48%", flexGrow: 1, gap: 5, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: R.line, backgroundColor: R.surface2, borderLeftWidth: 3, borderLeftColor: group.accentHex }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: R.text, fontSize: 13, fontWeight: "800" }}>{group.label}</Text>
              <Text style={{ color: R.muted, fontSize: 9, fontWeight: "900" }}>{group.views.map((viewPart) => (viewPart === "front" ? "F" : "B")).join("+")}</Text>
            </View>
            <Text style={{ color: group.accentHex, fontSize: 15, fontWeight: "900" }}>LOCAL MILESTONE · {group.tierLabel}</Text>
            <View style={{ height: 5, borderRadius: 4, backgroundColor: R.surface3, overflow: "hidden" }}><View style={{ height: 5, width: `${group.progressPercent}%`, backgroundColor: group.accentHex, borderRadius: 4 }} /></View>
            <Text style={{ color: R.muted, fontSize: 10 }}>{group.sessionsCompleted}/{group.sessionsTarget} sessions · {group.progressPercent}% of 20-session goal</Text>
          </View>
        ))}
      </View>
      <Panel><Tag tone="muted">LOCAL TRAINING TIERS</Tag><Copy>Tier titles are session milestones from your own log — Bati 0, Fò 10, Chanpyon 16, Mèt 20 sessions per muscle group — grouped from logged sets by exercise category. They are local progress markers, not awarded MONTE ranks; official results come only from the published D1 service.</Copy></Panel>
    </> : <>
      <Intro eyebrow={view} title={view === "Leagues" ? "Community leagues" : "Rank gallery"} detail="Community and user-submitted content need the account backend." />
      <EmptyState title={`${view} are not connected`} body="No placeholder athletes, league standings, or achievements are shown. This area will load only real, consented account data when the service is ready." />
    </>}
  </Screen>;
}
export function NutritionScreen() {
  const R = useColors();
  const { data, addMeal, editMeal, removeMeal, addWater, editWater, removeWater, storageStatus } = useAppData();
  const nutritionBase = nutritionApiBase();
  const [foodQuery, setFoodQuery] = useState("");
  const [foodResults, setFoodResults] = useState<FoodSearchItem[]>([]);
  const [foodLoading, setFoodLoading] = useState(false);
  const [foodMessage, setFoodMessage] = useState("");
  const [mealDescription, setMealDescription] = useState("");
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [estimateMessage, setEstimateMessage] = useState("");
  const [estimateDraft, setEstimateDraft] = useState<{ name: string; calories: number; proteinG: number; carbsG: number; fatG: number } | null>(null);
  const [mealOpen, setMealOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<string | null>(null);
  const [deletingMeal, setDeletingMeal] = useState<string | null>(null);
  const [editingWater, setEditingWater] = useState<string | null>(null);
  const [deletingWater, setDeletingWater] = useState<string | null>(null);
  const [waterAmount, setWaterAmount] = useState("");
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [fatG, setFatG] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const today = localDateKey() || "";
  const totals = summarizeNutrition(data.meals, today);
  const waterMl = sumWater(data.waterEntries, today);
  const mealsToday = [...data.meals].sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt));
  const openMeal = (meal?: typeof data.meals[number]) => {
    setEditingMeal(meal?.id || null); setMealName(meal?.name || ""); setCalories(meal ? String(meal.calories) : ""); setProteinG(meal ? String(meal.proteinG) : ""); setCarbsG(meal ? String(meal.carbsG) : ""); setFatG(meal ? String(meal.fatG) : ""); setMessage(""); setMealOpen(true);
  };
  const saveMeal = async () => {
    setSaving(true); setMessage("");
    const parseGrams = (value: string) => value.trim() ? Math.round(Number(value) * 10) / 10 : 0;
    try {
      const input = { name: mealName, calories: calories.trim() ? Number(calories) : 0, proteinG: parseGrams(proteinG), carbsG: parseGrams(carbsG), fatG: parseGrams(fatG) };
      if (editingMeal) await editMeal(editingMeal, input); else await addMeal(input);
      setMealOpen(false); setMealName(""); setCalories(""); setProteinG(""); setCarbsG(""); setFatG(""); setMessage("Manual entry saved on this device.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Meal entry could not be saved."); }
    finally { setSaving(false); }
  };
  const runFoodSearch = async () => {
    setFoodLoading(true); setFoodMessage(""); setFoodResults([]);
    if (webOffline()) {
      setFoodMessage("You're offline — food search needs a connection. Your log stays on this device.");
      setFoodLoading(false);
      return;
    }
    try {
      const result = await searchNutritionFoods(foodQuery, nutritionBase);
      setFoodResults(result.foods);
      setFoodMessage(result.foods.length ? `Sources checked: ${result.sources.join(" · ") || "none"}. ${result.errors.join(" ")}` : result.errors.join(" ") || "No foods matched. Try another search.");
    } catch (error) {
      setFoodMessage(isNetworkError(error) ? "Food search needs a connection — try again when you're back online." : error instanceof Error ? error.message : "Food search is temporarily unavailable.");
    } finally { setFoodLoading(false); }
  };
  const addFoodResult = async (food: FoodSearchItem) => {
    if (!food.complete || food.calories === null || food.proteinG === null || food.carbsG === null || food.fatG === null) return;
    try {
      await addMeal({ name: (food.brand ? `${food.name} · ${food.brand}` : food.name).slice(0, 80), calories: Math.round(food.calories), proteinG: food.proteinG, carbsG: food.carbsG, fatG: food.fatG, source: food.source, basis: food.basis, sourceUrl: food.sourceUrl });
      setMessage(`${food.name} added from ${food.source}; confirm the serving basis.`);
    } catch (error) { setFoodMessage(error instanceof Error ? error.message : "Food could not be added."); }
  };
  const askNutritionAi = async () => {
    setEstimateLoading(true); setEstimateMessage(""); setEstimateDraft(null);
    try {
      const result = await requestNutritionEstimate(mealDescription, nutritionBase) as any;
      const item = result?.estimate;
      if (!result?.needsConfirmation || !item || typeof item.name !== "string" || !Number.isFinite(item.calories) || ![item.proteinG, item.carbsG, item.fatG].every((value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 500)) {
        setEstimateMessage("The estimate service returned no reviewable result. Nothing was saved.");
      } else {
        setEstimateDraft({ name: item.name.slice(0, 80), calories: Math.round(item.calories), proteinG: item.proteinG, carbsG: item.carbsG, fatG: item.fatG });
        setEstimateMessage("AI suggestion only · review it before adding to your log.");
      }
    } catch (error) {
      setEstimateMessage(error instanceof Error ? error.message : "Nutrition AI is not connected yet. Nothing was estimated or saved.");
    } finally { setEstimateLoading(false); }
  };
  const saveNutritionEstimate = async () => {
    if (!estimateDraft) return;
    try {
      await addMeal({ ...estimateDraft, source: "AI-assisted estimate", basis: "Text estimate · user-confirmed; approximate" });
      setEstimateDraft(null); setMealDescription(""); setEstimateMessage("Your reviewed estimate was saved on this device.");
    } catch (error) { setEstimateMessage(error instanceof Error ? error.message : "Estimate could not be saved."); }
  };
  const recordWater = async (amount: number) => {
    try { await addWater(amount); setMessage(`${amount} mL logged on this device.`); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Water entry could not be saved."); }
  };
  const deleteMeal = async (id: string) => {
    try { await removeMeal(id); setDeletingMeal(null); setMessage("Meal entry removed locally. Choose Sync to update your backup."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Meal entry could not be removed."); }
  };
  const saveWater = async () => {
    if (!editingWater) return;
    try { await editWater(editingWater, Number(waterAmount)); setEditingWater(null); setMessage("Water entry updated on this device."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Water entry could not be updated."); }
  };
  const deleteWaterEntry = async () => {
    if (!deletingWater) return;
    try { await removeWater(deletingWater); setDeletingWater(null); setMessage("Water entry removed on this device."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Water entry could not be removed."); }
  };
  return <Screen>
    <Intro eyebrow="Nutrition · this device" title="Fuel your training" detail="Search food records, review their serving basis, or enter meals yourself. Nutrition values vary by product and preparation; no personalized advice or calorie targets are provided." />
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Apple size={18} color={R.green} /><Heading size={17}>Search foods</Heading></View>
      <Copy>Search MONTE WO user-provided records, Open Food Facts products, and USDA FoodData Central foods when configured. Open Food Facts values are source-reported per 100 g; check the provider and serving before logging.</Copy>
      <Field label="Food search" value={foodQuery} onChange={setFoodQuery} placeholder="e.g. plantain, oats, yogurt" maxLength={80} />
      <Button compact label={foodLoading ? "Searching…" : "Search foods"} onPress={() => void runFoodSearch()} disabled={foodLoading || foodQuery.trim().length < 2} />
      {foodMessage ? <Copy>{foodMessage}</Copy> : null}
      {foodResults.map((food) => <Panel key={food.id} pad={12} style={{ gap: 7 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}><View style={{ flex: 1, gap: 2 }}><Heading size={14}>{food.name}</Heading>{food.brand ? <Copy>{food.brand}</Copy> : null}</View><Tag tone="muted">{food.source}</Tag></View>
        <Copy>{food.complete ? `${Math.round(food.calories!)} kcal · P ${food.proteinG} g · C ${food.carbsG} g · F ${food.fatG} g` : "Nutrition values incomplete at source · cannot add as a complete calorie entry"}</Copy>
        <Copy>{food.basis}</Copy>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Button compact label="Add to today" onPress={() => void addFoodResult(food)} disabled={!food.complete} />{food.sourceUrl ? <Text accessibilityRole="link" onPress={() => Linking.openURL(food.sourceUrl!).catch(() => {})} style={{ color: R.blue, fontSize: 12 }}>View source</Text> : <Copy style={{ fontSize: 11 }}>User-provided local record</Copy>}</View>
      </Panel>)}
      <Copy style={{ fontSize: 11 }}>Sources do not include every local dish, recipe, restaurant serving, or branded product. Source coverage and nutrient completeness vary. Your search terms are sent to the listed food providers and to MONTE WO’s USDA proxy when available.</Copy>
    </Panel>
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Zap size={18} color={R.gold} /><Heading size={17}>Describe a meal · AI estimate</Heading></View>
      <Tag tone="gold">AI SERVICE NOT CONFIGURED</Tag>
      <Copy>Describe ingredients and portions. The current server rejects estimates because no model is configured; it does not send this text to an AI provider or save it. Once connected, suggestions will require your review and confirmation and remain approximate, not medical advice.</Copy>
      <Field label="Meal description" value={mealDescription} onChange={setMealDescription} placeholder="e.g. one cup rice, grilled chicken, and a small avocado" multiline maxLength={500} />
      <Button compact label={estimateLoading ? "Checking…" : "Prepare AI estimate"} onPress={() => void askNutritionAi()} disabled={estimateLoading || mealDescription.trim().length < 3} />
      {estimateMessage ? <Copy>{estimateMessage}</Copy> : null}
      {estimateDraft ? <Panel pad={12} style={{ gap: 7 }}><Heading size={15}>{estimateDraft.name}</Heading><Copy>Approx. {estimateDraft.calories} kcal · P {estimateDraft.proteinG} g · C {estimateDraft.carbsG} g · F {estimateDraft.fatG} g</Copy><Tag tone="gold">AI SUGGESTION · REVIEW BEFORE SAVING</Tag><Button compact label="Confirm and add" onPress={() => void saveNutritionEstimate()} /></Panel> : null}
    </Panel>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
      <Metric icon={<Apple size={16} color={R.green} />} label="Calories · entered" value={`${totals.calories}`} tone={R.green} />
      <Metric icon={<Activity size={16} color={R.blue} />} label="Protein · g" value={`${totals.proteinG}`} />
      <Metric icon={<Activity size={16} color={R.blue} />} label="Carbs · g" value={`${totals.carbsG}`} tone={R.blue} />
      <Metric icon={<Activity size={16} color={R.gold} />} label="Fat · g" value={`${totals.fatG}`} tone={R.gold} />
    </View>
    <Panel style={{ gap: 12 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Droplets size={21} color={R.blue} /><View style={{ flex: 1 }}><Heading size={17}>Water · today</Heading><Copy>{waterMl.toLocaleString()} mL manually logged</Copy></View></View><View style={{ flexDirection: "row", gap: 9 }}><Button compact label="＋ 250 mL" onPress={() => void recordWater(250)} /><Button compact label="＋ 500 mL" variant="outline" onPress={() => void recordWater(500)} /></View></Panel>
    <Panel><Heading size={16}>Water history</Heading><Copy>Water records are stored on this device only.</Copy>{data.waterEntries.length ? data.waterEntries.map(entry => <View key={entry.id} style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}><View style={{ flex: 1, minWidth: 130 }}><Copy>{entry.milliliters} mL · {new Date(entry.loggedAt).toLocaleString()}</Copy></View><Button compact variant="outline" label="Edit" onPress={() => { setWaterAmount(String(entry.milliliters)); setMessage(""); setEditingWater(entry.id); }} /><Button compact variant="outline" label="Delete" onPress={() => { setMessage(""); setDeletingWater(entry.id); }} /></View>) : <Copy>No water logged yet.</Copy>}</Panel>
    <Section title="Food history" action="＋ Add entry" onAction={() => openMeal()} />
    <Copy>{totals.meals} entr{totals.meals === 1 ? "y" : "ies"} today. Food-label values and portions can vary; totals are not measured results or targets.</Copy>
    {mealsToday.length ? mealsToday.map((meal) => <Panel key={meal.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ flex: 1, gap: 4 }}><Heading size={15}>{meal.name}</Heading><Copy>{meal.calories} kcal · P {meal.proteinG} g · C {meal.carbsG} g · F {meal.fatG} g · {new Date(meal.loggedAt).toLocaleString()}</Copy>{meal.source ? <Copy style={{ fontSize: 11 }}>{meal.source}{meal.basis ? ` · ${meal.basis}` : ""}</Copy> : null}</View><Button compact label="Edit" variant="outline" onPress={() => openMeal(meal)} /><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${meal.name}`} onPress={() => { setMessage(""); setDeletingMeal(meal.id); }} hitSlop={10}><Trash2 size={18} color={R.muted} /></Pressable></Panel>) : <EmptyState title="Nothing logged today" body="Search a food source, use your own label, or enter a meal estimate. Check the serving basis before saving." action="Add food entry" onAction={() => openMeal()} />}
    <Panel><Heading size={16}>Keep it grounded</Heading><Copy>Nutrition needs vary by person. Source values and AI suggestions can be incomplete or approximate; check labels and portions. This is not medical guidance, and the app does not set calorie or hydration goals.</Copy><Tag tone="muted">FOOD SEARCH SHARES QUERY WITH PROVIDERS · NO ACCOUNT SYNC</Tag></Panel>
    <Copy style={{ fontSize: 11, textAlign: "center" }}>{storageStatus}{message ? ` · ${message}` : ""}</Copy>
    <SimpleModal visible={!!deletingMeal} title="Delete food entry?" onClose={() => setDeletingMeal(null)}><Copy>This deletes the entry on this device. Choose Sync to propagate eligible deletions; conflicting cloud copies are kept.</Copy>{message ? <Copy>{message}</Copy> : null}<Button label="Delete local entry" variant="danger" onPress={() => deletingMeal && void deleteMeal(deletingMeal)} /><Button label="Cancel" variant="outline" onPress={() => setDeletingMeal(null)} /></SimpleModal>
    <SimpleModal visible={!!editingWater} title="Edit water entry" onClose={() => setEditingWater(null)}><Field label="Amount (mL)" value={waterAmount} onChange={setWaterAmount} keyboardType="numeric" />{message ? <Copy>{message}</Copy> : null}<Button label="Save" onPress={() => void saveWater()} /><Button label="Cancel" variant="outline" onPress={() => setEditingWater(null)} /></SimpleModal>
    <SimpleModal visible={!!deletingWater} title="Delete water entry?" onClose={() => setDeletingWater(null)}><Copy>This removes the water entry from this device.</Copy>{message ? <Copy>{message}</Copy> : null}<Button label="Delete" variant="danger" onPress={() => void deleteWaterEntry()} /><Button label="Cancel" variant="outline" onPress={() => setDeletingWater(null)} /></SimpleModal>
    <SimpleModal visible={mealOpen} title={editingMeal ? "Edit food entry" : "Add a food entry"} onClose={() => setMealOpen(false)}><View style={{ gap: 11, marginTop: 14 }}><Copy>Enter values you already know. Blank numbers are saved as zero. Choose Sync to propagate eligible edits; conflicting copies are kept.</Copy><Field label="Food or meal name" value={mealName} onChange={setMealName} placeholder="e.g. Lunch" /><Field label="Calories (kcal)" value={calories} onChange={setCalories} keyboardType="numeric" placeholder="Optional" /><View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Field label="Protein (g)" value={proteinG} onChange={setProteinG} keyboardType="decimal-pad" placeholder="0" /></View><View style={{ flex: 1 }}><Field label="Carbs (g)" value={carbsG} onChange={setCarbsG} keyboardType="decimal-pad" placeholder="0" /></View><View style={{ flex: 1 }}><Field label="Fat (g)" value={fatG} onChange={setFatG} keyboardType="decimal-pad" placeholder="0" /></View></View>{message ? <Copy>{message}</Copy> : null}<View style={{ flexDirection: "row", gap: 9 }}><Button label="Save entry" onPress={() => void saveMeal()} disabled={saving || !mealName.trim()} /><Button label="Cancel" variant="outline" onPress={() => setMealOpen(false)} disabled={saving} /></View></View></SimpleModal>
  </Screen>;
}
export function FriendsScreen() {
  const R = useColors();
  return <Screen><Intro eyebrow="Friends" title="Training is better together" detail="Connect with people you choose and share only what you intend." /><Panel style={{ alignItems: "center", paddingVertical: 26, gap: 10 }}><UsersRound size={34} color={R.brandRed} /><Heading size={19}>Friends are not connected yet</Heading><Copy style={{ textAlign: "center", maxWidth: 480 }}>No fake followers, social posts, or activity feed. Account and privacy controls must be ready before social features are enabled.</Copy><Tag tone="muted">ACCOUNT SERVICE PENDING</Tag></Panel><Panel><Heading size={16}>Your control comes first</Heading><Copy>Friend requests, profile visibility, blocks, and report tools will be required before any community feature goes live.</Copy></Panel></Screen>;
}
export function ProfileScreen() {
  const R = useColors();
  const router = useRouter();
  const { data, updateName, updateWorkoutWeightUnit, updateTheme, storageStatus, storageWritable, accountReady, accountAvailable, accountSignUpEnabled, accountEmail, accountStatus, accountBusy, offline, createAccount, signInToAccount, signOutOfAccount, changeAccountEmail, changeAccountPassword, syncAccountData, deleteCloudBackup, updateAvatar, deleteAccount } = useAppData();
  const [name, setName] = useState(data.displayName);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"sign-in" | "create">("sign-in");
  const [message, setMessage] = useState("");
  const [confirmPending, setConfirmPending] = useState(false);
  const [reminder, setReminder] = useState<ReminderState | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderError, setReminderError] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [onboardName, setOnboardName] = useState(data.displayName);
  const [onboardingSeen, setOnboardingSeen] = useState<boolean | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | null>(null);
  const snapshot = summarizeTrainingSnapshot(data.sessions);
  const progress = summarizeExerciseProgress(data.sessions);
  const today = localDateKey() || "";
  const nutritionToday = summarizeNutrition(data.meals, today);
  const waterToday = sumWater(data.waterEntries, today);
  const latestProgress = progress[0] || null;
  const firstName = data.displayName.trim().split(/\s+/)[0] || "Athlete";
  const initials = data.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "A";

  useEffect(() => { setName(data.displayName); }, [data.displayName]);
  useEffect(() => {
    if (!remindersSupported) return;
    let mounted = true;
    const check = () => void reminderStatus().then((result) => { if (mounted) { setReminder(result); setReminderError(""); } }).catch(() => { if (mounted) setReminderError("Could not check device reminders."); });
    check();
    const listener = AppState.addEventListener("change", (state) => { if (state === "active") check(); });
    return () => { mounted = false; listener.remove(); };
  }, []);
  const changeReminder = async (enabled: boolean) => {
    setReminderBusy(true); setReminderError("");
    try { setReminder(await (enabled ? enableReminder() : disableReminder())); }
    catch (error) {
      setReminderError(error instanceof Error ? error.message : "Reminder could not be updated.");
      try { setReminder(await reminderStatus()); } catch { setReminder(null); }
    }
    finally { setReminderBusy(false); }
  };


  // Short onboarding for new accounts: opens once after the first sign-in (flag is
  // device-local via session-store; a failed flag read simply lets it show again).
  useEffect(() => { void onboardingStore.seen().then(setOnboardingSeen); }, []);
  useEffect(() => {
    if (onboardingSeen === false && accountReady && accountEmail && onboardingStep === null) {
      setOnboardName(data.displayName);
      setOnboardingStep(1);
    }
  }, [onboardingSeen, accountReady, accountEmail, onboardingStep, data.displayName]);

  const saveName = async () => { try { await updateName(name); setMessage("Name saved on this device."); } catch (e) { setMessage(e instanceof Error ? e.message : "Name could not be saved."); } };
  const runAccountAction = async (action: () => Promise<unknown>) => {
    setMessage("");
    try { await action(); setPassword(""); }
    catch (e) { setMessage(isNetworkError(e) ? "No internet connection — nothing was sent. Try again when you reconnect." : e instanceof Error ? e.message : "Account action could not be completed."); }
  };
  const confirmCloudDelete = () => {
    const remove = () => void runAccountAction(deleteCloudBackup);
    const warning = "This deletes the synced workout and food-entry copy from your account. Your device records are kept. This does not delete your sign-in account.";
    if (Platform.OS === "web") { if (window.confirm(warning)) remove(); return; }
    Alert.alert("Delete cloud backup?", warning, [{ text: "Cancel", style: "cancel" }, { text: "Delete backup", style: "destructive", onPress: remove }]);
  };
  const confirmAccountDelete = () => {
    const remove = () => void runAccountAction(deleteAccount);
    const warning = "This permanently deletes your sign-in account and its cloud backup. Your local records stay on this device. This cannot be undone.";
    if (Platform.OS === "web") { if (window.confirm(warning)) remove(); return; }
    Alert.alert("Delete account?", warning, [{ text: "Cancel", style: "cancel" }, { text: "Delete account", style: "destructive", onPress: remove }]);
  };
  const pickAvatar = async () => {
    setMessage("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
      if (result.canceled) return;
      const asset = result.assets && result.assets[0];
      const dataUrl = asset && asset.base64 ? `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}` : null;
      if (!dataUrl) { setMessage("That picture could not be read. Try another image."); return; }
      await updateAvatar(dataUrl);
      setMessage("Profile picture saved on this device.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Profile picture could not be saved.");
    }
  };
  const removeAvatar = async () => {
    setMessage("");
    try { await updateAvatar(null); setMessage("Profile picture removed."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Profile picture could not be removed."); }
  };
  const finishOnboarding = async (backup: boolean) => {
    if (backup) {
      setMessage("");
      try { await syncAccountData(); }
      catch (e) { setMessage(isNetworkError(e) ? "No internet connection — try again when you reconnect." : e instanceof Error ? e.message : "Sync could not finish."); return; }
    }
    await onboardingStore.markSeen();
    setOnboardingSeen(true);
    setOnboardingStep(null);
    setMessage(backup ? "Backup complete. You're all set." : "You're all set. Nothing uploads until you choose Sync.");
  };
  return <Screen>
    <Intro eyebrow="Profile · A product of VitaFlex" title={`Your profile, ${firstName}.`} detail="A clear view of your training, food logs, and private account controls—grounded in what you have actually saved." />

    <Panel style={{ borderColor: R.brandRed, gap: 13 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {data.avatar ? <Image source={{ uri: data.avatar }} accessibilityLabel="Profile picture" style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: R.blue }} /> : <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: R.blueDark, borderColor: R.blue, borderWidth: 2, alignItems: "center", justifyContent: "center" }}><Text style={{ color: R.blue, fontSize: 19, fontWeight: "900" }}>{initials}</Text></View>}
        <View style={{ flex: 1, gap: 3 }}><Heading size={18}>{data.displayName}</Heading><Copy>Local profile · only shown on this device</Copy></View>
        <Tag tone="brand">MONTE WO</Tag>
      </View>
      <Field label="Display name" value={name} onChange={setName} placeholder="Your name" maxLength={48} />
      <Button label="Save profile name" onPress={() => void saveName()} disabled={!storageWritable || !name.trim()} />
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Button compact variant="outline" label={data.avatar ? "Change profile picture" : "Add profile picture"} onPress={() => void pickAvatar()} />
        {data.avatar ? <Button compact variant="outline" label="Remove picture" onPress={() => void removeAvatar()} /> : null}
      </View>
      <Copy style={{ fontSize: 11 }}>Your picture is saved on this device with your display name — sync never uploads it.</Copy>
    </Panel>

    <Section title="Your training at a glance" />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
      <Metric icon={<Dumbbell size={16} color={R.blue} />} label="Saved workouts" value={`${snapshot.totalSessions}`} />
      <Metric icon={<CalendarDays size={16} color={R.green} />} label="Last 7 days" value={`${snapshot.sessionsThisWeek}`} tone={R.green} />
      <Metric icon={<BarChart3 size={16} color={R.gold} />} label="Logged sets" value={`${snapshot.totalSets}`} tone={R.gold} />
    </View>
    <Panel style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Activity size={18} color={R.blue} /><Heading size={16}>A useful next step</Heading></View>
      {data.plan ? <Copy>Your plan “{data.plan.name}” is ready. Open Workout to start it or adjust your routine.</Copy> : data.routines.length > 0 ? <Copy>You have {data.routines.length} routine{data.routines.length === 1 ? "" : "s"} available. Choose one or create a plan from the Train tab.</Copy> : <Copy>Start an empty workout or choose a starter routine. Your completed sessions will build your private history here.</Copy>}
      {snapshot.latestSession ? <Copy>Most recent: {snapshot.latestSession.name || "Workout"} · {formatTrainingDate(snapshot.latestSession.completedAt)} · {snapshot.recentSessions[0]?.setCount || 0} logged sets.</Copy> : <Copy>No completed workout is saved yet.</Copy>}
      <Button compact label={data.plan ? "Open your workout plan" : "Open Workout"} onPress={() => router.push("/(tabs)/workout")} icon={<Dumbbell size={15} color={R.buttonText} />} />
    </Panel>

    <Section title="Personal progress" action="Open Ranks" onAction={() => router.push("/(tabs)/ranks")} />
    {latestProgress ? <Panel style={{ borderColor: R.blue, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><BarChart3 size={18} color={R.blue} /><Heading size={16} style={{ flex: 1 }}>Latest comparable movement</Heading><Tag tone={latestProgress.trend === "up" ? "green" : latestProgress.trend === "down" ? "gold" : "blue"}>{latestProgress.trend === "up" ? "ESTIMATE UP" : latestProgress.trend === "down" ? "ESTIMATE DOWN" : latestProgress.trend === "steady" ? "ABOUT EVEN" : "FIRST LOG"}</Tag></View>
      <Heading size={19}>{latestProgress.exercise}</Heading>
      <Copy>Latest top set {formatWeight(latestProgress.latest.loadKg, data.workoutWeightUnit)} × {latestProgress.latest.reps} · Epley estimate {formatWeight(latestProgress.latest.estimateKg, data.workoutWeightUnit)} · {formatTrainingDate(latestProgress.latest.completedAt)}.</Copy>
      {latestProgress.previous ? <Copy>Compared with the previous logged exposure, the estimate changed by {latestProgress.changeKg! > 0 ? "+" : ""}{formatWeight(latestProgress.changeKg!, data.workoutWeightUnit)}.</Copy> : <Copy>This is the first comparable set logged for this movement.</Copy>}
      <Copy style={{ fontSize: 11 }}>A personal training estimate, not a verified performance or rank. It is not a recommendation.</Copy>
    </Panel> : <EmptyState title="Your progress starts with a set" body="Log a 1–12 rep set in a workout to see how your own comparable training estimates change over time. No peer comparisons or ranks are inferred." action="Log a workout" onAction={() => router.push("/(tabs)/workout")} />}

    <Section title="Today’s nutrition log" action="Open Nutrition" onAction={() => router.push("/(tabs)/nutrition")} />
    <Panel style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Apple size={18} color={R.green} /><Heading size={16}>What you have entered today</Heading></View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
        <Metric icon={<Apple size={15} color={R.green} />} label="Meals logged" value={`${nutritionToday.meals}`} tone={R.green} />
        <Metric icon={<Droplets size={15} color={R.blue} />} label="Water · mL" value={waterToday.toLocaleString()} />
      </View>
      <Copy>{nutritionToday.calories.toLocaleString()} kcal entered · Protein {nutritionToday.proteinG} g · Carbs {nutritionToday.carbsG} g · Fat {nutritionToday.fatG} g. These are user-entered/source values, not goals or nutrition advice.</Copy>
      <Button compact label="Open nutrition log" variant="outline" onPress={() => router.push("/(tabs)/nutrition")} />
    </Panel>

    <Section title="Settings" />
    <Panel>
      <Heading size={17}>Account settings</Heading>
      {accountEmail ? <>
        <Copy>Signed in as {accountEmail}. Changing your email may require confirmation in both inboxes.</Copy>
        <Field label="New email address" value={newEmail} onChange={setNewEmail} keyboardType="email-address" autoCapitalize="none" maxLength={254} />
        <Button label="Request email change" variant="outline" disabled={accountBusy || !newEmail.trim()} onPress={() => void runAccountAction(async () => { await changeAccountEmail(newEmail); setNewEmail(""); })} />
        <Field label="New password" value={newPassword} onChange={setNewPassword} secureTextEntry autoCapitalize="none" maxLength={128} />
        <Button label="Change password" variant="outline" disabled={accountBusy || !newPassword} onPress={() => void runAccountAction(async () => { await changeAccountPassword(newPassword); setNewPassword(""); })} />
      </> : <Copy>Sign in below to manage your email, password and account deletion.</Copy>}
      <Heading size={16}>Weight units</Heading>
      <Copy>Use your preferred unit for workout sets and training estimates. Records stay stored in kilograms on this device.</Copy>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button compact label={data.workoutWeightUnit === "kg" ? "✓ kg" : "kg"} variant={data.workoutWeightUnit === "kg" ? "blue" : "outline"} disabled={!storageWritable} onPress={() => void updateWorkoutWeightUnit("kg").catch((e) => setMessage(e.message))} />
        <Button compact label={data.workoutWeightUnit === "lb" ? "✓ lb" : "lb"} variant={data.workoutWeightUnit === "lb" ? "blue" : "outline"} disabled={!storageWritable} onPress={() => void updateWorkoutWeightUnit("lb").catch((e) => setMessage(e.message))} />
      </View>
      <Heading size={16}>Theme</Heading>
      <Copy>Choose a dark look. Your preference stays on this device.</Copy>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Button compact label={data.theme === "steel" ? "✓ Black Steel" : "Black Steel"} variant={data.theme === "steel" ? "blue" : "outline"} disabled={!storageWritable} onPress={() => void updateTheme("steel").catch((e) => setMessage(e.message))} />
        <Button compact label={data.theme === "midnight" ? "✓ Midnight" : "Midnight"} variant={data.theme === "midnight" ? "blue" : "outline"} disabled={!storageWritable} onPress={() => void updateTheme("midnight").catch((e) => setMessage(e.message))} />
      </View>
      <Heading size={16}>Training reminder</Heading>
      {remindersSupported ? <>
        <Copy>Optional daily reminder at 9:00 AM, using your device's local time. It stays on this device and does not upload your data.</Copy>
        <Copy>{reminder ? reminder.scheduled ? reminder.permission ? "Daily reminder scheduled." : "Reminder scheduled, but device notification permission is off." : "Daily reminder is off." : "Checking device reminders…"}</Copy>
        {reminder?.scheduled ? <Button compact label="Turn reminder off" variant="outline" disabled={reminderBusy} onPress={() => void changeReminder(false)} /> : <Button compact label="Enable daily reminder" disabled={reminderBusy || !reminder} onPress={() => void changeReminder(true)} />}
        {reminderError ? <Copy>{reminderError}</Copy> : null}
      </> : <Copy>Daily reminders are available in the native app, not in this web app.</Copy>}
    </Panel>

    <Panel>
      <Heading size={17}>Optional cloud backup</Heading>
      <Copy>MONTE WO stays local-first. Signing in does not upload anything; tap Sync when you choose to back up or merge your records.</Copy>
      {offline ? <Copy>You're offline — your records stay on this device. Sync and account checks resume when you reconnect.</Copy> : null}
      {accountEmail ? <><Tag tone="green">SIGNED IN</Tag><Copy>{accountEmail}</Copy><Copy>{accountStatus}</Copy><Button label={accountBusy ? "Syncing…" : "Sync workouts and food entries"} onPress={() => void runAccountAction(syncAccountData)} disabled={accountBusy || !storageWritable} /><Copy>Sync can propagate edits and deletions when the other copy matches the last synced version. Conflicts and older changes without a baseline are preserved for review. The sync upgrade must be installed on the server.</Copy><Button label="Sign out" variant="outline" onPress={() => void runAccountAction(signOutOfAccount)} disabled={accountBusy} /><Button label="Delete cloud backup" variant="danger" onPress={confirmCloudDelete} disabled={accountBusy} /><Button label="Delete account" variant="danger" onPress={confirmAccountDelete} disabled={accountBusy} /></> : accountAvailable ? (confirmPending ? <><Tag tone="gold">CONFIRM YOUR EMAIL</Tag><Heading size={16} style={{ marginTop: 6 }}>Confirm your email</Heading><Copy>We sent a confirmation link to {email}. Open it on this device, then come back here.</Copy><Copy>Nothing has been uploaded — your records stay on this device until you choose Sync.</Copy><View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}><Button label="I've confirmed — sign in" onPress={() => { setConfirmPending(false); setAuthMode("sign-in"); setMessage("Sign in with your email and password."); }} /><Button label="Use a different email" variant="outline" onPress={() => { setConfirmPending(false); setEmail(""); setMessage(""); }} /></View><Copy>{accountStatus}</Copy></> : <><Field label="Email" value={email} onChange={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" maxLength={254} /><Field label="Password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoCapitalize="none" secureTextEntry maxLength={128} /><View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}><Button label={accountBusy ? "Please wait…" : authMode === "sign-in" ? "Sign in" : "Create account"} onPress={() => void runAccountAction(async () => { if (authMode === "sign-in") await signInToAccount(email, password); else { const created = await createAccount(email, password); if (created.confirmationRequired) setConfirmPending(true); }})} disabled={accountBusy || !email.trim() || !password} />{accountSignUpEnabled ? <Button label={authMode === "sign-in" ? "Create account" : "I already have an account"} variant="outline" onPress={() => { setAuthMode(authMode === "sign-in" ? "create" : "sign-in"); setConfirmPending(false); setMessage(""); }} disabled={accountBusy} /> : null}</View><Copy>{accountStatus}</Copy><Copy>Only your completed workouts and nutrition entries are included. Routines, plans, water logs and display name stay on this device. {accountSignUpEnabled ? "Email confirmation may be required." : "New account creation is currently disabled; sign in with an existing account."}</Copy></>) : <><Tag tone="muted">DEVICE ONLY</Tag><Copy>{accountReady ? accountStatus : "Checking optional account configuration…"}</Copy></>}
      <Copy style={{ fontSize: 11 }}>Account data is private to your signed-in account. Signing out keeps the cloud copy; deleting the cloud backup keeps your local records.</Copy>
    </Panel>

    <Panel><Heading size={17}>Your data</Heading><Copy>{data.sessions.length} workout session{data.sessions.length === 1 ? "" : "s"} · {data.meals.length} food entr{data.meals.length === 1 ? "y" : "ies"} · {data.waterEntries.length} water entr{data.waterEntries.length === 1 ? "y" : "ies"} · {data.routines.length} routine{data.routines.length === 1 ? "" : "s"}</Copy><Copy>{storageStatus}</Copy><Copy>Food search shares queries with the listed food providers. Meal descriptions are not uploaded for AI estimates while that service is unconfigured.</Copy></Panel>
    <Panel><Tag tone="gold">STRENGTH INDEX RULES</Tag><Copy>Four independent disciplines. Draft standards are not official, and no rank is awarded from routine completion, streaks, or activity points. Logged workout estimates stay separate from verified D1 results.</Copy></Panel>
    <Copy style={{ textAlign: "center", fontSize: 11 }}>A product of VitaFlex · MONTE WO · native and web app</Copy>
    <SimpleModal visible={onboardingStep === 1} title="Make it yours" onClose={() => void finishOnboarding(false)}>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Copy>This name and picture stay on this device — sync never uploads them.</Copy>
        <Field label="Display name" value={onboardName} onChange={setOnboardName} placeholder="Your name" maxLength={48} />
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Button compact variant="outline" label={data.avatar ? "Change profile picture" : "Add profile picture"} onPress={() => void pickAvatar()} />
          {data.avatar ? <Button compact variant="outline" label="Remove picture" onPress={() => void removeAvatar()} /> : null}
        </View>
        <Button label="Continue" onPress={() => void (async () => { try { await updateName(onboardName); setOnboardingStep(2); } catch (e) { setMessage(e instanceof Error ? e.message : "Name could not be saved."); } })()} disabled={!onboardName.trim() || !storageWritable} />
      </View>
    </SimpleModal>
    <SimpleModal visible={onboardingStep === 2} title="Your first backup" onClose={() => void finishOnboarding(false)}>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Copy>Your workouts and food entries can stay only on this device, or keep a private copy in your account. Nothing uploads until you choose — not even now.</Copy>
        <Button label={accountBusy ? "Backing up…" : "Back up now"} onPress={() => void finishOnboarding(true)} disabled={accountBusy || !storageWritable} />
        <Button label="Not now" variant="outline" onPress={() => void finishOnboarding(false)} />
        <Copy style={{ fontSize: 11 }}>You can back up any time with Sync in your profile.</Copy>
      </View>
    </SimpleModal>
    {message ? <Text style={{ color: R.muted, textAlign: "center" }}>{message}</Text> : null}
  </Screen>;
}

function WorkoutWeightField({ loadKg, unit, onChange }: { loadKg: number; unit: "kg" | "lb"; onChange: (kg: number) => void }) {
  const [text, setText] = useState(() => loadKg ? String(Math.round(fromKg(loadKg, unit) * 100) / 100) : "");
  useEffect(() => {
    const parsed = text.trim() ? Number(text) : 0;
    if (!Number.isFinite(parsed) || Math.abs(toKg(parsed, unit) - loadKg) > 0.005) {
      setText(loadKg ? String(Math.round(fromKg(loadKg, unit) * 100) / 100) : "");
    }
  }, [loadKg, unit]);
  return <Field label={`Weight (${unit})`} value={text} onChange={(value) => {
    if (!/^\d*(?:\.\d*)?$/.test(value)) return;
    const amount = Number(value);
    if (value && (!Number.isFinite(amount) || toKg(amount, unit) > 1000)) return;
    setText(value);
    if (value.trim() && Number.isFinite(amount) && amount >= 0) onChange(Math.min(1000, toKg(amount, unit)));
    else if (!value.trim()) onChange(0);
  }} keyboardType="decimal-pad" placeholder="0" />;
}

export function SessionScreen() {
  const R = useColors();
  const router = useRouter();
  const { data, active, finishWorkout, cancelWorkout, swapExercise, updateActiveLogs } = useAppData();
  const [logs, setLogs] = useState<SetLog[]>(() => active?.logs ?? (active?.exercises || []).map((exercise) => ({ exercise, sets: [] })));
  const [newExercise, setNewExercise] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  // Mirror the working log into the live session so a dismissed modal resumes with
  // everything already logged instead of an empty list. Re-runs only when logs change.
  useEffect(() => { if (active) updateActiveLogs(logs); }, [logs]);
  const loggedSets = logs.reduce((sum, log) => sum + log.sets.length, 0);
  const finish = async () => {
    setSaving(true); setError("");
    try { await finishWorkout(logs); router.replace("/(tabs)/workout"); }
    catch (e) { setError(e instanceof Error ? e.message : "Workout could not be saved."); }
    finally { setSaving(false); }
  };
  const cancel = () => { cancelWorkout(); router.back(); };
  if (!active) return <Screen><Intro eyebrow="Workout" title="No workout in progress" /><EmptyState title="Start a workout first" body="Choose an empty session or routine from the Train tab." action="Back to Train" onAction={() => router.replace("/(tabs)/workout")} /></Screen>;
  const updateSet = (exerciseIndex: number, setIndex: number, patch: Partial<SetLog["sets"][number]>) => setLogs((current) => current.map((log, i) => i === exerciseIndex ? { ...log, sets: log.sets.map((set, j) => j === setIndex ? { ...set, ...patch } : set) } : log));
  const addSet = (exerciseIndex: number) => {
    if (loggedSets >= 100 || logs[exerciseIndex].sets.length >= 20) { setError("A workout supports up to 100 total sets and 20 sets per movement."); return; }
    setError("");
    const log = logs[exerciseIndex];
    const prescription = active.prescriptions?.find((item) => item.exercise === log.exercise);
    const target = prescription?.targets[Math.min(log.sets.length, prescription.targets.length - 1)];
    setLogs((current) => current.map((item, i) => i === exerciseIndex ? { ...item, sets: [...item.sets, { reps: target?.min || item.sets.at(-1)?.reps || 8, loadKg: item.sets.at(-1)?.loadKg || 0 }] } : item));
  };
  const removeSet = (exerciseIndex: number, setIndex: number) => setLogs((current) => current.map((log, i) => i === exerciseIndex ? { ...log, sets: log.sets.filter((_, j) => j !== setIndex) } : log));
  const addExercise = () => {
    const exercise = newExercise.trim();
    if (!exercise) return;
    if (logs.length >= 40) { setError("A workout supports up to 40 movements."); return; }
    if (logs.some((log) => log.exercise.toLocaleLowerCase() === exercise.toLocaleLowerCase())) { setError("That movement is already in this workout."); return; }
    setLogs((current) => [...current, { exercise, sets: [] }]); setNewExercise(""); setError("");
  };
  const swapOptions = swapIndex !== null ? swapCandidates(movementCatalog, logs[swapIndex]?.exercise || "", logs.map((log) => log.exercise)) : null;
  const doSwap = (index: number, next: string) => {
    const previous = logs[index]?.exercise;
    if (!previous) return;
    if (logs.some((log, i) => i !== index && log.exercise.toLocaleLowerCase() === next.toLocaleLowerCase())) {
      setError("That movement is already in this workout.");
      return;
    }
    void swapExercise(previous, next);
    setLogs((current) => current.map((log, i) => (i === index ? { ...log, exercise: next } : log)));
    setSwapIndex(null);
    setError("");
  };
  return <Screen wide={false}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Pressable accessibilityRole="button" accessibilityLabel="Cancel workout" onPress={cancel}><X color={R.muted} size={23} /></Pressable><View style={{ flex: 1 }}><Intro eyebrow="Workout in progress" title={active.name} detail="Log the reps and weight for each set. Your session saves on this device when you finish." /></View><Clock3 color={R.blue} size={22} /></View>
    {logs.map((log, index) => {
      const prescription = active.prescriptions?.find((item) => item.exercise === log.exercise);
      const nextTarget = prescription?.targets[Math.min(log.sets.length, prescription.targets.length - 1)];
      const nextTargetLabel = nextTarget ? (nextTarget.min === nextTarget.max ? `${nextTarget.min}` : `${nextTarget.min}–${nextTarget.max}`) : "";
      return <Panel key={`${log.exercise}-${index}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><ExerciseArt name={log.exercise} size={36} /><Heading size={16} style={{ flex: 1 }}>{log.exercise}</Heading><Text style={{ color: R.muted, fontSize: 12 }}>{log.sets.length} set{log.sets.length === 1 ? "" : "s"}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Swap ${log.exercise}`} onPress={() => setSwapIndex(index)} hitSlop={8}><ArrowLeftRight size={16} color={R.dim} /></Pressable></View>
      {prescription ? <View style={{ gap: 3, marginTop: 7 }}><Copy>Program guide · {formatPrescription(prescription.targets)} reps</Copy>{prescription.note ? <Text style={{ color: R.dim, fontSize: 11 }}>{prescription.note}</Text> : null}</View> : null}
      {log.sets.map((set, setIndex) => <View key={setIndex} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <View style={{ width: 34, paddingBottom: 12 }}><Text style={{ color: R.dim, fontSize: 11, fontWeight: "800" }}>{String(setIndex + 1).padStart(2, "0")}</Text></View>
        <View style={{ flex: 1 }}><WorkoutWeightField key={data.workoutWeightUnit} loadKg={set.loadKg} unit={data.workoutWeightUnit} onChange={(loadKg) => updateSet(index, setIndex, { loadKg })} /></View>
        <View style={{ flex: 1 }}><Field label="Reps" value={String(set.reps)} onChange={(v) => updateSet(index, setIndex, { reps: Math.min(100, Math.max(1, Math.floor(Number(v) || 1))) })} keyboardType="numeric" placeholder="8" /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove set ${setIndex + 1} of ${log.exercise}`} onPress={() => removeSet(index, setIndex)} hitSlop={8} style={{ paddingBottom: 13 }}><Trash2 size={17} color={R.dim} /></Pressable>
      </View>)}
      {log.sets.length === 0 ? <Copy style={{ fontSize: 11, marginTop: 6 }}>No sets logged yet.</Copy> : null}
      <Button compact label={`＋ Add set${nextTarget ? ` · ${nextTargetLabel} reps` : ""}`} onPress={() => addSet(index)} disabled={loggedSets >= 100 || log.sets.length >= 20} />
    </Panel>;
    })}
    <Panel><Heading size={16}>Add exercise</Heading><Field label="Movement name" value={newExercise} onChange={setNewExercise} placeholder="For example, Push-up" /><Button compact label="Add movement" onPress={addExercise} disabled={!newExercise.trim() || logs.length >= 40} /></Panel>
    <SimpleModal visible={swapIndex !== null} title={swapIndex !== null ? `Swap ${logs[swapIndex]?.exercise ?? "movement"}` : "Swap movement"} onClose={() => setSwapIndex(null)}>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Copy>Same movement pattern — your logged sets carry over to the new movement.</Copy>
        {swapIndex !== null ? (swapOptions === null
          ? <Copy>This movement is not in the catalog, so no substitutes are suggested. Use Add exercise to pick a different movement.</Copy>
          : swapOptions.length
            ? swapOptions.map((name) => <Button key={name} compact variant="outline" label={name} onPress={() => doSwap(swapIndex, name)} />)
            : <Copy>Every other same-pattern catalog movement is already in this workout.</Copy>) : null}
      </View>
    </SimpleModal>
    {error ? <Text style={{ color: R.red }}>{error}</Text> : null}
    <Copy>{loggedSets ? `${loggedSets} set${loggedSets === 1 ? "" : "s"} ready to save.` : "Log at least one set before saving this workout."}</Copy>
    <Button label={saving ? "Saving…" : "Finish workout"} onPress={() => void finish()} disabled={saving || loggedSets === 0} icon={<Check size={18} color={R.buttonText} />} />
    <Button label="Cancel workout" variant="ghost" onPress={cancel} disabled={saving} />
  </Screen>;
}

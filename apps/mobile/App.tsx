import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useRef,
  PropsWithChildren,
} from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  Alert,
  Linking,
  Platform,
  ActivityIndicator,
  ImageBackground,
  StyleSheet,
  ScrollView,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  House,
  Dumbbell,
  BookOpen,
  History,
  UserRound,
  ChevronRight,
  ShieldCheck,
  ArrowUpRight,
  Flame,
  Heart,
  Timer,
  Plus,
  LockKeyhole,
  Bell,
  ScanLine,
  Utensils,
  ArrowRight,
  Layers3,
  Mountain,
} from "lucide-react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  API_BASE,
  request,
  post,
  signIn,
  signOut,
  restoreSession,
  errorMessage,
  authorization,
  onSessionCleared,
  getSessionRevision,
  saveAccountWorkout,
} from "./src/api";
import {
  catalog as bundledCatalog,
  disciplines,
  rankNames,
  standards,
  ruleFor,
  today,
  workoutSummary,
  Workout,
} from "./src/model";
import {
  C,
  s,
  Card,
  Label,
  Body,
  Title,
  Button,
  Field,
  Chips,
  Screen,
  Notice,
} from "./src/ui";

import { Brand, Glow, LiftGlyph, rankArt, WelcomeShade } from "./src/art";
import {
  fetchPublicCatalog,
  mediaUri,
  type ExerciseCatalog,
} from "./src/catalog";

import {
  mergeWorkoutLibrary,
  packMediaUri,
  workoutLibrary,
  type PackRecord,
} from "./src/workout-library";
import { workoutPosters } from "./src/workout-posters";
const packPreviewOrigin =
  Platform.OS === "web" &&
  process.env.EXPO_PUBLIC_LOCAL_WORKOUT_MEDIA === "true"
    ? API_BASE
    : undefined;

import { ExerciseGrid } from "./src/ExerciseGrid";
import {
  equipmentGroups,
  indexLibrary,
  filterLibrary,
  type LibraryFilters,
} from "./src/library-index";

import { PremiumMuscleMap } from "./src/PremiumMuscleMap";
import {
  selectionFor,
  premiumMap,
  type BodyView,
  type MuscleRegion,
  type MuscleSelection,
} from "./src/muscle-map";

import {deviceWorkouts} from "./src/workout-storage";
import { DisciplineScorecard, NextStep, WeekStrip, nextActionRoute } from "./src/NextStep";
import { liveSessionStore, syncQueueStore } from "./src/session-store";
import { LiveTrain } from "./src/LiveTrain";
import { Trends } from "./src/Trends";
import { HomeV2 } from "./src/HomeV2";
import { Debrief } from "./src/Debrief";
import { HeadProvider, V2Header, type Head } from "./src/ScreenV2";
import { palette as P, space as SP } from "./src/theme";
import { drain, queueStatus } from "../../shared/sync-queue.js";
import { sessionSummary } from "../../shared/live-session.js";
import {
  deviceStrength,
  heaviest,
  modelFor,
  strengthMessage,
  type LocalPerformance,
  type PerformanceInput,
  type StrengthState,
} from "./src/strength-local";
import rankCatalog from "./src/generated/ranks.json";
import {validateSet, validateWorkout, workoutVolume} from "../../shared/workouts.js";
import {decideNextAction, type NextAction} from "../../shared/next-action.js";

const volumeLabel = (workout: Workout) => {
  const v = workoutVolume(workout);
  return `${v.kg} kg·reps / ${v.lb} lb·reps`;
};
// Presentation conversion only. 1 lb = 0.45359237 kg exactly; never used for rank logic.
const LB_IN_KG = 0.45359237;
const toKg = (load: string, unit: "kg" | "lb") => {
  const n = Number(load);
  if (!Number.isFinite(n) || n <= 0) return NaN;
  return unit === "lb" ? n * LB_IN_KG : n;
};
// The standards the app actually ships (DRAFT today) — the next-action engine reads their status honestly.
const shippedStandards = (standards as any).disciplines.map((d: any) => ({
  discipline: d.id,
  status: ((standards as any).rulebooks.find((r: any) => r.discipline === d.id)?.status || "draft"),
}));

type AppState = {
  exerciseCatalog: ExerciseCatalog;
  trainingCatalog: ExerciseCatalog;
  catalogStatus: string;
  refreshCatalog: () => Promise<void>;
  me: any;
  workouts: Workout[];
  localWorkouts: Workout[];
  localStatus: string;
  localReady: boolean;
  refreshLocal: () => Promise<void>;
  saveLocal: (workout: Workout) => Promise<void>;
  deleteLocal: (id: string) => Promise<void>;
  strength: StrengthState;
  strengthReady: boolean;
  strengthStatus: string;
  refreshStrength: () => Promise<void>;
  saveProfileLocal: (input: {bodyweight: string; unit: "kg" | "lb"; sexCategory: "female" | "male" | "unclassified"; ageYears: number}) => Promise<void>;
  addPerformanceLocal: (input: PerformanceInput) => Promise<LocalPerformance>;
  removePerformanceLocal: (id: string) => Promise<void>;
  nextAction: NextAction;
  live: {
    session: typeof liveSessionStore;
    catalog: { id: string; name: string; muscles: string[]; group: string }[];
    exerciseIds: Set<string>;
    history: Workout[];
    queue: ReturnType<typeof queueStatus>;
    sync: () => Promise<void>;
  };
  next: string | null;
  available: boolean;
  status: string;
  loading: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  logout: () => Promise<void>;
};
const Context = createContext<AppState>(null as any);
const useApp = () => useContext(Context);
function Provider({ children }: PropsWithChildren) {
  const [localWorkouts, setLocalWorkouts] = useState<Workout[]>([]);
  const [localStatus, setLocalStatus] = useState("Loading device history…");
  const [localReady, setLocalReady] = useState(false);
  async function refreshLocal() {
    try {
      const result = await deviceWorkouts.list();
      setLocalWorkouts(result.workouts);
      setLocalReady(true);
      setLocalStatus(result.warning || "Saved on this device · not synced to an account");
    } catch (error) {
      setLocalReady(false);
      setLocalStatus(errorMessage(error));
    }
  }
  async function saveLocal(workout: Workout) {
    const result = await deviceWorkouts.save(workout);
    setLocalWorkouts(result.workouts);
    setLocalReady(true);
    setLocalStatus(result.warning || "Saved on this device · not synced to an account");
  }
  async function deleteLocal(id: string) {
    const result = await deviceWorkouts.remove(id);
    setLocalWorkouts(result.workouts);
    setLocalStatus(result.warning || "Deleted from device history and its recovery copy.");
  }
  const [strength, setStrength] = useState<StrengthState>({version: 1, revision: 0, profile: null, performances: []});
  const [strengthReady, setStrengthReady] = useState(false);
  const [strengthStatus, setStrengthStatus] = useState("Loading device records…");
  const DEVICE_NOTE = "Saved on this device · not synced to an account · assessed by the shared MONTE WO engine";
  async function refreshStrength() {
    try {
      setStrength(await deviceStrength.load());
      setStrengthReady(true);
      setStrengthStatus(DEVICE_NOTE);
    } catch (error) {
      setStrengthReady(false);
      setStrengthStatus(strengthMessage(error));
    }
  }
  async function saveProfileLocal(input: {bodyweight: string; unit: "kg" | "lb"; sexCategory: "female" | "male" | "unclassified"; ageYears: number}) {
    setStrength(await deviceStrength.saveProfile(input));
    setStrengthReady(true);
    setStrengthStatus(DEVICE_NOTE);
  }
  async function addPerformanceLocal(input: PerformanceInput) {
    const result = await deviceStrength.addPerformance(input);
    setStrength(result.state);
    setStrengthReady(true);
    setStrengthStatus(DEVICE_NOTE);
    return result.record;
  }
  async function removePerformanceLocal(id: string) {
    setStrength(await deviceStrength.removePerformance(id));
  }
  const [me, setMe] = useState<any>(null),
    [workouts, setWorkouts] = useState<Workout[]>([]),
    [next, setNext] = useState<string | null>(null),
    [available, setAvailable] = useState(false),
    [status, setStatus] = useState("Checking account services…"),
    [loading, setLoading] = useState(false);
  const [exerciseCatalog, setExerciseCatalog] = useState<ExerciseCatalog>(
    mergeWorkoutLibrary(bundledCatalog as ExerciseCatalog),
  );
  const [trainingCatalog, setTrainingCatalog] = useState<ExerciseCatalog>(
    bundledCatalog as ExerciseCatalog,
  );
  const [catalogStatus, setCatalogStatus] = useState("Bundled guides");
  async function refreshCatalog() {
    try {
      const result = await fetchPublicCatalog(API_BASE);
      setExerciseCatalog(mergeWorkoutLibrary(result));
      if (!process.env.EXPO_PUBLIC_EXERCISE_CATALOG_URL)
        setTrainingCatalog(result);
      setCatalogStatus("Shared catalog");
    } catch {
      setCatalogStatus((previous) =>
        previous.startsWith("Bundled")
          ? "Bundled guides · remote catalog unavailable"
          : "Last loaded catalog · refresh unavailable",
      );
    }
  }
  async function refresh() {
    setLoading(true);
    try {
      const config = await request("/config");
      setAvailable(config.available === true && config.workoutSync === true);
      if (!config.available || !config.workoutSync) {
        setMe(null); setWorkouts([]); setNext(null);
        setStatus(
          "Account services are not configured. The exercise library is available offline.",
        );
        return;
      }
      const session = await restoreSession();
      if (!session) {
        setMe(null); setWorkouts([]); setNext(null);
        setStatus("Sign in to your enrolled pilot account to sync training.");
        return;
      }
      const [profile, history] = await Promise.all([
        request("/strength/me"),
        request("/workouts"),
      ]);
      setMe(profile);
      setWorkouts(history.workouts);
      setNext(history.nextCursor);
      setStatus("Connected · private account data");
    } catch (e) {
      setMe(null);
      setWorkouts([]);
      setNext(null);
      setStatus(errorMessage(e));
      setAvailable(false);
    } finally {
      setLoading(false);
    }
  }
  async function loadMore() {
    if (!next) return;
    const history = await request(
      "/workouts?before=" + encodeURIComponent(next),
    );
    setWorkouts((previous) => [...previous, ...history.workouts]);
    setNext(history.nextCursor);
  }
  async function logout() {
    try {
      await signOut();
    } finally {
      setMe(null);
      setWorkouts([]);
      setNext(null);
      setStatus("Signed out on this device.");
    }
  }
  useEffect(() => {
    const stop = onSessionCleared(() => {
      setMe(null);
      setWorkouts([]);
      setNext(null);
      setStatus("Session ended. Sign in again to sync.");
    });
    refresh();
    refreshCatalog();
    refreshLocal();
    refreshStrength();
    return stop;
  }, []);
  // Offline sync queue: the device copy is written first; upload is a separate, retryable step. The server is
  // idempotent by workout id, so a retry after a lost response cannot duplicate a workout.
  const [syncState, setSyncState] = useState<any>({ version: 1, items: [] });
  useEffect(() => { syncQueueStore.load().then(setSyncState).catch(() => {}); }, []);
  // Queue every device workout not yet confirmed in the account, so a session finished offline is not stranded.
  useEffect(() => {
    (async () => {
      if (!localWorkouts.length) return;
      let next = syncState;
      let changed = false;
      for (const w of localWorkouts) {
        const known = next.items.some((i: any) => i.id === w.id);
        if (!known) { next = await syncQueueStore.queue(w.id, new Date().toISOString()); changed = true; }
      }
      if (changed) setSyncState(next);
    })().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localWorkouts]);
  async function runSync() {
    if (!me || !available) return;
    const revision = getSessionRevision();
    const { state } = await drain(syncState, async (id: string) => {
      const workout = localWorkouts.find((w) => w.id === id);
      if (!workout) return { id };
      return saveAccountWorkout(workout, new Set(trainingCatalog.exercises.map((e) => e.id)), revision);
    });
    await syncQueueStore.save(state);
    setSyncState(state);
    await refresh();
  }

  // Next-action clarity: one explicit step derived from records already on this device (no rank math, no
  // invented target weights). Recomputed only when the underlying record changes.
  const nextAction = useMemo(
    () =>
      decideNextAction({
        today: today(),
        standards: shippedStandards,
        performances: strength.performances.map((p: LocalPerformance) => ({
          discipline: p.data.discipline,
          performedOn: p.data.performedOn,
          resultType: p.data.resultType,
          kg: toKg(p.data.load, p.data.unit),
          assessment: { status: p.assessment?.status },
        })),
        workouts: localWorkouts.map((w) => ({
          performedOn: w.performedOn,
          exercises: w.exercises,
        })),
      }),
    [strength.revision, localWorkouts],
  );
  return (
    <Context.Provider
      value={{
        me,
        exerciseCatalog,
        trainingCatalog,
        catalogStatus,
        refreshCatalog,
        workouts,
        localWorkouts, localStatus, localReady, refreshLocal, saveLocal, deleteLocal,
        strength, strengthReady, strengthStatus, refreshStrength, saveProfileLocal, addPerformanceLocal, removePerformanceLocal,
        nextAction,
        live: {
          session: liveSessionStore,
          catalog: trainingCatalog.exercises.map((e) => ({ id: e.id, name: e.name, muscles: e.muscles || [], group: e.group })),
          exerciseIds: new Set(trainingCatalog.exercises.map((e) => e.id)),
          history: localWorkouts,
          queue: queueStatus(syncState),
          sync: runSync,
        },
        next,
        available,
        status,
        loading,
        refresh,
        loadMore,
        logout,
      }}
    >
      {children}
    </Context.Provider>
  );
}
function useOperation() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  return {
    busy,
    message,
    run: async (fn: () => Promise<void>) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      setMessage("");
      try {
        await fn();
      } catch (e) {
        setMessage(errorMessage(e));
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    setMessage,
  };
}
const confirm = (title: string, message: string, action: () => void) => {
  if (Platform.OS === "web") {
    if (window.confirm(title + "\n\n" + message)) action();
  } else
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Continue", style: "destructive", onPress: action },
    ]);
};
const legal = (path: string) => Linking.openURL(API_BASE + path);
function SignInCard({ navigation }: any) {
  const a = useApp();
  return (
    <Card>
      <Label>YOUR PRIVATE TRAINING SPACE</Label>
      <Text style={s.heading}>Keep your work. Own your progress.</Text>
      <Body>{a.status}</Body>
      <Button title="Sign in" onPress={() => navigation.navigate("SignIn")} />
    </Card>
  );
}
function PageHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={{ gap: 9 }}>
      <Label>{eyebrow}</Label>
      <Title>{title}</Title>
      {subtitle && <Body>{subtitle}</Body>}
    </View>
  );
}
const v = StyleSheet.create({
  welcome: { flex: 1, backgroundColor: C.bg },
  welcomeArt: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "76%",
  },
  welcomeInner: {
    flexGrow: 1,
    paddingHorizontal: 27,
    paddingTop: 24,
    paddingBottom: 24,
    justifyContent: "space-between",
    minHeight: 720,
  },
  welcomeCopy: { gap: 14, marginTop: 270 },
  welcomeTitle: {
    fontSize: 34,
    lineHeight: 39,
    fontWeight: "800",
    fontStyle: "italic",
    letterSpacing: -0.9,
    color: C.text,
  },
  tagline: {
    fontSize: 10,
    color: "#91b2cc",
    letterSpacing: 0.6,
    textAlign: "center",
  },
  prevBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#1d4a72",
    backgroundColor: "#04121f",
  },
  prevUse: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#2c9aff",
    backgroundColor: "#0a2c4b",
  },
  rest: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#1d6ea8",
    backgroundColor: "#072438",
  },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 3,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "#061321",
  },
  greeting: { fontSize: 12, color: C.muted },
  welcomeName: {
    color: C.text,
    fontWeight: "800",
    fontSize: 26,
    letterSpacing: -0.5,
    lineHeight: 32,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: C.text },
  subtle: { fontSize: 10, color: C.muted, lineHeight: 16 },
  pill: {
    borderWidth: 1,
    borderColor: "#284866",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
    alignSelf: "flex-start",
    backgroundColor: "#0b2137",
  },
  pillText: {
    fontSize: 8,
    fontWeight: "700",
    color: "#b2cee6",
    letterSpacing: 0.5,
  },
  discipline: {
    width: "47%",
    flexGrow: 1,
    padding: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#1e4d78",
    backgroundColor: "#04101d",
    overflow: "hidden",
    gap: 10,
    minHeight: 172,
  },
  stat: { color: C.text, fontSize: 24, fontWeight: "700" },
  quick: {
    flex: 1,
    minHeight: 105,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "#051322",
    gap: 8,
  },
  tiny: { fontSize: 9, color: C.muted },
  rankItem: { width: "18%", alignItems: "center", gap: 3 },
  rankName: { fontSize: 9, color: "#a4b7ca" },
  rankImage: { width: 44, height: 44 },
  atlasButton: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
    borderColor: C.border,
    backgroundColor: "#08172a",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  exerciseThumb: {
    width: 58,
    height: 64,
    borderRadius: 9,
    backgroundColor: "#0a2037",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1b3d60",
  },
  mediaFrame: {
    height: 210,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    overflow: "hidden",
    backgroundColor: "#020911",
  },
  subheading: { color: C.text, fontSize: 21, fontWeight: "700" },
  footer: {
    marginTop: 6,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: "#10283f",
    alignItems: "center",
    gap: 6,
  },
});
function Welcome({ navigation }: any) {
  return (
    <SafeAreaView
      style={[v.welcome, { width: "100%", maxWidth: 500, alignSelf: "center" }]}
    >
      <ImageBackground
        source={require("./assets/training-hero.jpg")}
        style={v.welcomeArt}
        imageStyle={{ opacity: 0.8, width: "100%", height: "100%" }}
      >
        <WelcomeShade />
      </ImageBackground>
      <Screen transparent>
        <View style={v.welcomeInner}>
          <Brand large />
          <View style={v.welcomeCopy}>
            <Text style={v.welcomeTitle}>
              Your Strength.{"\n"}Your Next Level.
            </Text>
            <Body style={{ fontSize: 14, color: "#b9cde1", maxWidth: 260 }}>
              Track your lifts. Build your discipline. Prove your progress.
            </Body>
            <View style={{ gap: 12, marginTop: 14 }}>
              <Button
                title="Get Started"
                onPress={() => navigation.replace("Main")}
              />
              <Button
                title="Sign In"
                secondary
                onPress={() => navigation.navigate("SignIn")}
              />
            </View>
            <Text style={[v.subtle, { textAlign: "center", marginTop: 3 }]}>
              Explore the app without an account.
            </Text>
            <Text style={[v.tagline, { marginTop: 22 }]}>
              Leve. Klase. Monte Wo.
            </Text>
          </View>
        </View>
      </Screen>
    </SafeAreaView>
  );
}
function RankLadder({ strip = false, onPress }: { strip?: boolean; onPress?: () => void }) {
  const items = Object.entries(rankNames).map(([id, name]) => (
    <View
      key={id}
      style={
        strip
          ? { minWidth: 64, flexGrow: 1, alignItems: "center", gap: 3 }
          : v.rankItem
      }
    >
      <Image source={rankArt[id]} style={v.rankImage} resizeMode="contain" />
      <Text style={v.rankName}>{name}</Text>
    </View>
  ));
  return (
    <Card>
      <View style={s.row}>
        <Text style={v.sectionTitle}>The climb has nine names.</Text>
        <Layers3 size={16} color={C.cyan} />
      </View>
      {strip ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator
          contentContainerStyle={{
            flexGrow: 1,
            gap: 8,
            paddingBottom: 8,
            justifyContent: "space-between",
          }}
        >
          {items}
        </ScrollView>
      ) : (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 7,
            justifyContent: "center",
          }}
        >
          {items}
        </View>
      )}
      <Text style={v.subtle}>
        Rank ladder only—not your achievements. Each discipline is independent.
      </Text>
      {onPress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See the nine ranks"
          onPress={onPress}
          style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Text style={{ color: C.cyan, fontWeight: "700", fontSize: 12 }}>
            See the nine ranks and the MONTE Standards
          </Text>
          <ArrowRight size={14} color={C.cyan} />
        </Pressable>
      )}
    </Card>
  );
}
const disciplineNameOf = (id: string) =>
  disciplines.find((d) => d.id === id)?.name || id;
const loadLabel = (p: LocalPerformance) =>
  `${p.data.load} ${p.data.unit} × ${p.data.reps}`;
// MONTE Climb Scale — the nine rank identities and the state of each discipline's MONTE Standard.
function Ranks({ navigation }: any) {
  const a = useApp();
  return (
    <Screen>
      <PageHeader
        eyebrow="MONTE CLIMB SCALE"
        title="Nine ranks. Every one earned."
        subtitle="Per discipline. No overall rank, no free Debitan, nothing from streaks or XP."
      />
      <Notice text="DRAFT — NOT OFFICIAL. The four MONTE Standards (draft-1) await approval. Until a standard is approved, no rank can be awarded here or on the website — the ladder below shows what will be earned, not what has been." />
      <Card>
        {(rankCatalog as any[]).map((r) => (
          <View
            key={r.id}
            accessibilityLabel={`Rank ${r.ordinal}: ${r.name}`}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Image source={rankArt[r.id]} style={{ width: 56, height: 56 }} resizeMode="contain" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[v.tiny, { color: r.color }]}>RANK {String(r.ordinal).padStart(2, "0")}</Text>
              <Text style={{ color: C.text, fontSize: 18, fontWeight: "800" }}>{r.name}</Text>
            </View>
            <View style={{ width: 6, height: 40, borderRadius: 3, backgroundColor: r.color }} />
          </View>
        ))}
        <Text style={v.subtle}>
          Debitan is earned too. Rank identities, not awarded achievements. Verification adds no bonus strength points.
        </Text>
      </Card>
      <NextStep
        compact
        next={a.nextAction}
        onPress={() => navigation.navigate("Main", nextActionRoute(a.nextAction))}
      />
      <Text style={v.sectionTitle}>Your four disciplines</Text>
      {disciplines.map((d) => {
        const rule = ruleFor(d.id) as any, model = modelFor(d.id);
        const best = heaviest(a.strength.performances, d.id);
        const card = a.me?.disciplines?.find((c: any) => c.discipline === d.id);
        const earned = card?.verified || card?.provisional;
        return (
          <Card key={d.id}>
            <View style={s.row}>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flex: 1 }}>
                <LiftGlyph id={d.id} size={30} />
                <Text style={s.heading}>{d.name}</Text>
              </View>
              <View style={v.pill}>
                <Text style={v.pillText}>
                  {earned?.rankId ? rankNames[earned.rankId] : "NO RANK YET"}
                </Text>
              </View>
            </View>
            <Body>
              {rule.title} · {rule.version} ·{" "}
              {model?.status === "approved" && rule.status === "approved"
                ? "approved"
                : "DRAFT — awaiting approval, thresholds not published"}
            </Body>
            {model?.requireVerifiedFrom && (
              <Body>
                Once approved: self-reported lifts earn Provisional ranks below{" "}
                {rankNames[model.requireVerifiedFrom]}; {rankNames[model.requireVerifiedFrom]} and above need MONTE Verified evidence review.
              </Body>
            )}
            <Body>
              {best
                ? `Heaviest logged on this device: ${loadLabel(best)} (${best.data.performedOn}). A log entry, not a rank.`
                : "Nothing logged on this device yet."}
            </Body>
            <Button
              title={"Open " + d.name}
              secondary
              onPress={() => navigation.navigate("Discipline", { id: d.id })}
            />
          </Card>
        );
      })}
      <Button title="Log a performance" onPress={() => navigation.navigate("Performance")} />
      <Text style={v.subtle}>
        Website reference: /strength-ranks/ and /methodology/ describe the same nine ranks and draft standards.
      </Text>
    </Screen>
  );
}
function Home({ navigation }: any) {
  const a = useApp();
  return (
    <Screen>
      <View style={v.topbar}>
        <Brand />
        <View style={{ flexDirection: "row", gap: 9 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notification status"
            style={v.iconButton}
            onPress={() => navigation.navigate("Notifications")}
          >
            <Bell size={18} color="#a2c8e9" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open account"
            style={v.iconButton}
            onPress={() => navigation.navigate("Account")}
          >
            <UserRound size={18} color={C.cyan} />
          </Pressable>
        </View>
      </View>
      <View style={{ gap: 5 }}>
        <Text style={v.greeting}>
          {a.me ? "Welcome back." : "Welcome to the climb."}
        </Text>
        <Text style={v.welcomeName}>Your strength. Your story.</Text>
        <Text style={{ fontSize: 12, color: "#8cc7ec" }}>
          Make the work count. One discipline at a time.
        </Text>
      </View>
      <NextStep
        next={a.nextAction}
        onPress={() => navigation.navigate("Main", nextActionRoute(a.nextAction))}
      />
      <Card style={{ padding: 0, borderColor: "#17558a", minHeight: 142 }}>
        <ImageBackground
          source={require("./assets/training-hero.jpg")}
          style={{
            position: "absolute",
            right: -5,
            top: -35,
            width: 180,
            height: 230,
          }}
          imageStyle={{ opacity: 0.46 }}
        />
        <View style={{ padding: 16, gap: 9, maxWidth: "72%" }}>
          <Label>YOUR NEXT CHAPTER</Label>
          <Text
            style={{
              color: C.text,
              fontSize: 21,
              lineHeight: 26,
              fontWeight: "800",
            }}
          >
            Show up. Lift.{"\n"}Leave a record.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start training"
            onPress={() => navigation.navigate("Train")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginTop: 5,
            }}
          >
            <View
              style={{
                width: 27,
                height: 27,
                borderRadius: 8,
                backgroundColor: "#087fff",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Plus size={18} color="white" />
            </View>
            <Text style={{ color: "#d3e9ff", fontWeight: "700", fontSize: 12 }}>
              Start a workout
            </Text>
            <ArrowRight size={15} color={C.cyan} />
          </Pressable>
        </View>
      </Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open workout pack library"
        onPress={() =>
          navigation.navigate("Library", { source: "pack", group: "all" })
        }
        style={[s.card, s.row, { padding: 13 }]}
      >
        <Image
          source={workoutPosters["back-squat"]}
          style={{ width: 47, height: 61, borderRadius: 8 }}
          resizeMode="cover"
        />
        <View style={{ flex: 1, gap: 3 }}>
          <Label>YOUR WORKOUT LIBRARY</Label>
          <Text style={v.sectionTitle}>
            {workoutLibrary.records.length} exercise animations
          </Text>
          <Text style={v.subtle}>
            8 categories · demo + loop · source packs
          </Text>
        </View>
        <ChevronRight size={20} color={C.cyan} />
      </Pressable>
      <View style={s.row}>
        <Text style={v.sectionTitle}>Your Discipline Ranks</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open the MONTE Climb Scale"
          onPress={() => navigation.navigate("Ranks")}
          style={[v.pill, { flexDirection: "row", alignItems: "center", gap: 4 }]}
        >
          <Mountain size={11} color={C.cyan} />
          <Text style={v.pillText}>THE NINE RANKS</Text>
        </Pressable>
      </View>
      <View style={s.grid}>
        {disciplines.map((d) => {
          const card = a.me?.disciplines?.find(
            (c: any) => c.discipline === d.id,
          );
          const approved = card?.modelApproved && card?.ruleApproved;
          const rank = approved ? card.verified || card.provisional : null;
          const perf =
            rank &&
            a.me.performances?.find((p: any) => p.id === rank.performanceId);
          const best = a.me ? null : heaviest(a.strength.performances, d.id);
          return (
            <Pressable
              key={d.id}
              accessibilityRole="button"
              accessibilityLabel={d.name + " discipline"}
              style={v.discipline}
              onPress={() => navigation.navigate("Discipline", { id: d.id })}
            >
              <Glow />
              <View
                style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
              >
                <LiftGlyph id={d.id} size={35} />
                <Text
                  style={{
                    color: C.text,
                    fontSize: 13,
                    fontWeight: "700",
                    flex: 1,
                  }}
                >
                  {d.name}
                </Text>
              </View>
              <View style={v.pill}>
                <Text style={v.pillText}>
                  {rank ? rankNames[rank.rankId] : "NO RANK YET"}
                </Text>
              </View>
              <Text style={{ fontSize: 21, fontWeight: "700", color: C.text }}>
                {perf
                  ? perf.data.load + " " + perf.data.unit
                  : best
                    ? best.data.load + " " + best.data.unit
                    : "—"}
              </Text>
              <Text style={v.subtle}>
                {rank?.status === "verified"
                  ? "MONTE Verified"
                  : rank
                    ? "Provisional · self-reported"
                    : best
                      ? "Logged · standards awaiting approval"
                      : "Tap to log a lift"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={v.subtle}>
        MONTE WO Strength Index™ · DRAFT — NOT OFFICIAL. No combined score or
        overall rank. Standards must be approved before any rank is awarded.
      </Text>
      <RankLadder strip onPress={() => navigation.navigate("Ranks")} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable
          style={v.quick}
          accessibilityRole="button"
          accessibilityLabel="Open muscle map"
          onPress={() => navigation.navigate("MuscleMap")}
        >
          <ScanLine color={C.cyan} size={23} />
          <Text style={v.sectionTitle}>Muscle map</Text>
          <Text style={v.subtle}>Find your next movement ↗</Text>
        </Pressable>
        <Pressable
          style={v.quick}
          accessibilityRole="button"
          accessibilityLabel="Log a performance"
          onPress={() => navigation.navigate("Performance")}
        >
          <ShieldCheck color={C.cyan} size={23} />
          <Text style={v.sectionTitle}>Log a performance</Text>
          <Text style={v.subtle}>Measure it. Keep the proof ↗</Text>
        </Pressable>
      </View>
      <Card>
        <View style={s.row}>
          <Text style={v.sectionTitle}>Your training, at a glance</Text>
          <History size={17} color={C.cyan} />
        </View>
        <View style={{ flexDirection: "row", gap: 15 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={v.stat}>{a.localReady ? a.localWorkouts.length : "—"}</Text>
            <Text style={v.subtle}>Sessions saved on this device</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={v.stat}>4</Text>
            <Text style={v.subtle}>Independent disciplines</Text>
          </View>
        </View>
      </Card>
      <WeekStrip
        todayIso={today()}
        dates={[
          ...a.localWorkouts.map((w) => w.performedOn),
          ...a.strength.performances.map((x) => x.data.performedOn),
        ]}
      />
      <View style={s.row}>
        <Text style={v.sectionTitle}>Health connections</Text>
        <Text style={v.subtle}>NOT CONNECTED</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          [Flame, "Calories"],
          [Timer, "Active minutes"],
          [Heart, "Heart rate"],
        ].map(([Icon, label]: any) => (
          <Card key={label} style={{ flex: 1, padding: 11, gap: 8 }}>
            <Icon size={18} color={C.muted} />
            <Text style={{ color: C.text, fontSize: 23 }}>—</Text>
            <Text style={v.tiny}>{label}</Text>
          </Card>
        ))}
      </View>
      <Pressable
        style={[s.card, s.row]}
        accessibilityRole="button"
        accessibilityLabel="Open nutrition guidance"
        onPress={() => navigation.navigate("Nutrition")}
      >
        <Utensils size={24} color={C.cyan} />
        <View style={{ flex: 1 }}>
          <Text style={v.sectionTitle}>Fuel your training</Text>
          <Body>Explore the existing nutrition tools.</Body>
        </View>
        <ChevronRight size={18} color={C.cyan} />
      </Pressable>
      {!a.me && (
        <View style={{ gap: 10 }}>
          <Button
            title="Sign in to sync your training"
            onPress={() => navigation.navigate("SignIn")}
          />
          <Text style={[v.subtle, { textAlign: "center" }]}>
            Everything above works on this device without an account · account sync requires pilot enrollment.
          </Text>
        </View>
      )}
      <View style={v.footer}>
        <Brand />
        <Text style={v.tagline}>MEASURE. PROVE. RANK. CLIMB.</Text>
      </View>
    </Screen>
  );
}
function MuscleMap({ navigation }: any) {
  const a = useApp(),
    [selected, setSelected] = useState<string | null>(null),
    [view, setView] = useState<BodyView>("f");
  const region = premiumMap.regions.find((r) => r.id === selected),
    group = a.exerciseCatalog.groups.find((g) => g.id === selected),
    count = a.exerciseCatalog.exercises.filter(
      (e) => e.group === selected,
    ).length;
  const select = (event: MuscleSelection) => {
    setSelected(event.muscle);
    if (Platform.OS === "web")
      window.dispatchEvent(new CustomEvent("muscleselect", { detail: event }));
  };
  const changeView = (id: string) => {
    setView(id === "back" ? "b" : "f");
    setSelected(null);
  };
  return (
    <Screen wide>
      <View style={s.row}>
        <View style={{ flex: 1, gap: 4 }}>
          <Label>EXPLORE YOUR MOVEMENT</Label>
          <Title>Muscle map</Title>
          <Body>Choose a region. Find your next movement.</Body>
        </View>
        <View style={v.pill}>
          <Text style={v.pillText}>VISUAL PREVIEW</Text>
        </View>
      </View>
      <View style={{ alignItems: "center" }}>
        <Chips
          items={[
            { id: "front", name: "Front view" },
            { id: "back", name: "Back view" },
          ]}
          value={view === "f" ? "front" : "back"}
          onChange={changeView}
        />
      </View>
      <Card style={{ padding: 14, borderRadius: 20, borderColor: "#214a78" }}>
        <PremiumMuscleMap
          view={view}
          selected={region && region.paths[view] ? region.id : null}
          onSelect={select}
        />
      </Card>
      <Card>
        <View style={s.row}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityLiveRegion="polite" style={v.subheading}>
              {group?.name || "Select a muscle region"}
            </Text>
            <Text style={v.subtle}>
              {selected
                ? count + " exercises in the current catalog"
                : "Tap the avatar or a region card to begin."}
            </Text>
            {region && (
              <Text style={{ fontSize: 11, color: region.color }}>
                Example palette: {rankNames[region.tierId]} · not an earned rank
              </Text>
            )}
          </View>
          <Button
            title="Explore →"
            disabled={!selected}
            onPress={() =>
              navigation.popTo("Main", {
                screen: "Library",
                params: { group: selected, source: "all" },
              })
            }
          />
        </View>
      </Card>
      <Text style={v.sectionTitle}>All exercise groups</Text>
      <Chips
        items={a.exerciseCatalog.groups}
        value={selected || ""}
        onChange={(id) => {
          if (id === "back") setView("b");
          else if (id === "chest") setView("f");
          setSelected(id);
          if (["arms", "legs", "core", "chest", "back"].includes(id)) {
            const nextView = id === "back" ? "b" : id === "chest" ? "f" : view;
            if (Platform.OS === "web")
              window.dispatchEvent(
                new CustomEvent("muscleselect", {
                  detail: selectionFor(id as MuscleRegion, nextView),
                }),
              );
          }
        }}
      />
      <Notice text="Example tiers from the premium design—not your achievements. Muscle regions do not award ranks. Your four Discipline Ranks still require qualifying performances under approved standards." />
      <RankLadder strip />
      <Text style={[v.tagline, { marginBottom: 8 }]}>
        9 RANKS · 5 MUSCLE REGIONS · 4 DISCIPLINES
      </Text>
      <Text style={v.subtle}>
        Imported SVG targets from main · {premiumMap.source.commit.slice(0, 7)}.
        Schematic navigation artwork, not exercise-form instruction.
      </Text>
    </Screen>
  );
}
function Notifications() {
  return (
    <Screen>
      <PageHeader eyebrow="NOTIFICATIONS" title="A quieter kind of focus." />
      <Card>
        <Bell size={32} color={C.cyan} />
        <Text style={v.subheading}>No notification service connected.</Text>
        <Body>
          No invented activity, achievements or social notifications. Your
          actual training record stays in History.
        </Body>
      </Card>
    </Screen>
  );
}
function Nutrition() {
  return (
    <Screen>
      <PageHeader
        eyebrow="FUEL YOUR TRAINING"
        title="Make room for recovery."
        subtitle="Existing educational tools. No invented daily totals."
      />
      {[
        ["protein", "Protein target"],
        ["tdee", "Daily energy estimate"],
        ["macros", "Macro planning"],
      ].map(([id, name]) => (
        <Pressable
          key={id}
          style={[s.card, s.row]}
          accessibilityRole="button"
          accessibilityLabel={"Open " + name}
          onPress={() => legal("/tools/" + id + "/")}
        >
          <Utensils size={23} color={C.cyan} />
          <View style={{ flex: 1 }}>
            <Text style={v.sectionTitle}>{name}</Text>
            <Body>Open the existing website calculator</Body>
          </View>
          <ArrowUpRight size={20} color={C.cyan} />
        </Pressable>
      ))}
      <Card>
        <ScanLine size={30} color={C.muted} />
        <Text style={v.subheading}>Food scan</Text>
        <Body>
          Not connected. Camera-based food recognition and a synced food diary
          are not available in this build. No macros are guessed from a photo.
        </Body>
      </Card>
    </Screen>
  );
}
function SignIn({ navigation }: any) {
  const a = useApp(),
    op = useOperation();
  return (
    <Screen>
      <View style={{ alignItems: "center", paddingVertical: 22 }}>
        <Brand large />
      </View>
      <PageHeader
        eyebrow="ONE ACCOUNT. EVERY PLATFORM."
        title="Your next chapter starts here."
        subtitle="Keep your training and performance history together."
      />
      <Card>
        <View style={s.row}>
          <LockKeyhole size={25} color={C.cyan} />
          <View style={{ flex: 1 }}>
            <Text style={v.sectionTitle}>Secure account access</Text>
            <Text style={v.subtle}>
              Your password stays with your identity provider.
            </Text>
          </View>
        </View>
        <Button
          title="Continue to secure sign-in"
          busy={op.busy}
          disabled={!a.available}
          onPress={() =>
            op.run(async () => {
              await signIn();
              await a.refresh();
              navigation.replace("Main");
            })
          }
        />
        <Text style={v.subtle}>
          Opens your system browser. This pilot uses the existing enrolled
          accounts; public Google/Apple signup is not configured.
        </Text>
      </Card>
      <Notice text={a.status} />
      <Button
        title="Check connection again"
        secondary
        busy={a.loading}
        onPress={a.refresh}
      />
      <Button title="Website connection status" secondary onPress={() => legal("/app/#app-connections")} />
      <Text style={v.subtle}>Shared API: {API_BASE}. Device-only history is not automatically uploaded or merged into an account.</Text>
      {op.message && <Notice text={op.message} error />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Explore the app without an account"
        onPress={() => navigation.replace("Main")}
        style={{ padding: 13, alignItems: "center" }}
      >
        <Text style={s.link}>Explore the app first →</Text>
      </Pressable>
      <View style={v.footer}>
        <Text style={v.subtle}>Need pilot access?</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Email for pilot access"
          onPress={() =>
            Linking.openURL(
              "mailto:Montewo@vitaflexbusinessgroup.com?subject=MONTE%20WO%20pilot%20access",
            )
          }
        >
          <Text style={s.link}>Contact VitaFlex Business Group</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

// Train tab host: the live-session screen (v2) plus the post-session debrief. Kept small and separate so the
// legacy Train screen stays available for account sync and performance submission until it is migrated.
function LiveTrainHost({ navigation }: any) {
  const a = useApp();
  const [summary, setSummary] = useState<any>(null);
  const nameOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of a.trainingCatalog.exercises) map.set(e.id, e.name);
    return (id: string) => map.get(id) || id;
  }, [a.trainingCatalog]);
  if (summary) {
    return (
      <Debrief
        summary={summary}
        nameOf={nameOf}
        syncNote={
          !a.me
            ? "Saved on this device. Sign in to copy it to your account when you are ready — nothing is uploaded automatically."
            : a.live.queue.pending
              ? `Saved on this device · ${a.live.queue.pending} workout${a.live.queue.pending === 1 ? "" : "s"} waiting to sync.`
              : "Saved on this device and synced to your account."
        }
        onDone={() => { setSummary(null); navigation.navigate("Home"); }}
        onTrainAgain={() => setSummary(null)}
      />
    );
  }
  return (
    <LiveTrain
      api={a.live}
      onSave={async (workout: any) => {
        await a.saveLocal(workout);
        if (a.me && a.available) {
          try { await a.live.sync(); } catch { /* stays queued; the device copy is safe */ }
        }
      }}
      onFinish={(s: any) => setSummary(s)}
      onOpenLibrary={() => navigation.navigate("Library", { source: "pack", group: "all" })}
    />
  );
}
function HomeHost({ navigation }: any) {
  const a = useApp();
  const api = useMemo(
    () => ({
      nextAction: a.nextAction,
      localWorkouts: a.localWorkouts,
      me: a.me,
      queue: a.live.queue,
      profile: a.me ? a.me.profile?.data : a.strength.profile,
      disciplines,
      performances: a.strength.performances
        .map((p) => ({ discipline: p.data.discipline, kg: Number(p.data.load) * (p.data.unit === "lb" ? 0.45359237 : 1), performedOn: p.data.performedOn }))
        .filter((p) => Number.isFinite(p.kg)),
      performanceDates: a.strength.performances.map((p) => p.data.performedOn),
      libraryCount: a.trainingCatalog.exercises.length,
    }),
    [a.nextAction, a.localWorkouts, a.me, a.live.queue, a.strength.profile, a.strength.performances, a.trainingCatalog],
  );
  return <HomeV2 api={api} navigation={navigation} />;
}
function TrendsHost({ navigation }: any) {
  const a = useApp();
  const nameOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of a.trainingCatalog.exercises) map.set(e.id, e.name);
    for (const e of a.exerciseCatalog.exercises) map.set(e.id, e.name);
    return (id: string) => map.get(id) || id;
  }, [a.trainingCatalog, a.exerciseCatalog]);
  return <Trends api={{ history: a.localWorkouts }} nameOf={nameOf} onTrain={() => navigation.navigate("Train")} />;
}
function Train({ navigation }: any) {
  const a = useApp(),
    op = useOperation();
  // An optional external media manifest is browsing-only; saving uses the
  // canonical backend exercise IDs, not unregistered third-party records.
  const catalog = process.env.EXPO_PUBLIC_EXERCISE_CATALOG_URL
    ? bundledCatalog
    : a.trainingCatalog;
  const [id, setId] = useState(() => Crypto.randomUUID()),
    [title, setTitle] = useState("Training session"),
    [date, setDate] = useState(today()),
    [selected, setSelected] = useState("bench-press"),
    [load, setLoad] = useState(""),
    [reps, setReps] = useState(""),
    [unit, setUnit] = useState<"kg" | "lb">("kg"),
    [entries, setEntries] = useState<Workout["exercises"]>([]),
    [search, setSearch] = useState(""),
    [restUntil, setRestUntil] = useState(0),
    [restLeft, setRestLeft] = useState(0);
  // Previous performance for the selected exercise, read from this device's saved sessions (minimal-tap
  // recording: the athlete should never have to remember last week's weight for the exercise in front of them).
  const previous = useMemo(() => {
    for (const w of a.localWorkouts) {
      const found = w.exercises.find((e) => e.exerciseId === selected);
      if (found?.sets.length) return { performedOn: w.performedOn, sets: found.sets };
    }
    return null;
  }, [a.localWorkouts, selected]);
  // Beeps are not shipped; the rest timer is visual and can be cleared at any time.
  useEffect(() => {
    if (!restUntil) return;
    const tick = () => setRestLeft(Math.max(0, Math.ceil((restUntil - Date.now()) / 1000)));
    tick();
    const h = setInterval(tick, 500);
    return () => clearInterval(h);
  }, [restUntil]);
  useEffect(() => {
    if (restUntil && restLeft === 0) setRestUntil(0);
  }, [restLeft, restUntil]);
  function payload(): Workout {
    return validateWorkout({id, title, performedOn: date, exercises: entries},
      new Set(catalog.exercises.map(e => e.id)), today());
  }
  function resetSession() {
    setEntries([]);
    setId(Crypto.randomUUID());
    setLoad(""); setReps(""); setDate(today());
  }
  function add() {
    if (op.busy) return;
    try {
      if (!/^\d+$/.test(reps)) throw Error("Enter 1–1000 whole repetitions.");
      const set = validateSet({load, reps: Number(reps), unit});
      const found = entries.find(e => e.exerciseId === selected);
      if (found && found.sets.length >= 20) throw Error("Maximum 20 sets per exercise. Finish this workout before adding more.");
      if (!found && entries.length >= 30) throw Error("Maximum 30 exercises per workout.");
      setEntries(previous => {
        const next = previous.map(e => ({...e, sets: [...e.sets]}));
        const existing = next.find(e => e.exerciseId === selected);
        if (existing) existing.sets.push(set);
        else next.push({exerciseId: selected, sets: [set]});
        return next;
      });
      setRestUntil(Date.now() + 90_000);
      op.setMessage("Set added · rest 1:30. Tap the timer to clear it early.");
    } catch (error) { op.setMessage(errorMessage(error)); }
  }
  return (
    <Screen>
      <PageHeader
        eyebrow="TRAINING LOG"
        title="Every set counts."
        subtitle="Workout volume is a training record—not a rank qualification."
      />
      <Notice text="Finish and save to keep this workout on this device. Unfinished sets are not persisted. Device history is not account-synced or encrypted by MONTE WO; anyone using this device can view it. Uninstalling the app or clearing browser storage can erase it." />
      <Notice text={a.localStatus} />
<View style={{gap: 14}} pointerEvents={op.busy ? "none" : "auto"} accessibilityElementsHidden={op.busy} importantForAccessibility={op.busy ? "no-hide-descendants" : "auto"}>
      <Card>
        <Field editable={!op.busy} label="Session name" value={title} onChange={setTitle} />
        <Field editable={!op.busy} label="Date · YYYY-MM-DD" value={date} onChange={setDate} />
        <Field editable={!op.busy} label="Find an exercise" value={search} onChange={setSearch} />
        <Chips
          items={catalog.exercises
            .filter((e) => e.name.toLowerCase().includes(search.toLowerCase()))
            .map((e) => ({ id: e.id, name: e.name }))}
          value={selected}
          onChange={setSelected}
        />
        <Chips
          items={[
            { id: "kg", name: "kg" },
            { id: "lb", name: "lb" },
          ]}
          value={unit}
          onChange={(v) => setUnit(v as "kg" | "lb")}
        />
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Field editable={!op.busy}
              label={"Load · " + unit}
              value={load}
              onChange={setLoad}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field editable={!op.busy}
              label="Repetitions"
              value={reps}
              onChange={setReps}
              keyboardType="number-pad"
            />
          </View>
        </View>
        {previous && (
          <View style={v.prevBox}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={v.tiny}>LAST TIME · {previous.performedOn}</Text>
              <Text style={{ color: C.text, fontSize: 13, fontWeight: "600" }}>
                {previous.sets
                  .slice(0, 3)
                  .map((x) => `${x.load}${x.unit}×${x.reps}`)
                  .join("  ·  ")}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use the last set values"
              onPress={() => {
                const last = previous.sets[previous.sets.length - 1];
                setLoad(last.load);
                setReps(String(last.reps));
                setUnit(last.unit);
                op.setMessage("Prefilled from your last saved set. Adjust, then add.");
              }}
              style={v.prevUse}
            >
              <Text style={{ color: C.cyan, fontWeight: "700", fontSize: 11 }}>USE</Text>
            </Pressable>
          </View>
        )}
        <Button title="Add set" secondary onPress={add} />
        {restLeft > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Rest timer, ${restLeft} seconds left. Tap to clear.`}
            onPress={() => setRestUntil(0)}
            style={v.rest}
          >
            <Timer size={15} color={C.cyan} />
            <Text style={{ color: C.text, fontWeight: "700", fontSize: 13 }}>
              Rest · {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}
            </Text>
            <Text style={v.tiny}>tap to clear</Text>
          </Pressable>
        )}
      </Card>
      {entries.map((e) => (
        <Card key={e.exerciseId}>
          <View style={s.row}>
            <Text style={[s.heading, { flex: 1 }]}>
              {catalog.exercises.find((x) => x.id === e.exerciseId)?.name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Repeat the last set of " + (catalog.exercises.find((x) => x.id === e.exerciseId)?.name || "this exercise")}
              disabled={op.busy}
              onPress={() => {
                const last = e.sets[e.sets.length - 1];
                try {
                  const set = validateSet({ load: last.load, reps: last.reps, unit: last.unit });
                  if (e.sets.length >= 20) throw Error("Maximum 20 sets per exercise.");
                  setEntries((prev) =>
                    prev.map((x) => x.exerciseId === e.exerciseId ? { ...x, sets: [...x.sets, set] } : x),
                  );
                  setRestUntil(Date.now() + 90_000);
                  op.setMessage("Repeated the last set verbatim. Rest 1:30.");
                } catch (error) { op.setMessage(errorMessage(error)); }
              }}
            >
              <Text style={{ color: C.cyan, fontWeight: "700", fontSize: 12 }}>+ Same set</Text>
            </Pressable>
          </View>
          {e.sets.map((set, i) => (
            <View key={i} style={s.row}>
              <Body>
                Set {i + 1}: {set.load} {set.unit} × {set.reps}
              </Body>
              <Pressable
                disabled={op.busy}
                accessibilityRole="button"
                accessibilityLabel={"Remove set " + (i + 1)}
                onPress={() =>
                  setEntries((prev) =>
                    prev
                      .map((x) =>
                        x.exerciseId === e.exerciseId
                          ? { ...x, sets: x.sets.filter((_, n) => n !== i) }
                          : x,
                      )
                      .filter((x) => x.sets.length),
                  )
                }
              >
                <Text style={{ color: C.red }}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </Card>
      ))}

</View>
      <Body>Session volume: {volumeLabel({id, title, performedOn: date, exercises: entries})}</Body>
      {op.message && <Notice text={op.message} />}
      <Button
        title="Finish & save on device"
        busy={op.busy}
        disabled={!a.localReady || !entries.length}
        onPress={() => op.run(async () => {
          await a.saveLocal(payload());
          resetSession();
          op.setMessage("Workout saved on this device. Reopen the app and check History → On this device. No account sync or rank was awarded.");
        })}
      />
      {!a.localReady && <Button title="Retry device storage" secondary onPress={() => op.run(a.refreshLocal)} />}
      <Button title="View saved workouts" secondary onPress={() => navigation.navigate("History")} />
      <Button
        title="Save workout to account"
        secondary
        busy={op.busy}
        disabled={!a.me || !a.available || !entries.length}
        onPress={() => op.run(async () => {
          await saveAccountWorkout(payload(), new Set(catalog.exercises.map(e => e.id)), getSessionRevision());
          resetSession();
          await a.refresh();
          op.setMessage("Workout saved to your account. It was not copied into device history. No rank was awarded.");
        })}
      />
      {!a.me && <Button title="Sign in for account sync" secondary onPress={() => navigation.navigate("SignIn")} />}
      <Button
        title="Submit a discipline performance"
        secondary
        onPress={() => navigation.navigate("Performance")}
      />
    </Screen>
  );
}
function Library({ navigation, route }: any) {
  const a = useApp(),
    catalog = a.exerciseCatalog,
    op = useOperation();
  const [query, setQuery] = useState(""),
    [group, setGroup] = useState(route.params?.group || "all"),
    [source, setSource] = useState(route.params?.source || "all"),
    [equipment, setEquipment] = useState("all"),
    [sort, setSort] = useState<LibraryFilters["sort"]>("az"),
    [equipmentOpen, setEquipmentOpen] = useState(false);
  useEffect(() => {
    if (route.params?.group) setGroup(route.params.group);
    setSource(route.params?.source || "all");
  }, [route.params?.group, route.params?.source]);
  const index = useMemo(() => indexLibrary(catalog.exercises), [catalog]);
  const rows = useMemo(
    () => filterLibrary(index, { query, group, source, equipment, sort }),
    [index, query, group, source, equipment, sort],
  );
  const packCount = catalog.exercises.filter((e) => e.pack).length,
    guideCount = catalog.exercises.filter((e) => e.steps.length).length,
    overlapCount = catalog.exercises.filter(
      (e) => e.pack && e.steps.length,
    ).length;
  const reset = () => {
    setQuery("");
    setGroup("all");
    setSource("all");
    setEquipment("all");
    setSort("az");
    setEquipmentOpen(false);
  };
  const filtered =
    !!query ||
    group !== "all" ||
    source !== "all" ||
    equipment !== "all" ||
    sort !== "az";
  return (
    <Screen wide>
      <View style={s.row}>
        <View style={{ flex: 1, gap: 4 }}>
          <Label>MOVEMENT LIBRARY / MAIN</Label>
          <Title>Find your next lift.</Title>
          <Text style={v.subtle}>
            Explore the movement. Choose your next session.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open muscle map"
          style={v.iconButton}
          onPress={() => navigation.navigate("MuscleMap")}
        >
          <ScanLine size={21} color={C.cyan} />
        </Pressable>
      </View>
      <Card style={{ padding: 14 }}>
        <View style={s.row}>
          <View>
            <Text style={v.sectionTitle}>
              {catalog.exercises.length} exercises · {catalog.groups.length}{" "}
              groups
            </Text>
            <Text style={v.subtle}>
              {packCount} pack animations · {guideCount} written guides
            </Text>
          </View>
          <BookOpen color={C.cyan} size={24} />
        </View>
        <Text style={v.subtle}>
          {overlapCount} guides share a pack exercise. Duplicates are counted
          once.
        </Text>
      </Card>
      <View style={{ gap: 8 }}>
        <Field
          label="Search exercises or muscles"
          value={query}
          onChange={setQuery}
        />
        <Chips
          items={[
            { id: "all", name: "All sources" },
            { id: "pack", name: "Pack animations" },
            { id: "guides", name: "Written guides" },
          ]}
          value={source}
          onChange={setSource}
        />
        <Chips
          items={[{ id: "all", name: "All" }, ...catalog.groups]}
          value={group}
          onChange={setGroup}
        />
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Equipment filter"
            accessibilityState={{ expanded: equipmentOpen }}
            onPress={() => setEquipmentOpen(!equipmentOpen)}
            style={s.chip}
          >
            <Text style={s.chipText}>
              Equipment ·{" "}
              {equipment === "all"
                ? "Any"
                : equipmentGroups.find((e) => e.id === equipment)?.name}{" "}
              {equipmentOpen ? "−" : "+"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Sort " + (sort === "az" ? "Z to A" : "A to Z")}
            onPress={() => setSort(sort === "az" ? "za" : "az")}
            style={s.chip}
          >
            <Text style={s.chipText}>{sort === "az" ? "A → Z" : "Z → A"}</Text>
          </Pressable>
          {filtered && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset filters"
              onPress={reset}
              style={[s.chip, { borderColor: "#375d7c" }]}
            >
              <Text style={[s.chipText, { color: C.cyan }]}>Reset filters</Text>
            </Pressable>
          )}
        </View>
        {equipmentOpen && (
          <Chips
            items={equipmentGroups}
            value={equipment}
            onChange={setEquipment}
          />
        )}
      </View>
      <View style={s.row}>
        <Text accessibilityLiveRegion="polite" style={v.subtle}>
          {rows.length} matching exercises
        </Text>
        <Text style={v.subtle}>TAP A CARD TO EXPLORE</Text>
      </View>
      <ExerciseGrid
        exercises={rows}
        onOpen={(id) => navigation.navigate("Exercise", { id })}
        apiBase={API_BASE}
      />
      {!rows.length && (
        <Card>
          <Text style={v.sectionTitle}>No matching movements.</Text>
          <Body>
            Try a shorter search or reset the muscle, source and equipment
            filters.
          </Body>
          <Button title="Clear search and filters" secondary onPress={reset} />
        </Card>
      )}
      <Card>
        <Text style={v.sectionTitle}>Source pack inventory</Text>
        <Body>
          67 manifest rows → 57 unique exercises. The 10 repeated entries have
          identical metadata and media. Animations are source-pack previews;
          exercise-form and usage-rights review is not implied.
        </Body>
        <Text style={v.subtle}>
          Pinned GitHub source: {workoutLibrary.source.commit.slice(0, 7)}.{" "}
          {packPreviewOrigin
            ? "Media served by this local preview."
            : "Media streams from the pinned public GitHub files."}{" "}
          R2 has not been populated.
        </Text>
        <Button
          title="Refresh shared catalog"
          secondary
          busy={op.busy}
          onPress={() => op.run(a.refreshCatalog)}
        />
        <Text style={v.subtle}>
          {a.catalogStatus}. New pack-only IDs remain browsing-only until
          registered with the shared workout backend.
        </Text>
      </Card>
    </Screen>
  );
}
function PublicExerciseVideo({
  uri,
  loop = false,
  large = false,
}: {
  uri: string;
  loop?: boolean;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const player = useVideoPlayer(uri, (p) => {
    p.loop = loop;
  });
  useEffect(() => {
    const subscription = player.addListener("statusChange", (event) => {
      if (event.status === "error") setFailed(true);
    });
    return () => subscription.remove();
  }, [player]);
  return failed ? (
    <Notice text="Video could not load. The source metadata and any available written guide remain below." />
  ) : (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      style={{
        width: "100%",
        height: large ? 360 : 220,
        position: "relative",
        zIndex: 1,
      }}
    />
  );
}
function PackAnimation({ pack }: { pack: PackRecord }) {
  const [kind, setKind] = useState<"poster" | "demo" | "loop">("poster");
  const m = pack.manifest;
  return (
    <Card style={{ padding: 12 }}>
      <View style={s.row}>
        <Label>SOURCE PACK ANIMATION</Label>
        <Text style={v.subtle}>720 × 936 · {m.fps} fps</Text>
      </View>
      {kind === "poster" ? (
        <Image
          source={workoutPosters[m.id]}
          accessibilityLabel={m.name_en + " animation poster"}
          style={{ width: "100%", height: 320, borderRadius: 9 }}
          resizeMode="contain"
        />
      ) : (
        <PublicExerciseVideo
          key={kind}
          uri={packMediaUri(pack, kind, packPreviewOrigin)}
          loop={kind === "loop"}
          large
        />
      )}
      <Chips
        items={[
          { id: "poster", name: "Poster" },
          { id: "demo", name: "Demo · " + m.demo_duration_s + "s" },
          { id: "loop", name: "Loop · " + m.loop_duration_s + "s" },
        ]}
        value={kind}
        onChange={(id) => setKind(id as any)}
      />
      <Text style={v.subtle}>
        Illustrated movement preview—not a form-verified coaching demonstration.
        Source pack: {pack.packages.join(" / ")}.
      </Text>
    </Card>
  );
}
function Exercise({ route }: any) {
  const a = useApp(),
    e = a.exerciseCatalog.exercises.find((e) => e.id === route.params.id);
  const [failed, setFailed] = useState(false);
  if (!e)
    return (
      <Screen>
        <Notice text="Exercise not found." error />
      </Screen>
    );
  const uri = mediaUri(e, API_BASE),
    registered = a.trainingCatalog.exercises.some((x) => x.id === e.id);
  return (
    <Screen>
      <PageHeader
        eyebrow={e.equipment.toUpperCase()}
        title={e.name}
        subtitle={e.muscles.join(" · ")}
      />
      {e.pack ? (
        <PackAnimation pack={e.pack} />
      ) : uri && !failed ? (
        <View style={v.mediaFrame}>
          {e.media?.type === "video" ? (
            <PublicExerciseVideo uri={uri} />
          ) : (
            <Image
              source={{ uri }}
              resizeMode="contain"
              style={{ width: "100%", height: "100%" }}
              onError={() => setFailed(true)}
            />
          )}
        </View>
      ) : (
        <Card style={{ alignItems: "center", paddingVertical: 20 }}>
          <LiftGlyph
            id={
              e.group === "chest"
                ? "bench"
                : e.group === "legs"
                  ? "squat"
                  : e.group === "arms"
                    ? "curl"
                    : "deadlift"
            }
            size={74}
          />
          <Text style={v.subtle}>
            {failed
              ? "Demonstration could not load."
              : "Written guide · demonstration not linked"}
          </Text>
          <Text style={v.tiny}>Icon is not a form demonstration.</Text>
        </Card>
      )}
      {e.pack && (
        <Card>
          <Label>EXERCISE METADATA</Label>
          <Body>
            Category: {e.pack.manifest.category} · Equipment:{" "}
            {e.pack.manifest.equipment}
          </Body>
          <Body>
            Primary muscles: {e.pack.manifest.primary_muscles.join(", ")}
          </Body>
          {e.pack.manifest.secondary_muscles.length > 0 && (
            <Body>
              Secondary muscles: {e.pack.manifest.secondary_muscles.join(", ")}
            </Body>
          )}
          <Text style={v.subtle}>
            Haitian Creole exercise name: awaiting native-speaker review. This
            library entry never awards a Discipline Rank.
          </Text>
        </Card>
      )}
      {e.steps.length > 0 ? (
        <>
          <Card>
            <Label>HOW TO APPROACH IT</Label>
            {e.steps.map((step, i) => (
              <View key={i} style={{ flexDirection: "row", gap: 12 }}>
                <View
                  style={{
                    height: 24,
                    width: 24,
                    borderRadius: 7,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#0b2b49",
                  }}
                >
                  <Text
                    style={{ color: C.cyan, fontSize: 11, fontWeight: "700" }}
                  >
                    {i + 1}
                  </Text>
                </View>
                <Body style={{ flex: 1 }}>{step}</Body>
              </View>
            ))}
          </Card>
          <Card>
            <Label>KEEP IN MIND</Label>
            <Body>{e.cue}</Body>
          </Card>
          <Card>
            <Label>MAKE IT MORE MANAGEABLE</Label>
            <Body>{e.easier}</Body>
          </Card>
          <Notice text={e.safety} />
        </>
      ) : (
        <Notice text="This pack supplies movement metadata and animation, not written technique or safety instructions. Those instructions still need review; none have been fabricated." />
      )}
      {!registered && (
        <Notice text="Browse-only exercise: its ID is not registered in the current shared workout backend. Saving it to a workout is not enabled. No database import has been run." />
      )}
    </Screen>
  );
}
function HistoryScreen({ navigation }: any) {
  const catalog = useApp().exerciseCatalog;
  const a = useApp(),
    op = useOperation(),
    [tab, setTab] = useState("device");
  return (
    <Screen>
      <PageHeader eyebrow="YOUR RECORD" title="History, with context." />
      <Chips
        items={[
          { id: "device", name: "On this device" },
          { id: "workouts", name: "Account workouts" },
          { id: "performances", name: "Performances" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "device" ? (
        <>
          <Notice text={a.localStatus} />
          <Body>Device-only history is shared by people using this installation. It stays separate from signed-in accounts, is not encrypted by MONTE WO, and never awards ranks. Deleting here does not delete account workouts.</Body>
          <Button title="Refresh device history" secondary busy={op.busy} onPress={() => op.run(a.refreshLocal)} />
          {!a.me && <Button title="Sign in to copy a workout" secondary onPress={() => navigation.navigate("SignIn")} />}
          {a.localReady && !a.localWorkouts.length && <Notice text="No workouts saved on this device yet. Finish a session in Train to start your history." />}
          {a.localWorkouts.map(w => (
            <Card key={w.id}>
              <Label>DEVICE COPY · NO AUTO-SYNC</Label>
              <Text style={s.heading}>{w.title}</Text>
              <Body>{w.performedOn} · {workoutSummary(w)}</Body>
              <Body>{volumeLabel(w)}</Body>
              {w.exercises.map(e => <Body key={e.exerciseId}>
                {catalog.exercises.find(x => x.id === e.exerciseId)?.name || e.exerciseId}: {e.sets.map(set => `${set.load} ${set.unit} × ${set.reps}`).join(" · ")}
              </Body>)}
              <Body>Workout ID: {w.id}</Body>
              <Button title="Save a copy to account" secondary busy={op.busy} disabled={!a.me || !a.available}
                onPress={() => {
                  const revision = getSessionRevision();
                  confirm("Save this workout to your account?",
                    `Send this one workout to account ${a.me?.actor?.id || "currently signed in"} at ${API_BASE}? The device copy stays here. No other device workouts will be uploaded and no rank will be awarded.`,
                    () => op.run(async () => {
                      await saveAccountWorkout(w, new Set(a.trainingCatalog.exercises.map(e => e.id)), revision);
                      await a.refresh();
                      op.setMessage("Account copy confirmed. The device record was kept. Refresh website account history using the same identity and API origin to compare. No rank was awarded.");
                    }));
                }} />
              <Button title="Delete device workout" danger secondary busy={op.busy}
                onPress={() => confirm("Delete this device workout?", "Removes it from local history and its recovery copy. Cloud account records are not changed.",
                  () => op.run(async () => { await a.deleteLocal(w.id); }))} />
            </Card>
          ))}
        </>
      ) : !a.me && tab === "performances" ? (
        <>
          <Notice text={a.strengthStatus} />
          <Body>Performances logged on this device, assessed by the shared MONTE WO engine. With draft standards no rank is awarded; records are kept so the history is transparent when a standard is approved.</Body>
          {a.strengthReady && !a.strength.performances.length && (
            <Notice text="No performances logged on this device yet. Use Home → Log a performance." />
          )}
          {a.strength.performances.map((p) => (
            <Card key={p.id}>
              <Label>{disciplineNameOf(p.data.discipline)} · DEVICE RECORD</Label>
              <Text style={s.heading}>{loadLabel(p)}</Text>
              <Body>
                {p.data.performedOn} · {p.data.resultType === "tested" ? "Tested single" : "Estimated 1RM"} · bodyweight {p.data.bodyweight} {p.data.bodyweightUnit}
              </Body>
              <Body>{p.assessment.explanation}</Body>
              <Text style={s.small}>{p.assessment.rulebookId} · {p.assessment.modelId} · status: {p.assessment.status}</Text>
              <Button
                title="Delete device record"
                danger
                secondary
                busy={op.busy}
                onPress={() =>
                  confirm("Delete this device performance?", "Removes it from this device. No account record is changed.", () =>
                    op.run(async () => {
                      await a.removePerformanceLocal(p.id);
                    }))
                }
              />
            </Card>
          ))}
          <Button title="Log a performance" onPress={() => navigation.navigate("Performance")} />
        </>
      ) : !a.me ? (
        <SignInCard navigation={navigation} />
      ) : tab === "workouts" ? (
        <>
          <Body>Account: {a.me.actor?.id || "Signed in"} · API: {API_BASE}</Body>
          <Body>These are account records, separate from device history. Use the same identity and API origin on the website. No automatic upload is performed.</Body>
          <Button title="Refresh account workouts" secondary busy={a.loading || op.busy} onPress={() => op.run(a.refresh)} />
          {!a.workouts.length && (
            <Notice text="No workouts saved yet. Your next session starts the record." />
          )}
          {a.workouts.map((w) => (
            <Card key={w.id}>
              <View style={s.row}>
                <Text style={s.heading}>{w.title}</Text>
                <Text style={s.small}>{w.performedOn}</Text>
              </View>
              <Body>{workoutSummary(w)}</Body>
              <Body>Workout ID: {w.id}</Body>
              {w.exercises.map((e) => (
                <Body key={e.exerciseId}>
                  {catalog.exercises.find((x) => x.id === e.exerciseId)?.name}:{" "}
                  {e.sets
                    .map((s) => `${s.load} ${s.unit} × ${s.reps}`)
                    .join(" · ")}
                </Body>
              ))}
              <Button
                title="Delete workout"
                danger
                secondary
                onPress={() =>
                  confirm(
                    "Delete this workout?",
                    "This does not erase separately submitted performance or review history.",
                    () =>
                      op.run(async () => {
                        await request("/workouts/" + w.id, {
                          method: "DELETE",
                        });
                        await a.refresh();
                      }),
                  )
                }
              />
            </Card>
          ))}
          {a.next && (
            <Button
              title="Load older workouts"
              secondary
              busy={op.busy}
              onPress={() => op.run(a.loadMore)}
            />
          )}
        </>
      ) : (
        <>
          {!a.me.performances?.length && (
            <Notice text="No performances submitted. Draft standards cannot grant official ranks." />
          )}
          {a.me.performances?.map((p: any) => (
            <Card key={p.id}>
              <Label>
                {disciplines.find((d) => d.id === p.discipline)?.name}
              </Label>
              <Text style={s.heading}>
                {p.data.load} {p.data.unit} × {p.data.reps}
              </Text>
              <Body>
                {p.data.performedOn} ·{" "}
                {p.data.resultType === "tested"
                  ? "Tested single"
                  : "Estimated performance"}
              </Body>
              <Body>
                {a.me.results?.find((r: any) => r.performance_id === p.id)?.data
                  ?.explanation || "Awaiting assessment"}
              </Body>
              <Button
                title="Attach private MP4 evidence"
                secondary
                busy={op.busy}
                onPress={() =>
                  op.run(async () => {
                    const picked = await DocumentPicker.getDocumentAsync({
                      type: "video/mp4",
                      copyToCacheDirectory: true,
                    });
                    if (picked.canceled) return;
                    const asset = picked.assets[0];
                    if ((asset.size || 0) > 20971520)
                      throw Error("Evidence must be no larger than 20 MiB.");
                    let body: any;
                    let local: File | undefined;
                    try {
                      if (Platform.OS === "web") {
                        body = asset.file;
                        if (!body) throw Error("Cannot read selected file.");
                      } else {
                        local = new File(asset.uri);
                        if (local.size > 20971520)
                          throw Error(
                            "Evidence must be no larger than 20 MiB.",
                          );
                        body = await local.bytes();
                      }
                      await request(
                        "/strength/performances/" + p.id + "/evidence",
                        {
                          method: "POST",
                          headers: { "Content-Type": "video/mp4" },
                          body,
                        },
                      );
                      await a.refresh();
                      op.setMessage(
                        "Evidence uploaded privately. This is pending review, not verification.",
                      );
                    } finally {
                      if (local) {
                        try {
                          local.delete();
                        } catch {}
                      }
                    }
                  })
                }
              />
            </Card>
          ))}
          {a.me.reviews?.map((r: any) => (
            <Card key={r.id}>
              <Label>
                {r.state.toUpperCase()} · REVIEW {r.revision}
              </Label>
              <Body>{r.reason}</Body>
              <Text style={s.small}>{r.createdAt}</Text>
            </Card>
          ))}
        </>
      )}
      {op.message && <Notice text={op.message} error />}
    </Screen>
  );
}
function Performance({ navigation }: any) {
  const a = useApp(),
    op = useOperation(),
    [discipline, setDiscipline] = useState("squat"),
    [load, setLoad] = useState(""),
    [unit, setUnit] = useState("kg"),
    [reps, setReps] = useState("1"),
    [kind, setKind] = useState("tested"),
    [date, setDate] = useState(today()),
    [checks, setChecks] = useState<Record<string, boolean>>({});
  const rule =
    a.me?.disciplines?.find((c: any) => c.discipline === discipline)
      ?.rulebook || ruleFor(discipline);
  const profile = a.me ? a.me.profile?.data : a.strength.profile;
  const onDevice = !a.me;
  return (
    <Screen>
      <PageHeader
        eyebrow="MONTE WO STRENGTH INDEX™"
        title="Log a performance."
        subtitle="A training set is not automatically a qualifying performance."
      />
      <Notice text="DRAFT — NOT OFFICIAL. Unapproved standards cannot award official ranks. A tested single means one actual repetition, not a multi-rep estimate." />
      {onDevice && (
        <Notice text={a.strengthReady ? "No account connected: this performance is saved on this device and assessed by the shared MONTE WO engine. " + (a.available ? "Sign in to keep it in an account." : "Account services are not enabled on this deployment.") : a.strengthStatus} />
      )}
      {!profile ? (
        <Card>
          <Label>{onDevice ? "DEVICE PROFILE SNAPSHOT NEEDED" : "PROFILE NEEDED"}</Label>
          <Body>
            Bodyweight, age and reference category are part of every performance record. They are stored {onDevice ? "on this device only" : "in your account"} and no rank is awarded for saving them.
          </Body>
          <Button
            title="Create your profile first"
            onPress={() => navigation.navigate("Profile")}
          />
        </Card>
      ) : (
        <Card>
          <DisciplinePicker
            value={discipline}
            onChange={(id) => {
              setDiscipline(id);
              setChecks({});
            }}
          />
          <Chips
            items={[
              { id: "tested", name: "Tested single" },
              { id: "estimated", name: "Estimated 1RM" },
            ]}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setReps(k === "tested" ? "1" : "");
            }}
          />
          <Field
            label="Load lifted"
            value={load}
            onChange={setLoad}
            keyboardType="decimal-pad"
          />
          <Chips
            items={[
              { id: "kg", name: "kg" },
              { id: "lb", name: "lb" },
            ]}
            value={unit}
            onChange={setUnit}
          />
          <Field
            label="Repetitions · single = 1; estimate = 2–10"
            value={reps}
            onChange={setReps}
            keyboardType="number-pad"
          />
          <Field
            label="Performed on · YYYY-MM-DD"
            value={date}
            onChange={setDate}
          />
          <Label>MONTE STANDARD · {rule.variation}</Label>
          {rule.checks.map((c: any) => (
            <Check
              key={c.id}
              checked={!!checks[c.id]}
              onChange={() => setChecks((v) => ({ ...v, [c.id]: !v[c.id] }))}
              text={c.text}
            />
          ))}
          <Body>
            Uses your saved profile snapshot: {profile.bodyweight}{" "}
            {profile.unit}. Updating your profile cannot fabricate a
            new achievement.
          </Body>
          <Button
            title={onDevice ? "Save performance on this device" : "Submit performance"}
            busy={op.busy}
            onPress={() =>
              op.run(async () => {
                if (onDevice) {
                  let record: LocalPerformance;
                  try {
                    record = await a.addPerformanceLocal({
                      discipline,
                      load,
                      unit: unit as "kg" | "lb",
                      reps: Number(reps),
                      resultType: kind as "tested" | "estimated",
                      performedOn: date,
                      checks,
                    });
                  } catch (e) {
                    throw Error(strengthMessage(e));
                  }
                  op.setMessage(
                    `Saved on this device: ${disciplineNameOf(discipline)} ${loadLabel(record)}. Assessment: ${record.assessment.explanation}`,
                  );
                  setLoad("");
                  setChecks({});
                  return;
                }
                const p = a.me.profile.data;
                await post("/strength/performances", {
                  discipline,
                  load,
                  unit,
                  reps: Number(reps),
                  resultType: kind,
                  performedOn: date,
                  bodyweight: p.bodyweight,
                  bodyweightUnit: p.unit,
                  sexCategory: p.sexCategory,
                  ageYears: p.ageYears,
                  variation: rule.variation,
                  equipment: rule.equipment[0],
                  checks: Object.fromEntries(
                    rule.checks.map((c: any) => [c.id, !!checks[c.id]]),
                  ),
                });
                await a.refresh();
                op.setMessage(
                  "Performance recorded. See history for its server assessment.",
                );
                setLoad("");
                setChecks({});
              })
            }
          />
        </Card>
      )}
      {op.message && <Notice text={op.message} />}
    </Screen>
  );
}
function DisciplinePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 7 }}>
      {disciplines.map((d) => (
        <Pressable
          key={d.id}
          accessibilityRole="button"
          accessibilityState={{ selected: value === d.id }}
          accessibilityLabel={d.name}
          onPress={() => onChange(d.id)}
          style={{
            flex: 1,
            paddingVertical: 9,
            alignItems: "center",
            gap: 4,
            borderWidth: 1,
            borderRadius: 10,
            borderColor: value === d.id ? C.cyan : C.border,
            backgroundColor: value === d.id ? "#083b64" : "#06101d",
          }}
        >
          <LiftGlyph
            id={d.id}
            size={30}
            color={value === d.id ? C.cyan : "#aac5dc"}
          />
          <Text style={{ fontSize: 10, color: C.text }}>
            {d.id === "bench" ? "Bench" : d.id === "curl" ? "Curl" : d.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
function Check({
  checked,
  onChange,
  text,
}: {
  checked: boolean;
  onChange: () => void;
  text: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={text}
      accessibilityState={{ checked }}
      onPress={onChange}
      style={{ flexDirection: "row", gap: 12, paddingVertical: 9 }}
    >
      <View
        style={{
          width: 23,
          height: 23,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: checked ? C.blue : C.muted,
          backgroundColor: checked ? C.blue : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: C.text }}>{checked ? "✓" : ""}</Text>
      </View>
      <Body style={{ flex: 1 }}>{text}</Body>
    </Pressable>
  );
}
function Discipline({ route, navigation }: any) {
  const a = useApp(),
    id = route.params.id,
    d = disciplines.find((x) => x.id === id)!,
    card = a.me?.disciplines?.find((x: any) => x.discipline === id),
    rule = card?.rulebook || ruleFor(id);
  return (
    <Screen>
      <PageHeader
        eyebrow="DISCIPLINE RANK"
        title={d.name}
        subtitle="Independent performance. Versioned standards."
      />
      {!card?.modelApproved || !card?.ruleApproved ? (
        <Notice text="DRAFT — NOT OFFICIAL. No approved thresholds are available for this discipline. No official MONTE Climb Scale percentage is shown." />
      ) : null}
      {!a.me && (
        <Card>
          <Label>ON THIS DEVICE · NO ACCOUNT</Label>
          {(() => {
            const mine = a.strength.performances.filter((p) => p.data.discipline === id);
            const best = heaviest(mine, id);
            return (
              <>
                <Text style={s.title}>{best ? loadLabel(best) : "Nothing logged yet"}</Text>
                <Body>
                  {best
                    ? `Heaviest of ${mine.length} logged ${mine.length === 1 ? "performance" : "performances"} (${best.data.performedOn}). ${best.assessment.explanation}`
                    : "Log a tested single or an estimated 1RM. The shared MONTE WO engine assesses it against this discipline's MONTE Standard."}
                </Body>
              </>
            );
          })()}
          <Button title="See the nine ranks" secondary onPress={() => navigation.navigate("Ranks")} />
        </Card>
      )}
      <NextStep
        compact
        next={a.nextAction}
        onPress={() => navigation.navigate("Main", nextActionRoute(a.nextAction))}
      />
      <DisciplineScorecard
        discipline={d.name}
        standardsStatus={modelFor(id)?.status === "approved" && rule.status === "approved" ? "approved" : "draft"}
        performances={a.strength.performances
          .filter((p) => p.data.discipline === id)
          .sort((x, y) => (y.data.performedOn > x.data.performedOn ? 1 : -1))
          .map((p) => ({ load: p.data.load, unit: p.data.unit, reps: p.data.reps, resultType: p.data.resultType, performedOn: p.data.performedOn }))}
        onLog={() => navigation.navigate("Performance")}
      />
      <Card>
        <Label>RELATED TRAINING ANIMATION</Label>
        <Button
          title="Open related exercise"
          secondary
          onPress={() =>
            navigation.navigate("Exercise", {
              id: (
                {
                  squat: "back-squat",
                  bench: "bench-press",
                  deadlift: "deadlift",
                  curl: "barbell-curl",
                } as Record<string, string>
              )[id],
            })
          }
        />
        <Text style={v.subtle}>
          {id === "curl"
            ? "A standard barbell curl animation does not demonstrate or satisfy the Strict Biceps Curl standard."
            : "A training animation is not evidence of a qualifying performance."}
        </Text>
      </Card>
      {(a.me ? ["verified", "provisional"] : []).map((kind) => (
        <Card key={kind}>
          <Label>
            {kind === "verified"
              ? "MONTE VERIFIED"
              : "PROVISIONAL · SELF-REPORTED"}
          </Label>
          <Text style={s.title}>
            {card?.[kind]?.rankId
              ? rankNames[card[kind].rankId]
              : "No rank earned"}
          </Text>
          <Body>
            {card?.[kind]?.explanation ||
              "Qualifying performance and the required approvals are necessary."}
          </Body>
          {card?.modelApproved &&
            card?.ruleApproved &&
            Number.isFinite(card?.[kind]?.progress) && (
              <Body>
                MONTE Climb Scale: {card[kind].progress}% · server-calculated
              </Body>
            )}
        </Card>
      ))}
      <Card>
        <Label>MONTE STANDARD</Label>
        <Body>
          Rank order: Debitan · Bati · Solid · Fò · Avanse · Mèt · Chanpyon ·
          Titan · Lejand. Each discipline is independent.
        </Body>
        <Text style={s.heading}>{rule.variation}</Text>
        <Text style={s.small}>{rule.id}</Text>
        {rule.checks.map((c: any) => (
          <Body key={c.id}>• {c.text}</Body>
        ))}
      </Card>
      <Notice text={rule.safety} />
      <Button
        title="Log a performance"
        onPress={() => navigation.navigate("Performance")}
      />
    </Screen>
  );
}
function Profile() {
  const a = useApp(),
    op = useOperation(),
    p = a.me ? a.me.profile?.data : a.strength.profile,
    [weight, setWeight] = useState(p?.bodyweight || ""),
    [age, setAge] = useState(p?.ageYears ? String(p.ageYears) : ""),
    [unit, setUnit] = useState(p?.unit || "kg"),
    [category, setCategory] = useState(p?.sexCategory || "unclassified");
  return (
    <Screen>
      <PageHeader
        eyebrow="PROFILE SNAPSHOT"
        title="Your reference details."
        subtitle="Only collect what a discipline methodology needs. Existing records retain their original snapshot."
      />
      <Card>
        <Field
          label="Bodyweight"
          value={weight}
          onChange={setWeight}
          keyboardType="decimal-pad"
        />
        <Chips
          items={[
            { id: "kg", name: "kg" },
            { id: "lb", name: "lb" },
          ]}
          value={unit}
          onChange={setUnit}
        />
        <Field
          label="Age · supported range 18–100"
          value={age}
          onChange={setAge}
          keyboardType="number-pad"
        />
        <Label>REFERENCE CATEGORY</Label>
        <Chips
          items={[
            { id: "unclassified", name: "Unclassified" },
            { id: "female", name: "Female reference" },
            { id: "male", name: "Male reference" },
          ]}
          value={category}
          onChange={setCategory}
        />
        <Body>
          Software limits are not proof that a standard has been validated for
          your category.
        </Body>
        {!a.me && (
          <Body>
            No account connected: this snapshot stays on this device (not encrypted by MONTE WO) and is attached to performances you log here.
          </Body>
        )}
        <Button
          title={a.me ? "Save profile revision" : "Save on this device"}
          busy={op.busy}
          onPress={() =>
            op.run(async () => {
              if (!a.me) {
                try {
                  await a.saveProfileLocal({
                    bodyweight: weight,
                    unit: unit as "kg" | "lb",
                    sexCategory: category as "female" | "male" | "unclassified",
                    ageYears: Number(age),
                  });
                } catch (e) {
                  throw Error(strengthMessage(e));
                }
                op.setMessage("Profile saved on this device. No rank was awarded by this change.");
                return;
              }
              await post("/strength/profiles", {
                profile: {
                  bodyweight: weight,
                  unit,
                  sexCategory: category,
                  ageYears: Number(age),
                },
                reason: "Athlete updated profile in MONTE WO app.",
              });
              await a.refresh();
              op.setMessage(
                "Profile revision saved. No rank was awarded by this change.",
              );
            })
          }
        />
        {op.message && <Notice text={op.message} />}
      </Card>
    </Screen>
  );
}
function Account({ navigation }: any) {
  const a = useApp(),
    op = useOperation();
  return (
    <Screen>
      <PageHeader eyebrow="YOUR ACCOUNT" title="Private by default." />
      {!a.me ? (
        <>
          <Card>
            <Label>WORKS ON THIS DEVICE · NO ACCOUNT NEEDED</Label>
            <Body>
              Workouts, performances, the exercise library, the muscle map and the nine-rank MONTE Climb Scale all work here without signing in. Records stay on this device.
            </Body>
            <Body>
              {a.strength.profile
                ? `Device profile: ${a.strength.profile.bodyweight} ${a.strength.profile.unit} · ${a.strength.profile.ageYears} y · ${a.strength.profile.sexCategory}`
                : "No device profile yet (needed to log a performance)."}
            </Body>
            <Button title={a.strength.profile ? "Edit device profile" : "Create device profile"} onPress={() => navigation.navigate("Profile")} />
            <Button title="The nine ranks" secondary onPress={() => navigation.navigate("Ranks")} />
          </Card>
          <SignInCard navigation={navigation} />
        </>
      ) : (
        <Card>
          <Label>CONNECTED ACCOUNT</Label>
          <Body>Role: {a.me.actor.role}</Body>
          <Button
            title="Edit profile"
            onPress={() => navigation.navigate("Profile")}
          />
          {["reviewer", "admin"].includes(a.me.actor.role) && (
            <Button
              title="Verification queue"
              secondary
              onPress={() => navigation.navigate("Reviews")}
            />
          )}
          <Button
            title="Refresh private data"
            secondary
            busy={a.loading}
            onPress={a.refresh}
          />
          <Button
            title="Sign out"
            secondary
            busy={op.busy}
            onPress={() => op.run(a.logout)}
          />
        </Card>
      )}
      <Card>
        <Label>YOUR DATA, YOUR CHOICE</Label>
        <Body>
          Private training records and evidence are not public leaderboard
          entries. No social publishing is enabled.
        </Body>
        <Button
          title="Privacy policy"
          secondary
          onPress={() => legal("/privacy/")}
        />
        <Button
          title="Terms of use"
          secondary
          onPress={() => legal("/terms/")}
        />
        <Button
          title="Request account deletion"
          danger
          secondary
          disabled={!a.me}
          busy={op.busy}
          onPress={() =>
            confirm(
              "Request account deletion?",
              "This submits a tracked request for operator processing. It does not claim immediate erasure of records or backups.",
              () =>
                op.run(async () => {
                  const r = await post("/account/deletion-request", {
                    confirm: "DELETE MY ACCOUNT",
                  });
                  op.setMessage(r.message + " Reference: " + r.id);
                }),
            )
          }
        />
        {op.message && <Notice text={op.message} />}
      </Card>
      <Card>
        <Label>VITAFLEX BUSINESS GROUP</Label>
        <Body>MONTE WO {Constants.expoConfig?.version || "1.0.0"} · pre-release test build</Body>
        <Body>{a.status}</Body>
        <Button
          title="Contact support"
          secondary
          onPress={() =>
            Linking.openURL("mailto:Montewo@vitaflexbusinessgroup.com")
          }
        />
      </Card>
    </Screen>
  );
}
function Reviews({ navigation }: any) {
  const a = useApp(),
    op = useOperation(),
    [rows, setRows] = useState<any[]>([]);
  async function load() {
    setRows(await request("/strength/admin/queue"));
  }
  useEffect(() => {
    if (a.me && ["reviewer", "admin"].includes(a.me.actor.role)) op.run(load);
  }, []);
  return (
    <Screen>
      <PageHeader
        eyebrow="AUTHORIZED REVIEWERS ONLY"
        title="Verification queue."
        subtitle="Review evidence against its exact rulebook. No self-approval."
      />
      {!a.me || !["reviewer", "admin"].includes(a.me.actor.role) ? (
        <Notice text="Reviewer authorization is required." error />
      ) : (
        <>
          <Button
            title="Refresh queue"
            secondary
            busy={op.busy}
            onPress={() => op.run(load)}
          />
          {rows.map((r) => (
            <Pressable
              key={r.id}
              style={s.card}
              accessibilityRole="button"
              accessibilityLabel={"Open evidence review " + String(r.id).slice(0, 8)}
              onPress={() => navigation.navigate("Review", { record: r })}
            >
              <Label>
                {r.state.toUpperCase()} · REVISION {r.revision}
              </Label>
              <Text style={s.heading}>
                {disciplines.find((d) => d.id === r.discipline)?.name}
              </Text>
              <Body>
                {JSON.parse(r.performance).load}{" "}
                {JSON.parse(r.performance).unit} ·{" "}
                {JSON.parse(r.performance).performedOn}
              </Body>
              <Text style={s.link}>Review evidence →</Text>
            </Pressable>
          ))}
          {!rows.length && !op.busy && <Body>No decisions loaded.</Body>}
        </>
      )}
      {op.message && <Notice text={op.message} error />}
    </Screen>
  );
}
function EvidenceVideo({ id }: { id: string }) {
  const player = useVideoPlayer(
    {
      uri: API_BASE + "/api/mobile/strength/evidence/" + encodeURIComponent(id),
      headers: authorization(),
    },
    (p) => {
      p.loop = false;
    },
  );
  return (
    <VideoView
      player={player}
      nativeControls
      style={{ width: "100%", height: 250, borderRadius: 12 }}
    />
  );
}
function Review({ route, navigation }: any) {
  const a = useApp(),
    op = useOperation(),
    r = route.params.record,
    rule = JSON.parse(r.rulebook),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [reason, setReason] = useState("");
  const self = a.me?.actor.id === r.athlete_id;
  const items = [
    ...rule.checks,
    ...["identity", "date", "load", "bodyweight", "continuousVideo"].map(
      (id) => ({ id, text: "Confirm " + id }),
    ),
  ];
  return (
    <Screen>
      <PageHeader
        eyebrow="PRIVATE EVIDENCE"
        title="Review, not a shortcut."
        subtitle={r.rulebook_id}
      />
      <EvidenceVideo id={r.evidence_id} />
      {self && <Notice text="You cannot review your own submission." error />}
      <Card>
        {items.map((c: any) => (
          <Check
            key={c.id}
            checked={!!checks[c.id]}
            text={c.text}
            onChange={() => setChecks((v) => ({ ...v, [c.id]: !v[c.id] }))}
          />
        ))}
        <Field
          label="Decision reason · required"
          value={reason}
          onChange={setReason}
          multiline
        />
        {["approved", "flagged", "rejected"].map((state) => (
          <Button
            key={state}
            title={
              state === "approved"
                ? "Approve against published standard"
                : state === "flagged"
                  ? "Flag for follow-up"
                  : "Reject evidence"
            }
            secondary={state !== "approved"}
            disabled={
              self ||
              !reason.trim() ||
              (state === "approved" && !items.every((c: any) => checks[c.id]))
            }
            busy={op.busy}
            onPress={() =>
              op.run(async () => {
                await post("/strength/reviews", {
                  performanceId: r.performance_id,
                  evidenceId: r.evidence_id,
                  expectedRevision: r.revision,
                  state,
                  checks: Object.fromEntries(
                    items.map((c: any) => [c.id, !!checks[c.id]]),
                  ),
                  reason,
                });
                await a.refresh();
                navigation.goBack();
              })
            }
          />
        ))}
      </Card>
      <Body>
        The server checks authorization, self-approval, published standards and
        stale revisions before accepting a decision.
      </Body>
      {op.message && <Notice text={op.message} error />}
    </Screen>
  );
}
const Tab = createBottomTabNavigator(),
  Stack = createNativeStackNavigator();
function Tabs() {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          sceneStyle: { backgroundColor: P.ink },
          tabBarStyle: {
            backgroundColor: "#060B13",
            borderTopColor: P.hairline,
            borderTopWidth: 1,
            height: 64 + insets.bottom,
            paddingBottom: 10 + insets.bottom,
            paddingTop: 9,
          },
          tabBarLabelStyle: { fontSize: 10, fontWeight: "700", letterSpacing: 0.3 },
          tabBarItemStyle: { paddingVertical: 2 },
          tabBarActiveTintColor: P.accent,
          tabBarInactiveTintColor: P.textFaint,
          tabBarIcon: ({ color, size }) => {
            const Icon = (
              {
                Home: House,
                Train: Dumbbell,
                Library: BookOpen,
                History: History,
                Account: UserRound,
              } as any
            )[route.name];
            return <Icon color={color} size={size} />;
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeHost} />
        <Tab.Screen name="Train" component={LiveTrainHost} />
        <Tab.Screen
          name="Library"
          component={Library}
          options={{ title: "Explore" }}
        />
        <Tab.Screen name="History" component={TrendsHost} options={{ title: "Progress" }} />
        <Tab.Screen
          name="Account"
          component={Account}
          options={{ title: "Profile" }}
        />
      </Tab.Navigator>
    </SafeAreaView>
  );
}
class Boundary extends React.Component<PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          justifyContent: "center",
          padding: 30,
        }}
      >
        <Title>Something went wrong.</Title>
        <Body>
          No successful save is assumed. Restart the app and check your history
          before retrying.
        </Body>
        <Button
          title="Try again"
          onPress={() => this.setState({ failed: false })}
        />
      </View>
    ) : (
      this.props.children
    );
  }
}
export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Boundary>
        <Provider>
          <View
            style={{
              flex: 1,
              backgroundColor: "#00040a",
              alignItems: "center",
            }}
          >
            <View
              style={{
                flex: 1,
                width: "100%",
                // Stable navigator width prevents WebKit observer loops on map/gallery pops.
                // Each Screen chooses compact (500) or wide (1100) content independently.
                maxWidth: Platform.OS === "web" ? 1120 : 1100,
                borderLeftWidth: Platform.OS === "web" ? 1 : 0,
                borderRightWidth: Platform.OS === "web" ? 1 : 0,
                borderColor: "#123554",
              }}
            >
              <NavigationContainer
                theme={{
                  ...DarkTheme,
                  colors: {
                    ...DarkTheme.colors,
                    background: C.bg,
                    card: C.bg,
                    text: C.text,
                    border: C.border,
                    primary: C.blue,
                  },
                }}
              >
                <Stack.Navigator
                  initialRouteName="Welcome"
                  screenOptions={{
                    animation: Platform.OS === "web" ? "default" : "slide_from_right",
                    animationDuration: 220,
                    gestureEnabled: true,
                    headerStyle: { backgroundColor: P.ink },
                    headerTintColor: P.text,
                    headerTitleStyle: { fontWeight: "700", fontSize: 16 },
                    headerShadowVisible: false,
                    contentStyle: { backgroundColor: P.ink },
                  }}
                >
                  <Stack.Screen
                    name="Welcome"
                    component={Welcome}
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="MuscleMap"
                    component={MuscleMap}
                    options={{ title: "Muscle map" }}
                  />
                  <Stack.Screen
                    name="Notifications"
                    component={Notifications}
                    options={{ title: "Notifications" }}
                  />
                  <Stack.Screen
                    name="Nutrition"
                    component={Nutrition}
                    options={{ title: "Nutrition" }}
                  />
                  <Stack.Screen
                    name="Main"
                    component={Tabs}
                    options={{
                      headerShown: false,
                      title: "MONTE WO",
                      headerTitleStyle: { fontWeight: "800" },
                    }}
                  />
                  <Stack.Screen
                    name="SignIn"
                    component={SignIn}
                    options={{ title: "Secure sign-in" }}
                  />
                  <Stack.Screen
                    name="Exercise"
                    component={Exercise}
                    options={{ title: "Exercise guide" }}
                  />
                  <Stack.Screen
                    name="Discipline"
                    component={Discipline}
                    options={{ title: "Discipline Rank" }}
                  />
                  <Stack.Screen
                    name="Ranks"
                    component={Ranks}
                    options={{ title: "MONTE Climb Scale" }}
                  />
                  <Stack.Screen
                    name="Performance"
                    component={Performance}
                    options={{ title: "Log performance" }}
                  />
                  <Stack.Screen
                    name="Profile"
                    component={Profile}
                    options={{ title: "Athlete profile" }}
                  />
                  <Stack.Screen
                    name="Reviews"
                    component={Reviews}
                    options={{ title: "Verification" }}
                  />
                  <Stack.Screen
                    name="Review"
                    component={Review}
                    options={{ title: "Evidence review" }}
                  />
                </Stack.Navigator>
              </NavigationContainer>
            </View>
          </View>
        </Provider>
      </Boundary>
    </SafeAreaProvider>
  );
}

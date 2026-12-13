export type SessionSet = { reps: number; load: string; unit: "kg" | "lb" };
export type SessionExercise = { exerciseId: string; sets: SessionSet[] };
export type LiveSession = {
  version: 1;
  id: string;
  title: string;
  performedOn: string;
  startedAt: string | null;
  updatedAt: string | null;
  restSeconds: number;
  exercises: SessionExercise[];
  notes: string;
};
export type SessionSummary = {
  volumeKg: number;
  sets: number;
  exercises: number;
  bestKg: number;
  records: { exerciseId: string; kg: number; gainedKg: number }[];
  highlight: { code: "personal-best"; exerciseId: string; gainedKg: number } | null;
  isFirstSession: boolean;
};
export const LIVE_SESSION_VERSION: 1;
export const MAX_EXERCISES: number;
export const MAX_SETS: number;
export const DEFAULT_REST_SECONDS: number;
export class SessionError extends Error { code: string }
export function startSession(input: { id: string; performedOn: string; title?: string }): LiveSession;
export function restoreSession(raw: unknown): LiveSession;
export function putSet(session: LiveSession, input: { exerciseId: string; set: SessionSet; index?: number | null }): LiveSession;
export function addExercise(session: LiveSession, exerciseId: string): LiveSession;
export function removeSet(session: LiveSession, exerciseId: string, index: number): LiveSession;
export function repeatLastSet(session: LiveSession, exerciseId: string): LiveSession;
export function setRestSeconds(session: LiveSession, seconds: number): LiveSession;
export function totalSets(session: LiveSession): number;
export function totalVolumeKg(session: LiveSession): number;
export function isSessionEmpty(session: LiveSession): boolean;
export function toWorkoutRecord(session: LiveSession): { id: string; title: string; performedOn: string; exercises: SessionExercise[] };
export function sessionSummary(session: LiveSession, history?: { id: string; exercises: SessionExercise[] }[]): SessionSummary;

export type LogHonesty = "optimal" | "high-rep" | "repeat-range" | "unknown";
export const OPTIMAL_MIN_REPS: number;
export const OPTIMAL_MAX_REPS: number;
export const ESTIMATE_REP_CAP: number;
export function logHonesty(reps: number): LogHonesty;
export function estimateOneRepMax(load: string | number, reps: number): number | null;
export function honestyNote(reps: number): string;

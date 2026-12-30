import type { LocalPerformance } from '../strength-local';
export function singleRepDisplay(
  sessions: { completedAt: string; logs: { exercise: string; sets: { reps: number; loadKg: number }[] }[] }[],
  performances: LocalPerformance[], discipline: string, exerciseNames: string[]
): {
  training: { estimateKg: number; loadKg: number; reps: number; completedAt: string; exercise: string } | null;
  assessment: LocalPerformance | null;
};

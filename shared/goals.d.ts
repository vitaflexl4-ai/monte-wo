export type Goal = { id: string; exerciseId: string; targetG: number; startG: number; createdAt: string };
export type GoalProgress = {
  goalId: string; exerciseId: string; targetG: number; currentG: number; startG: number;
  progress: number; achieved: boolean; remainingG: number; hasData: boolean; note: string;
};
export const MAX_GOALS: number;
export const MIN_TARGET_G: number;
export class GoalError extends Error { code: string }
export function toGrams(load: string | number, unit: 'kg' | 'lb'): number;
export function fromGrams(grams: number, unit?: 'kg' | 'lb'): number;
export function bestSetG(workouts: any[], exerciseId: string): number | null;
export function createGoal(input: { id: string; exerciseId: string; targetG: number; workouts: any[]; createdAt?: string }): Goal;
export function goalProgress(goal: Goal, workouts: any[]): GoalProgress;
export function goalReading(progress: GoalProgress, unit?: 'kg' | 'lb'): string;
export function orderGoals(goals: Goal[], workouts: any[]): { goal: Goal; progress: GoalProgress }[];
export function restoreGoals(raw: unknown): Goal[];

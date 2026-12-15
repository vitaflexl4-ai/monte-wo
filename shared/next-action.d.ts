export type NextActionKind = "profile" | "performance" | "evidence" | "retest";

export type PerformanceLike = {
  discipline: string;
  performedOn: string;
  resultType: "tested" | "estimated";
  kg: number;
  assessment?: { status?: string };
};

export type WorkoutLike = {
  performedOn: string;
  exercises: { exerciseId: string; sets: { reps: number; load: string; unit: "kg" | "lb" }[] }[];
};

export type StandardLike = { discipline: string; status: "draft" | "approved" };

export type NextAction = {
  action: NextActionKind;
  headline: string;
  detail: string;
  cta: string;
  discipline: string | null;
  reason: string;
};

export type RetestPrompt = {
  action: "retest";
  discipline: string;
  headline: string;
  detail: string;
  cta: string;
};

export const NEXT_ACTIONS: NextActionKind[];
export const EVIDENCE_FRESH_DAYS: number;
export const RETEST_AFTER_DAYS: number;
export const RETEST_AFTER_DAYS_ESTIMATE: number;
export function progressBetween(previousLoadKg: number, newLoadKg: number): number | null;
export function decideNextAction(input: {
  performances?: PerformanceLike[];
  workouts?: WorkoutLike[];
  today: string;
  standards?: StandardLike[];
}): NextAction;
export function retestPrompt(input: {
  performances?: PerformanceLike[];
  today: string;
  afterDays?: number;
}): RetestPrompt | null;

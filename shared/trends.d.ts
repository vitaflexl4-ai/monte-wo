export type TrendPoint = { date: string; kg: number };
export type TrendReading = { perWeek: number; changeKg: number } | null;
export function exerciseSeries(workouts: any[], exerciseId: string): TrendPoint[];
export function weeklyTrend(points: TrendPoint[]): TrendReading;
export function weeklyFrequency(workouts: { performedOn: string }[], todayIso: string, weeks?: number): { startIso: string; sessions: number }[];
export function consistencyWeeks(workouts: { performedOn: string }[], todayIso: string): number;
export function liftLeaders(workouts: any[]): { improved: { id: string; changeKg: number } | null; stalled: string[] };
export function trendReading(trend: TrendReading): string;

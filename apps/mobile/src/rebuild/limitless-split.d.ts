export type RepTarget = { min: number; max: number };
export type ProgramExercise = { name: string; targets: RepTarget[]; note?: string };
export type ProgramDay = { number: number; title: string; focus: string; exercises: ProgramExercise[] };
export type ProgramRoutine = {
  id: string;
  name: string;
  exercises: string[];
  prescriptions: { exercise: string; targets: RepTarget[]; note?: string }[];
};
export const LIMITLESS_SPLIT: {
  id: string;
  title: string;
  subtitle: string;
  tagline: string;
  credit: string;
  availability: string;
  days: ProgramDay[];
  restDay: { number: number; title: string; focus: string };
};
export function formatPrescription(targets: RepTarget[]): string;
export function routineForProgramDay(dayNumber: number): ProgramRoutine | null;

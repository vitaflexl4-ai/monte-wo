export type TemplateSet = { reps: number; load: string; unit: 'kg' | 'lb' };
export type Template = {
  id: string;
  label: string;
  performedOn: string;
  timesPerformed: number;
  exercises: { exerciseId: string; sets: TemplateSet[] }[];
  totalSets: number;
  sourceWorkoutId: string;
};
export const MAX_TEMPLATES: number;
export const MAX_TEMPLATE_EXERCISES: number;
export class TemplateError extends Error { code: string }
export function buildTemplates(workouts: any[], options?: { limit?: number; nameOf?: (id: string) => string | undefined }): Template[];
export function templateReading(template: Template): string;
export function templateToExercises(template: Template): { exerciseId: string; sets: TemplateSet[] }[];

import type { Routine } from './state';
export function changeCustomRoutine(routines: Routine[], id: string, name: string, exercises: string[]): Routine[];
export function deleteCustomRoutine(routines: Routine[], id: string): Routine[];

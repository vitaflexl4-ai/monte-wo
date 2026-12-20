import type { NutritionEntry, WaterEntry, Session, SetLog } from './state';
export function editMeal(records: NutritionEntry[], id: string, input: Omit<NutritionEntry, 'id' | 'loggedAt'>): NutritionEntry[];
export function editWater(records: WaterEntry[], id: string, amount: number): WaterEntry[];
export function editSession(records: Session[], id: string, name: string, logs: SetLog[]): Session[];
export function remove<T extends {id: string}>(records: T[], id: string): T[];

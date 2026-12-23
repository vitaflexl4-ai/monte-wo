export type FoodSearchItem = {
  id: string;
  name: string;
  brand: string;
  source: string;
  sourceUrl?: string;
  basis: string;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  complete: boolean;
};
export function cleanQuery(value: unknown): string;
export function normalizeLocalFood(food: unknown): FoodSearchItem | null;
export function normalizeOpenFoodFacts(product: unknown): FoodSearchItem | null;
export function normalizeUsdaFood(food: unknown): FoodSearchItem | null;
export function searchNutritionFoods(query: string, apiBase: string, fetcher?: typeof fetch): Promise<{foods: FoodSearchItem[]; errors: string[]; sources: string[]}>;
export function requestNutritionEstimate(description: string, apiBase: string, fetcher?: typeof fetch): Promise<{estimate?: unknown; needsConfirmation?: boolean}>;

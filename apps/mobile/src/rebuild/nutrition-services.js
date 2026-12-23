const OFF_SEARCH = "https://world.openfoodfacts.org/api/v2/search";
const localNutrition = require("./nutrition-catalog.json");
const MAX_QUERY = 80;

function cleanQuery(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY) : "";
}

function finiteMacro(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 10000 ? number : null;
}

function normalizeOpenFoodFacts(product) {
  const code = typeof product?.code === "string" ? product.code.slice(0, 32) : "";
  const name = String(product?.product_name_en || product?.product_name || "").trim().slice(0, 120);
  if (!code || !name) return null;
  const nutrients = product.nutriments || {};
  const calories = finiteMacro(nutrients["energy-kcal_100g"] ?? (nutrients["energy_100g"] != null ? Number(nutrients["energy_100g"]) / 4.184 : null));
  const proteinG = finiteMacro(nutrients.proteins_100g);
  const carbsG = finiteMacro(nutrients.carbohydrates_100g);
  const fatG = finiteMacro(nutrients.fat_100g);
  const brand = String(product.brands || "").split(",")[0].trim().slice(0, 80);
  return {
    id: `off-${code}`,
    name,
    brand,
    source: "Open Food Facts",
    sourceUrl: `https://world.openfoodfacts.org/product/${encodeURIComponent(code)}`,
    basis: "per 100 g · source-reported",
    calories,
    proteinG,
    carbsG,
    fatG,
    complete: [calories, proteinG, carbsG, fatG].every((value) => value !== null),
  };
}

function normalizeLocalFood(food) {
  const macros = food?.macros;
  if (!food || food.status !== "verified" || typeof food.id !== "string" || typeof food.name !== "string" || !macros) return null;
  const calories = finiteMacro(macros.calories);
  const proteinG = finiteMacro(macros.protein);
  const carbsG = finiteMacro(macros.carbs);
  const fatG = finiteMacro(macros.fats);
  return {
    id: `local-${food.id}`,
    name: food.name.slice(0, 120),
    brand: "",
    source: "User-provided MONTE WO record",
    basis: `${String(food.serving || "source serving").slice(0, 40)} · user-provided; not independently verified`,
    calories,
    proteinG,
    carbsG,
    fatG,
    complete: [calories, proteinG, carbsG, fatG].every((value) => value !== null),
  };
}

function normalizeUsdaFood(food) {
  if (!food || !Number.isSafeInteger(food.fdcId) || typeof food.description !== "string") return null;
  const nutrients = Array.isArray(food.foodNutrients) ? food.foodNutrients : [];
  const find = (names) => {
    const nutrient = nutrients.find((item) => names.includes(String(item.nutrientName || item.name || item.nutrient?.name || "").toLocaleLowerCase()));
    if (!nutrient) return null;
    let value = finiteMacro(nutrient.value ?? nutrient.amount);
    const unit = String(nutrient.unitName || nutrient.unit || nutrient.nutrient?.unitName || "").toLocaleLowerCase();
    if (names.includes("energy") && unit === "kj" && value !== null) value /= 4.184;
    return value === null ? null : Math.round(value * 10) / 10;
  };
  const id = String(food.fdcId);
  const brand = String(food.brandOwner || "").trim().slice(0, 80);
  return {
    id: `usda-${id}`,
    name: String(food.description).trim().slice(0, 120),
    brand,
    source: "USDA FoodData Central",
    sourceUrl: `https://fdc.nal.usda.gov/food-details/${id}/nutrients`,
    basis: food.servingSize ? `USDA record values · listed serving ${food.servingSize} ${food.servingSizeUnit || ""}; confirm portion`.trim() : "USDA record values · confirm portion",
    calories: find(["energy"]),
    proteinG: find(["protein"]),
    carbsG: find(["carbohydrate, by difference", "carbohydrate"]),
    fatG: find(["total lipid (fat)", "total lipid"]),
    complete: [find(["energy"]), find(["protein"]), find(["carbohydrate, by difference", "carbohydrate"]), find(["total lipid (fat)", "total lipid"])].every((value) => value !== null),
  };
}

async function fetchWithTimeout(fetcher, url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetcher(url, { credentials: "omit", redirect: "error", cache: "no-store", ...options, signal: controller.signal });
  } finally { clearTimeout(timer); }
}

async function fetchJson(fetcher, url, options = {}) {
  const response = await fetchWithTimeout(fetcher, url, options);
  if (!response.ok) throw new Error(`source-http-${response.status}`);
  return response.json();
}

async function searchNutritionFoods(query, apiBase, fetcher = fetch) {
  const normalized = cleanQuery(query);
  if (normalized.length < 2) return { foods: [], errors: [], sources: [] };
  const offParams = new URLSearchParams({
    search_terms: normalized,
    page_size: "12",
    fields: "code,product_name,product_name_en,brands,nutriments",
  });
  const usdaUrl = `${String(apiBase).replace(/\/$/, "")}/api/nutrition/foods?q=${encodeURIComponent(normalized)}`;
  const settled = await Promise.allSettled([
    fetchJson(fetcher, `${OFF_SEARCH}?${offParams}`),
    fetchJson(fetcher, usdaUrl),
  ]);
  const foods = [];
  const errors = [];
  const sources = ["MONTE WO food records"];
  const localQuery = normalized.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase();
  const localFoods = Array.isArray(localNutrition.foods) ? localNutrition.foods : [];
  for (const item of localFoods) {
    const name = String(item?.name || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase();
    if (localQuery.split(" ").every((term) => name.includes(term))) {
      const local = normalizeLocalFood(item);
      if (local) foods.push(local);
    }
  }

  if (settled[0].status === "fulfilled") {
    const products = Array.isArray(settled[0].value?.products) ? settled[0].value.products : [];
    for (const product of products) {
      const normalizedProduct = normalizeOpenFoodFacts(product);
      if (normalizedProduct) foods.push(normalizedProduct);
    }
    sources.push("Open Food Facts");
  } else errors.push("Open Food Facts is temporarily unavailable.");

  if (settled[1].status === "fulfilled" && Array.isArray(settled[1].value?.foods)) {
    for (const food of settled[1].value.foods) {
      const normalizedFood = normalizeUsdaFood(food);
      if (normalizedFood) foods.push(normalizedFood);
    }
    sources.push("USDA FoodData Central");
  } else errors.push("USDA generic-food lookup is not connected yet.");

  const seen = new Set();
  return {
    foods: foods.filter((food) => {
      if (seen.has(food.id)) return false;
      seen.add(food.id);
      return true;
    }).slice(0, 20),
    errors,
    sources,
  };
}

async function requestNutritionEstimate(description, apiBase, fetcher = fetch) {
  const text = typeof description === "string" ? description.trim().replace(/\s+/g, " ") : "";
  if (text.length < 3 || text.length > 500) throw new Error("Describe a meal in 3–500 characters.");
  const response = await fetchWithTimeout(fetcher, `${String(apiBase).replace(/\/$/, "")}/api/nutrition/estimate`, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ description: text }),
  });
  let payload = {};
  try { payload = await response.json(); } catch { /* a non-JSON host response is not a result */ }
  if (!response.ok) {
    const error = new Error(payload.message || "Nutrition AI is not connected yet. Nothing was estimated or saved.");
    error.code = payload.error || "nutrition-ai-unavailable";
    throw error;
  }
  return payload;
}

module.exports = { cleanQuery, normalizeLocalFood, normalizeOpenFoodFacts, normalizeUsdaFood, searchNutritionFoods, requestNutritionEstimate };

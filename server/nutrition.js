const json = (value, status = 200, cache = "no-store") => new Response(JSON.stringify(value), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache, "X-Content-Type-Options": "nosniff" },
});
const error = (code, status, message) => json({ error: code, message }, status);
const MAX_QUERY = 80;

function validQuery(value) {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= MAX_QUERY && !/[\u0000-\u001f\u007f]/.test(value);
}

function foodNutrient(foodNutrients, names) {
  if (!Array.isArray(foodNutrients)) return null;
  const item = foodNutrients.find((nutrient) => names.includes(String(nutrient.nutrientName || nutrient.name || nutrient.nutrient?.name || "").trim().toLocaleLowerCase()));
  if (!item) return null;
  const value = Number(item.value ?? item.amount);
  return Number.isFinite(value) && value >= 0 && value <= 10000 ? value : null;
}

export async function handleNutrition({ request, env }) {
  const url = new URL(request.url);
  if (url.pathname === "/api/nutrition/foods") return searchUsdaFoods(request, env);
  if (url.pathname === "/api/nutrition/estimate") return estimateMeal(request);
  return error("not-found", 404, "Nutrition endpoint not found.");
}

async function searchUsdaFoods(request, env) {
  if (request.method !== "GET") return error("method-not-allowed", 405, "Use GET for food search.");
  const query = new URL(request.url).searchParams.get("q") || "";
  if (!validQuery(query)) return error("invalid-query", 400, "Search with 2–80 characters.");
  const key = env.USDA_FDC_API_KEY;
  if (typeof key !== "string" || key.trim().length < 8) return error("usda-not-configured", 503, "USDA FoodData Central search is not configured yet.");

  const endpoint = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  endpoint.searchParams.set("api_key", key.trim());
  endpoint.searchParams.set("query", query.trim());
  endpoint.searchParams.set("pageSize", "10");
  endpoint.searchParams.set("dataType", "Foundation,SR Legacy,Branded");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  const startedAt = Date.now();
  // Failures log the upstream status and rate-limit headers — never the key or the full
  // URL — so Cloudflare's Logs tab shows exactly why a search failed instead of a flat 502.
  const logFailure = (detail) => console.error(`[nutrition] USDA search failed ${detail} ms=${Date.now() - startedAt}`);
  const attempt = () => fetch(endpoint, { method: "GET", headers: { Accept: "application/json" }, redirect: "follow", signal: controller.signal });
  try {
    let upstream;
    try {
      upstream = await attempt();
    } catch (firstError) {
      // Network-level failure opening the connection (DNS/TCP/TLS reset, or a redirect the
      // old strict mode refused to follow): log it, pause briefly, and try once more inside
      // the same 8-second budget before giving up.
      if (controller.signal.aborted) throw firstError;
      logFailure(`attempt=1 error=${String(firstError?.name || "Error")} cause=${String(firstError?.cause?.code || "none")}`);
      await new Promise((resolve) => setTimeout(resolve, 350));
      upstream = await attempt();
    }
    if (!upstream.ok) {
      const status = upstream.status;
      const remaining = upstream.headers.get("X-RateLimit-Remaining");
      logFailure(`status=${status} ratelimit_remaining=${remaining ?? "unknown"}`);
      if (status === 429) return error("usda-rate-limited", 502, "USDA rate limit reached for this API key. Wait about an hour and try again.");
      if (status === 401 || status === 403) return error("usda-key-rejected", 502, "USDA rejected the configured API key.");
      return error("usda-search-unavailable", 502, `USDA FoodData Central could not complete this search (upstream HTTP ${status}).`);
    }
    const data = await upstream.json();
    const foods = Array.isArray(data?.foods) ? data.foods.slice(0, 10).filter((food) => Number.isSafeInteger(food?.fdcId) && typeof food?.description === "string") : [];
    return json({ source: "USDA FoodData Central", foods });
  } catch (err) {
    const timedOut = controller.signal.aborted;
    logFailure(`error=${timedOut ? "TimeoutError" : String(err?.name || "Error")} cause=${timedOut ? "8000ms_abort" : String(err?.cause?.code || "none")}`);
    if (timedOut) return error("usda-search-unavailable", 502, "USDA FoodData Central did not respond within 8 seconds.");
    return error("usda-search-unavailable", 502, "USDA FoodData Central could not complete this search.");
  } finally {
    clearTimeout(timer);
  }
}

async function estimateMeal(request) {
  if (request.method !== "POST") return error("method-not-allowed", 405, "Use POST to request a meal estimate.");
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLocaleLowerCase().includes("application/json")) return error("unsupported-media-type", 415, "Send a JSON meal description.");
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > 8192) return error("request-too-large", 413, "Meal description is too large.");
  let raw;
  try { raw = await request.text(); } catch { return error("invalid-request", 400, "Could not read the meal description."); }
  if (raw.length > 8192) return error("request-too-large", 413, "Meal description is too large.");
  let body;
  try { body = JSON.parse(raw); } catch { return error("invalid-json", 400, "Send valid JSON."); }
  if (!body || typeof body.description !== "string" || body.description.trim().length < 3 || body.description.trim().length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body.description)) {
    return error("invalid-description", 400, "Describe a meal in 3–500 characters.");
  }
  // Deliberately no provider configured yet. Do not persist, log, or fabricate a model estimate.
  return error("nutrition-ai-not-configured", 503, "Text-based nutrition AI is not configured yet. Nothing was estimated or saved.");
}

export const nutritionTestHelpers = { validQuery, foodNutrient };

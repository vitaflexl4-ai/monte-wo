export function nutritionApiBase() {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL;
  return configured ? configured.replace(/\/$/, "") : "https://vitaflex-monte-wo.pages.dev";
}

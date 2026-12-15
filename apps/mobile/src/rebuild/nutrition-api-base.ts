// Metro resolves the platform-specific .web.ts or .native.ts implementation at build time.
// This typed fallback is never used by supported app targets.
export function nutritionApiBase(): string {
  return process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "";
}

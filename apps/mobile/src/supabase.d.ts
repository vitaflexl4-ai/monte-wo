export type SupabaseConfig = { url: string; anonKey: string };
export type SaveResult = { state: 'saved' | 'signed-out' | 'conflict' | 'invalid' | 'retry'; alreadySaved?: boolean; retry: boolean; message?: string };
export function readConfig(env?: Record<string, unknown>): SupabaseConfig | null;
export function sessionUsable(session: unknown, nowSeconds?: number): boolean;
export function buildRequest(
  config: SupabaseConfig | null,
  path: string,
  opts?: { method?: string; body?: unknown; accessToken?: string; headers?: Record<string, string> },
): { url: string; init: { method: string; headers: Record<string, string>; body?: string } };
export function mapQueuedOperation(op: unknown): { ok: boolean; reason?: string; path?: string; body?: unknown };
export function interpretSaveResult(status: number, payload: unknown): SaveResult;
export function saveSession(
  storage: { setItem: (k: string, v: string) => unknown; removeItem: (k: string) => unknown },
  session: unknown,
): unknown;
export function loadSession(storage: { getItem: (k: string) => string | null }): unknown;
export const SESSION_KEY: string;

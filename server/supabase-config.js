const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  },
});

/** Only the intentionally public Supabase URL and publishable key may leave the Pages Function. */
export function publicSupabaseConfig(env = {}) {
  const url = typeof env.MONTE_WO_SUPABASE_URL === 'string' ? env.MONTE_WO_SUPABASE_URL.trim() : '';
  const key = typeof env.MONTE_WO_SUPABASE_PUBLISHABLE_KEY === 'string' ? env.MONTE_WO_SUPABASE_PUBLISHABLE_KEY.trim() : '';
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) return null;
  if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key) || /service_role|sb_secret_/i.test(key)) return null;
  return { url, publishableKey: key, signUpEnabled: env.MONTE_WO_SUPABASE_SIGNUP_ENABLED === 'true' };
}

export async function handleSupabaseConfig({ request, env }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method-not-allowed' }, 405, { Allow: 'GET, HEAD' });
  const config = publicSupabaseConfig(env);
  const response = json(config ? { available: true, ...config } : { available: false }, 200);
  return request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response;
}

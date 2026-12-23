const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  },
});

// Public client configuration for the production Pages site. These are not service
// credentials; Supabase RLS and auth policies still protect all private data.
const productionConfig = {
  url: 'https://oldohuuwqxcsgjotrfat.supabase.co',
  publishableKey: 'sb_publishable_heka8CXXaLUXFzNmw7vD_g_kizBtpjQ',
};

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
  // Pin the public production project rather than trusting stale Pages bindings.
  // Other hosts remain opt-in via environment variables. An explicit false
  // still lets operators turn off the signup UI on production.
  const isProduction = new URL(request.url).hostname === 'vitaflex-monte-wo.pages.dev';
  const config = isProduction
    ? { ...productionConfig, signUpEnabled: env?.MONTE_WO_SUPABASE_SIGNUP_ENABLED !== 'false' }
    : publicSupabaseConfig(env);
  const response = json(config ? { available: true, ...config } : { available: false }, 200);
  return request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response;
}

import { createClient } from '@supabase/supabase-js';

function isValidEnvValue(value) {
  return (
    Boolean(value) &&
    !value.includes('your_supabase') &&
    !value.includes('your-project')
  );
}

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim() || '';

  return {
    url,
    anonKey,
    configured:
      isValidEnvValue(url) &&
      url.startsWith('https://') &&
      isValidEnvValue(anonKey),
  };
}

export function isSupabaseConfigured() {
  return getSupabaseConfig().configured;
}

/**
 * Creates a user-scoped Supabase client using the caller's verified JWT access token.
 * PostgreSQL Row Level Security (auth.uid()) enforces ownership on every query and RPC.
 */
export function createSupabaseClientForToken(accessToken) {
  const { url, anonKey, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error(
      'Supabase is not configured on the server. Set SUPABASE_URL and SUPABASE_ANON_KEY in server/.env.'
    );
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: accessToken
        ? {
            Authorization: `Bearer ${accessToken}`,
          }
        : {},
    },
  });
}

/**
 * Verifies a Supabase Auth JWT access token with Supabase Auth and returns the authenticated user.
 */
export async function verifySupabaseUser(accessToken) {
  const { url, anonKey, configured } = getSupabaseConfig();
  if (!configured) {
    return {
      user: null,
      error: {
        code: 'SUPABASE_NOT_CONFIGURED',
        status: 503,
        message:
          'Supabase is not configured on the server. Set SUPABASE_URL and SUPABASE_ANON_KEY in server/.env.',
      },
    };
  }

  const client = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data?.user) {
    return {
      user: null,
      error: {
        code: 'INVALID_TOKEN',
        status: 401,
        message: error?.message || 'Invalid or expired authentication token.',
      },
    };
  }

  return { user: data.user, error: null };
}

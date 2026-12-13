import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

function isRealValue(val) {
  return (
    Boolean(val) &&
    !val.includes('your_supabase') &&
    !val.includes('your-project')
  );
}

export const isSupabaseConfigured =
  isRealValue(supabaseUrl) &&
  supabaseUrl.startsWith('https://') &&
  isRealValue(supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

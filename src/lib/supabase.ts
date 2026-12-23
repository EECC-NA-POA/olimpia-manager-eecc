import { createClient } from '@supabase/supabase-js';
import { requireSupabaseEnv } from './requireSupabaseEnv';

const { url: supabaseUrl, anonKey: supabaseAnonKey } = requireSupabaseEnv(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const AUTH_STORAGE_KEY = 'olimpics_auth_token';

// Create SINGLE Supabase client instance
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    storageKey: AUTH_STORAGE_KEY,
    storage: window.localStorage,
    autoRefreshToken: true,
    detectSessionInUrl: false, // Disable to prevent conflicts
    flowType: 'pkce'
  },
  db: {
    // Em sinal ruim o pedido fica pendurado por minutos. Cancelado, ele não acorda depois e
    // grava um valor velho por cima do que a pessoa já corrigiu.
    timeout: 30_000,
  },
  global: {
    headers: {
      'X-Client-Info': 'olimpics-app-v2',
    }
  }
});

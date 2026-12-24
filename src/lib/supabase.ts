import { createClient } from '@supabase/supabase-js';
import { requireSupabaseEnv } from './requireSupabaseEnv';
import { createSessionFetch } from './sessionFetch';

const { url: supabaseUrl, anonKey: supabaseAnonKey } = requireSupabaseEnv(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

console.log('🔧 Supabase Configuration:', {
  url: supabaseUrl,
  hasAnonKey: !!supabaseAnonKey,
  anonKeyLength: supabaseAnonKey.length,
  timestamp: new Date().toISOString()
});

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
    fetch: createSessionFetch(AUTH_STORAGE_KEY, supabaseAnonKey),
    headers: {
      'X-Client-Info': 'olimpics-app-v2',
    }
  }
});

// Debug session state
const debugSession = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    console.log('🔍 Session Debug:', {
      hasSession: !!session,
      userId: session?.user?.id || 'null',
      email: session?.user?.email || 'none',
      expiresAt: session?.expires_at ? new Date(session.expires_at * 1000).toISOString() : 'none',
      error: error?.message || 'none'
    });
    return session;
  } catch (error) {
    console.error('❌ Session debug error:', error);
    return null;
  }
};

// Session recovery with retry logic
export const recoverSession = async (maxRetries = 3) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`🔄 Session recovery attempt ${attempt}/${maxRetries}`);
      const session = await debugSession();

      if (session) {
        console.log('✅ Session recovered successfully');
        return session;
      }

      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    } catch (error) {
      console.error(`❌ Recovery attempt ${attempt} failed:`, error);
    }
  }

  console.log('❌ Session recovery failed after all attempts');
  return null;
};

// Initialize and debug on startup
debugSession();

import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith('sb_publishable_') || value.startsWith('sb_secret_');
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    // New Supabase API keys are opaque strings, not bearer JWTs.
    if (isNewSupabaseApiKey(supabaseKey) && headers.get('Authorization') === `Bearer ${supabaseKey}`) {
      headers.delete('Authorization');
    }

    headers.set('apikey', supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

type EnvMap = Record<string, string | undefined>;

/**
 * Resolve the public Supabase settings.
 *
 * Vite bakes VITE_* values in at build time, so those are the ones the browser
 * can see. process.env is only read when it actually exists (server/SSR) — the
 * old `import.meta.env.X || process.env.X` fallback touched `process` in the
 * browser too, which threw "process is not defined" before the helpful
 * "missing environment variable" message could ever be shown.
 *
 * Both the newer "publishable" key and the older "anon" key names are accepted,
 * so a project configured under either naming scheme still starts.
 */
function readSupabaseEnv(): { url?: string; key?: string; missing: string[] } {
  const viteEnv = ((import.meta as unknown as { env?: EnvMap }).env) ?? {};
  const nodeEnv: EnvMap = typeof process !== 'undefined' ? ((process.env ?? {}) as EnvMap) : {};

  const pick = (...names: string[]): string | undefined => {
    for (const name of names) {
      const value = viteEnv[name] ?? nodeEnv[name];
      if (typeof value === 'string' && value.trim() !== '') return value.trim();
    }
    return undefined;
  };

  const url = pick('VITE_SUPABASE_URL', 'SUPABASE_URL');
  const key = pick(
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_ANON_KEY',
  );

  const missing: string[] = [];
  if (!url) missing.push('VITE_SUPABASE_URL');
  if (!key) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  return { url, key, missing };
}

function buildConfigMessage(_missing: string[]): string {
  // Shown to visitors, so keep the product name and hide the internal details.
  return 'Sign-in is temporarily unavailable. AuraBoost sign-in settings are missing. Please try again later or contact support.';
}

/**
 * Null when the client can be built, otherwise the exact reason it cannot.
 * Callers (the sign-in and sign-up screen in particular) render this message
 * instead of letting the throw take down the whole route.
 */
export const supabaseConfigError: string | null = (() => {
  const { missing } = readSupabaseEnv();
  return missing.length ? buildConfigMessage(missing) : null;
})();

export function createSupabaseClient() {
  const { url, key, missing } = readSupabaseEnv();

  if (!url || !key) {
    const message = buildConfigMessage(missing);
    console.error(`[AuraBoost auth] Missing environment variable(s): ${missing.join(', ')}`);
    throw new Error(message);
  }

  return createClient<Database>(url, key, {
    global: {
      fetch: createSupabaseFetch(key),
    },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Exchange the one-time code returned by Google OAuth on first return.
      // PKCE is the current Supabase flow and avoids double code exchange.
      detectSessionInUrl: true,
      flowType: 'pkce',
    }
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";
export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});

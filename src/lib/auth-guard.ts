import { supabase } from "@/integrations/supabase/client";

/**
 * Cached sign-in check for the dashboard shell.
 *
 * The router runs `beforeLoad` on every navigation. Asking Supabase for the
 * user and the profile on every click made page switches feel slow. The answer
 * is now safe to reuse for a short time, so a click renders at once.
 */

const MAX_AGE_MS = 60_000;

type GuardedUser = { id: string; email?: string | null; [key: string]: unknown };

type CacheEntry = { userId: string; checkedAt: number; user: GuardedUser };

let cache: CacheEntry | null = null;
let inflight: Promise<CacheEntry | { denied: true }> | null = null;

/** Clear the cache after a sign-in or sign-out. */
export function resetAuthGuard() {
  cache = null;
  inflight = null;
}

/** The signed-in, active customer, or null. Reuses a recent answer. */
export async function getGuardedUser(): Promise<GuardedUser | null> {
  const now = Date.now();
  if (cache && now - cache.checkedAt < MAX_AGE_MS) return cache.user;
  if (inflight) {
    const result = await inflight;
    return "denied" in result ? null : result.user;
  }

  inflight = (async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return { denied: true as const };

    // Google already verified the address, so only email accounts wait for a code.
    const provider = data.user.app_metadata?.provider ?? "email";
    if (provider === "email" && !data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      return { denied: true as const };
    }

    const { data: profile, error: profileError } = await supabase
      .from("customer_profiles")
      .select("status")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (profileError || !profile || profile.status !== "active") {
      await supabase.auth.signOut();
      return { denied: true as const };
    }

    return {
      userId: data.user.id,
      checkedAt: Date.now(),
      user: data.user as unknown as GuardedUser,
    };
  })();

  try {
    const result = await inflight;
    if ("denied" in result) return null;
    cache = result;
    return result.user;
  } finally {
    inflight = null;
  }
}

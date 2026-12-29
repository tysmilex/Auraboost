import { supabase } from "@/integrations/supabase/client";

/**
 * Cached sign-in check for the dashboard shell.
 *
 * The router runs `beforeLoad` on every navigation. Asking Supabase for the
 * user and the profile on every click made page switches feel slow. The answer
 * is now safe to reuse for a short time, so a click renders at once.
 *
 * A missing profile row or a temporary profile read failure must never sign a
 * customer out. Only an explicitly suspended or banned profile is blocked.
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

async function readProfileStatus(userId: string): Promise<string | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { data, error } = await supabase
        .from("customer_profiles")
        .select("status")
        .eq("user_id", userId)
        .maybeSingle();
      if (!error) return data ? String((data as any).status ?? "active") : null;
    } catch {
      /* retry once below */
    }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 350));
  }
  // Unknown after retry: do not lock the customer out of their own account.
  return null;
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
    // Wait for Supabase to finish restoring the session from storage/callback.
    let sessionUser: GuardedUser | null = null;
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (session?.user) sessionUser = session.user as unknown as GuardedUser;
    } catch {
      sessionUser = null;
    }

    let user: GuardedUser | null = sessionUser;
    try {
      const { data, error } = await supabase.auth.getUser();
      if (data?.user) user = data.user as unknown as GuardedUser;
      else if (error && !user) return { denied: true as const };
    } catch {
      // A temporary network failure while validating the token should not send a
      // just-signed-in Google customer back to the login page.
      if (!user) return { denied: true as const };
    }
    if (!user) return { denied: true as const };

    // Google already verified the address, so only email accounts wait for a code.
    const provider = String((user.app_metadata as any)?.provider ?? "email");
    if (provider === "email" && !user.email_confirmed_at && !user.confirmed_at) {
      await supabase.auth.signOut().catch(() => {});
      return { denied: true as const };
    }

    // Only an explicit suspension or ban blocks access. Missing profile rows and
    // transient read errors are treated as an active account.
    const status = await readProfileStatus(user.id);
    if (status === "suspended" || status === "banned") {
      await supabase.auth.signOut().catch(() => {});
      return { denied: true as const };
    }

    return {
      userId: user.id,
      checkedAt: Date.now(),
      user,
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

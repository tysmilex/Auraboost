import { createServerFn } from "@tanstack/react-start";

/** Active Users always reads 2,400 + the current number of active profiles. */
export const ACTIVE_USERS_BASE = 2400;

/** Completion Rate is a fixed display value. */
export const COMPLETION_RATE = 95;

export type PlatformStats = {
  /** Fixed baseline plus customers whose profile is active. */
  activeUsers: number;
  /** Every order recorded by the ordering system. */
  totalOrders: number;
  /** Fixed completion-rate percentage. */
  completionRate: number;
  /** True when the numbers come from the database rather than the fallback. */
  available: boolean;
};

export const PLATFORM_STATS_FALLBACK: PlatformStats = {
  activeUsers: ACTIVE_USERS_BASE,
  totalOrders: 0,
  completionRate: COMPLETION_RATE,
  available: false,
};

/**
 * Homepage statistics. Read with the service-role client because orders and
 * profiles are protected by row-level security; only aggregate counts leave the
 * server — never a customer record.
 */
export const getPlatformStats = createServerFn({ method: "GET" }).handler(
  async (): Promise<PlatformStats> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      const [users, orders] = await Promise.all([
        supabaseAdmin
          .from("customer_profiles")
          .select("user_id", { count: "exact", head: true })
          .eq("status", "active"),
        supabaseAdmin.from("orders").select("id", { count: "exact", head: true }),
      ]);

      if (users.error || orders.error) return PLATFORM_STATS_FALLBACK;

      return {
        activeUsers: ACTIVE_USERS_BASE + (users.count ?? 0),
        totalOrders: orders.count ?? 0,
        completionRate: COMPLETION_RATE,
        available: true,
      };
    } catch {
      // A database hiccup must never break the marketing page.
      return PLATFORM_STATS_FALLBACK;
    }
  },
);

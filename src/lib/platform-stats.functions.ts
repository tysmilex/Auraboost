import { createServerFn } from "@tanstack/react-start";

export type PlatformStats = {
  /** Registered customers whose profile is active. */
  activeUsers: number;
  /** Orders that reached status "completed". */
  completedOrders: number;
  /** Every order ever placed, whatever its status. */
  totalOrders: number;
  /** completedOrders / totalOrders as a percentage, or null when there are no orders yet. */
  completionRate: number | null;
  /** True when the numbers come from the database rather than the fallback. */
  available: boolean;
};

const UNAVAILABLE: PlatformStats = {
  activeUsers: 0,
  completedOrders: 0,
  totalOrders: 0,
  completionRate: null,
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

      const [users, completed, total] = await Promise.all([
        supabaseAdmin
          .from("customer_profiles")
          .select("user_id", { count: "exact", head: true })
          .eq("status", "active"),
        supabaseAdmin
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("status", "completed"),
        supabaseAdmin.from("orders").select("id", { count: "exact", head: true }),
      ]);

      if (users.error || completed.error || total.error) return UNAVAILABLE;

      const totalOrders = total.count ?? 0;
      const completedOrders = completed.count ?? 0;

      return {
        activeUsers: users.count ?? 0,
        completedOrders,
        totalOrders,
        completionRate:
          totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 1000) / 10 : null,
        available: true,
      };
    } catch {
      // A database hiccup must never break the marketing page.
      return UNAVAILABLE;
    }
  },
);

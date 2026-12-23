import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Customer order reads.
 *
 * The `orders` table is intentionally server-only: browsers have no SELECT grant
 * on it, so any direct `supabase.from("orders")` call from a page fails with
 * HTTP 403. These server functions read the caller's own rows with the service
 * client, always filtered by the authenticated user id, and return only the
 * columns a customer is allowed to see.
 */

const ORDER_COLUMNS =
  "id, link, quantity, price, status, provider_status, provider_order_id, start_count, remains, error_message, created_at, dripfeed, dripfeed_runs, dripfeed_interval, dripfeed_batch_quantity, services(platform, name)";

export const listMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { orders: data ?? [] };
  });

export const getMyDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [wallet, statuses, recent, recentTransactions] = await Promise.all([
      supabaseAdmin.from("wallets").select("balance").eq("user_id", context.userId).maybeSingle(),
      supabaseAdmin.from("orders").select("status").eq("user_id", context.userId),
      supabaseAdmin
        .from("orders")
        .select(ORDER_COLUMNS)
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(5),
      supabaseAdmin
        .from("transactions")
        .select("id,type,amount,description,created_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    if (statuses.error) throw new Error(statuses.error.message);
    if (recent.error) throw new Error(recent.error.message);
    if (recentTransactions.error) throw new Error(recentTransactions.error.message);

    const all = statuses.data ?? [];
    return {
      balance: Number(wallet.data?.balance ?? 0),
      totalOrders: all.length,
      completed: all.filter((o) => o.status === "completed").length,
      pending: all.filter((o) => o.status === "pending" || o.status === "processing").length,
      recent: recent.data ?? [],
      recentTransactions: recentTransactions.data ?? [],
    };
  });

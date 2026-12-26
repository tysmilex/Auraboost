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
  "id, link, quantity, price, status, provider_status, provider_order_id, start_count, remains, error_message, refunded_amount, created_at, dripfeed, dripfeed_runs, dripfeed_interval, dripfeed_batch_quantity, services(platform, name)";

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

export type CancelOrderResult =
  | { ok: true; status: "cancelled" | "failed"; refunded: number; message: string }
  | { ok: false; code: "ineligible" | "supplier_unavailable" | "pending_confirmation" | "error"; error: string };

export const cancelMyOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { orderId: string }) => {
    if (!d?.orderId) throw new Error("Missing order id");
    return { orderId: String(d.orderId) };
  })
  .handler(async ({ data, context }): Promise<CancelOrderResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      checkSupplierBeforeCancel,
      localCancelIneligibleMessage,
      parseCancelResponse,
    } = await import("./marketplace/cancel-rules");

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(
        "id, user_id, status, provider, provider_order_id, quantity, price, refunded_amount, provider_status, admin_notes",
      )
      .eq("id", data.orderId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) return { ok: false, code: "error", error: error.message };
    if (!order) return { ok: false, code: "ineligible", error: "Order not found." };

    const price = Number((order as any).price ?? 0);
    const alreadyRefunded = Number((order as any).refunded_amount ?? 0);
    const localMessage = localCancelIneligibleMessage(String((order as any).status), alreadyRefunded, price);
    if (localMessage) return { ok: false, code: "ineligible", error: localMessage };

    const rpc = (supabaseAdmin.rpc as any).bind(supabaseAdmin) as any;
    const providerCode = String((order as any).provider ?? "n1panel");
    const providerOrderId = String((order as any).provider_order_id ?? "");
    const quantity = Number((order as any).quantity ?? 0);
    const cancelAlreadyRequested = /cancel\s*request(ed)?/i.test(String((order as any).provider_status ?? ""));
    const cleanProviderError = (value: unknown) => String(value ?? "").trim().replace(/[.\s]+$/, "");
    const addAdminNote = (existing: unknown, note: string) =>
      [String(existing ?? "").trim(), note].filter(Boolean).join("\n");

    async function finalize(providerStatus: string | null, note: string): Promise<CancelOrderResult> {
      const { data: cancelled, error: rpcErr } = await rpc("customer_cancel_order", {
        p_order_id: (order as any).id,
        p_user_id: context.userId,
        p_provider_status: providerStatus,
        p_note: note,
      });
      if (rpcErr) {
        return {
          ok: false,
          code: "error",
          error: `The order could not be cancelled, and your wallet was not refunded: ${rpcErr.message}`,
        };
      }
      const row = Array.isArray(cancelled) ? cancelled[0] : cancelled;
      const refundedTotal = Number(row?.refunded_amount ?? price);
      return {
        ok: true,
        status: "cancelled",
        refunded: Math.max(0, refundedTotal - alreadyRefunded),
        message: "Your order was cancelled and the amount was returned to your wallet.",
      };
    }

    // Never submitted to the supplier: nothing is running, so cancel at once.
    if (!providerOrderId) {
      return finalize(null, `Customer cancelled the order before supplier submission (${new Date().toISOString()}). Refund: wallet.`);
    }

    let callProvider: (code: string, body: Record<string, string | number>) => Promise<any>;
    let applyStatusUpdate: (admin: any, row: any, res: any, opts?: { customerCancel?: boolean }) => Promise<void>;
    try {
      ({ callProvider } = await import("@/lib/providers/provider.server"));
      ({ applyStatusUpdate } = await import("@/lib/smm.functions"));
    } catch {
      return { ok: false, code: "supplier_unavailable", error: "We could not reach the supplier check right now. Nothing was changed." };
    }

    // 1. Verify the supplier status before promising a cancellation.
    let supplierStatus: any;
    try {
      supplierStatus = await callProvider(providerCode, { action: "status", order: providerOrderId });
    } catch {
      return {
        ok: false,
        code: "supplier_unavailable",
        error: "We could not check this order with the supplier right now. Nothing was changed. Please try again in a moment.",
      };
    }

    const before = checkSupplierBeforeCancel(supplierStatus, quantity);
    if (before.kind === "cancelled") {
      await applyStatusUpdate(supabaseAdmin, order, supplierStatus, { customerCancel: true });
      return {
        ok: true,
        status: "cancelled",
        refunded: Math.max(0, price - alreadyRefunded),
        message: "The supplier had already cancelled this order. The order amount was returned to your wallet.",
      };
    }
    if (before.kind === "failed") {
      await applyStatusUpdate(supabaseAdmin, order, supplierStatus, { customerCancel: true });
      return {
        ok: true,
        status: "failed",
        refunded: Math.max(0, price - alreadyRefunded),
        message: "The supplier had already marked this order as failed. The order amount was returned to your wallet.",
      };
    }
    if (!before.eligible) {
      if (before.kind !== "unknown") await applyStatusUpdate(supabaseAdmin, order, supplierStatus);
      return { ok: false, code: "ineligible", error: before.message };
    }

    if (cancelAlreadyRequested) {
      return {
        ok: false,
        code: "pending_confirmation",
        error:
          "A cancellation request is already waiting for the supplier to confirm. No refund has been issued yet. We will keep checking and refund it to your wallet automatically once the supplier confirms.",
      };
    }

    // 2. Ask the supplier to cancel. A refusal means it has started or cannot be cancelled.
    let cancelResponse: any;
    try {
      cancelResponse = await callProvider(providerCode, { action: "cancel", orders: providerOrderId });
    } catch (e: any) {
      const reason = cleanProviderError(e?.message ?? e);
      return {
        ok: false,
        code: "ineligible",
        error: `The supplier did not allow this cancellation${reason ? `: ${reason}` : ""}. The order may already be processing, so no refund was issued.`,
      };
    }
    const parsed = parseCancelResponse(cancelResponse, providerOrderId);
    if (!parsed.accepted) {
      const reason = cleanProviderError(parsed.error);
      return {
        ok: false,
        code: "ineligible",
        error: `The supplier did not allow this cancellation${reason ? `: ${reason}` : ""}. The order may already be processing, so no refund was issued.`,
      };
    }

    // 3. Confirm the supplier really cancelled it before the wallet is refunded.
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    let confirmed = false;
    let latest: any = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      if (attempt > 0) await sleep(attempt < 3 ? 600 : 1000);
      try {
        latest = await callProvider(providerCode, { action: "status", order: providerOrderId });
      } catch {
        continue;
      }
      const after = checkSupplierBeforeCancel(latest, quantity);
      if (after.kind === "cancelled") {
        confirmed = true;
        break;
      }
      if (after.kind === "failed") {
        await applyStatusUpdate(supabaseAdmin, order, latest, { customerCancel: true });
        return {
          ok: true,
          status: "failed",
          refunded: Math.max(0, price - alreadyRefunded),
          message: "The supplier marked this order as failed. The order amount was returned to your wallet.",
        };
      }
      if (after.kind === "started" || after.kind === "completed" || after.kind === "partial") {
        await applyStatusUpdate(supabaseAdmin, order, latest);
        return {
          ok: false,
          code: "ineligible",
          error: `${after.message} The cancellation was too late, so no refund was issued.`,
        };
      }
    }
    if (!confirmed) {
      // The supplier accepted a cancel request but has not cancelled it yet.
      // Record the request so the same customer cannot send duplicate requests,
      // and do not refund until the supplier confirms the cancellation.
      const requestNote = `Customer requested cancellation at ${new Date().toISOString()}. Supplier ${providerCode} order ${providerOrderId} accepted the cancel request (reply: ${JSON.stringify(cancelResponse)}), but its status is still "${String(latest?.status ?? "unknown")}". No refund has been issued yet.`;
      await supabaseAdmin
        .from("orders")
        .update({
          provider_status: "Cancel requested",
          admin_notes: addAdminNote((order as any).admin_notes, requestNote),
          updated_at: new Date().toISOString(),
        })
        .eq("id", (order as any).id);
      return {
        ok: false,
        code: "pending_confirmation",
        error:
          "The supplier accepted the cancellation request, but the order is not marked cancelled yet. No refund has been issued yet. We will keep checking and refund it to your wallet automatically once the supplier confirms.",
      };
    }

    return finalize(
      String(latest?.status ?? "Canceled").trim() || "Canceled",
      `Customer cancelled order at ${new Date().toISOString()}. Supplier ${providerCode} order ${providerOrderId} confirmed "${String(latest?.status ?? "Canceled")}" before start. Refund: wallet.`,
    );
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

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { displayPlatform } from "./taxonomy";
import { validateOrderLink } from "./order-input";
import { validateDripfeed, type DripfeedSettings } from "./dripfeed";

/**
 * Marketplace order submission.
 *
 *  1. Check the product, platform link, quantity and optional drip-feed input.
 *  2. Refuse a repeat of the same order inside 90 seconds.
 *  3. Debit and create the order atomically with the database RPC.
 *  4. Refund at once if the charge is below the minimum.
 *  5. Submit with the product's exact mapped supplier service ID.
 *  6. Send drip-feed parameters only when the database stored a valid drip-feed.
 *  7. Refund the full amount if the supplier rejects the order.
 */
export const placeMarketplaceOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      productId: string;
      link: string;
      quantity: number;
      dripfeed?: DripfeedSettings | null;
    }) => {
      if (!d.productId) throw new Error("Choose a service first.");
      if (!d.link || d.link.trim().length < 2) throw new Error("A valid link is required.");
      if (d.link.length > 500) throw new Error("That link is too long.");
      if (!Number.isInteger(d.quantity) || d.quantity <= 0) throw new Error("Invalid quantity.");
      let dripfeed: DripfeedSettings | null = null;
      if (d.dripfeed) {
        const runs = Number(d.dripfeed.runs);
        const interval = Number(d.dripfeed.interval);
        const check = validateDripfeed({
          supported: true,
          quantity: d.quantity,
          runs,
          interval,
        });
        if (!check.ok) throw new Error(check.error);
        dripfeed = { runs, interval };
      }
      return { productId: d.productId, link: d.link, quantity: d.quantity, dripfeed };
    },
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { callProvider, loadProvider } = await import("@/lib/providers/provider.server");

    const { data: product, error: productError } = await supabaseAdmin
      .from("products")
      .select("id, platform, category, display_name, is_active, provider")
      .eq("id", data.productId)
      .maybeSingle();
    if (productError || !product || !product.is_active) {
      return { ok: false as const, error: "This service is not available right now." };
    }

    const platform = displayPlatform(product.platform, product.category, product.display_name);
    const linkCheck = validateOrderLink(data.link, platform);
    if (!linkCheck.ok) return { ok: false as const, error: linkCheck.error };

    const since = new Date(Date.now() - 90_000).toISOString();
    const { data: recent } = await supabaseAdmin
      .from("orders")
      .select("id")
      .eq("user_id", context.userId)
      .eq("product_id", data.productId)
      .eq("link", linkCheck.value)
      .eq("quantity", data.quantity)
      .in("status", ["pending", "processing", "completed"])
      .gte("created_at", since)
      .limit(1);
    if (recent?.length) {
      return {
        ok: false as const,
        error: "This order was just placed. Check your Orders page before trying again.",
      };
    }

    // Read the live supplier dollar rate just before charging, so the order
    // snapshot stores the exact rate that was locked for this order.
    let fxRateBeforeOrder: number | null = null;
    try {
      const productProvider = String((product as any).provider ?? "n1panel");
      const { data: provRow } = await supabaseAdmin
        .from("providers")
        .select("fx_rate_to_ngn")
        .eq("code", productProvider)
        .maybeSingle();
      const r = Number((provRow as any)?.fx_rate_to_ngn);
      if (Number.isFinite(r) && r > 0) fxRateBeforeOrder = r;
    } catch {
      /* snapshot falls back to the cost-derived rate */
    }

    // Bind the client so the rpc method keeps `this.rest`.
    const rpc = (supabaseAdmin.rpc as any).bind(supabaseAdmin) as any;
    const { data: order, error } = await rpc("place_product_order", {
      p_user_id: context.userId,
      p_product_id: data.productId,
      p_link: linkCheck.value,
      p_quantity: data.quantity,
      p_dripfeed: Boolean(data.dripfeed),
      p_runs: data.dripfeed?.runs ?? null,
      p_interval: data.dripfeed?.interval ?? null,
    });
    if (error) return { ok: false as const, error: error.message };

    const price = Number((order as any).price);
    if (!Number.isFinite(price) || price < 1) {
      await supabaseAdmin.rpc("refund_order_to_total", {
        p_order_id: (order as any).id,
        p_target_total: price,
        p_reason: "Refund: order amount is below the N1.00 minimum",
        p_new_status: "failed",
      });
      return {
        ok: false as const,
        error: "This quantity is below the minimum charge. Increase the quantity and try again.",
      };
    }

    const providerCode = String((order as any).provider ?? "n1panel");
    const dripfeed = Boolean((order as any).dripfeed);

    // Lock and save the exchange rate, USD price, NGN price, supplier cost and
    // profit for this order. Later rate changes never touch this snapshot.
    {
      const { recordOrderFxSnapshot } = await import("@/lib/order-fx.server");
      await recordOrderFxSnapshot(supabaseAdmin, order, providerCode, fxRateBeforeOrder);
    }

    // Check the supplier balance first. An order accepted by the supplier with too
    // little balance can be cancelled later by the supplier. Refuse it here and
    // refund the wallet so the customer never waits on an order that cannot run.
    let lowBalanceMessage: string | null = null;
    try {
      const provider = await loadProvider(providerCode);
      const balanceRes = await callProvider(providerCode, { action: "balance" });
      const available = Number(balanceRes?.balance);
      if (Number.isFinite(available)) {
        const balanceCurrency = String(balanceRes?.currency ?? provider.currency ?? "USD").toUpperCase();
        const fx = Number(provider.fx_rate_to_ngn ?? 0);
        const costNgn = Number((order as any).provider_cost_ngn ?? 0);
        const needed = balanceCurrency === "NGN" ? costNgn : costNgn / (fx > 0 ? fx : 1);
        if (needed > 0 && available + 1e-9 < needed) {
          lowBalanceMessage =
            "The supplier account does not have enough balance for this order right now. The order was not submitted, and your wallet has been refunded.";
        }
      }
    } catch {
      // If the balance cannot be read, try the order normally. A failed add is refunded below.
    }
    if (lowBalanceMessage) {
      await supabaseAdmin
        .from("orders")
        .update({
          error_message: lowBalanceMessage,
          admin_notes: `Order not sent. Supplier balance is too low for the order cost.`,
          provider_status: "Not submitted",
          updated_at: new Date().toISOString(),
        })
        .eq("id", (order as any).id);
      const { error: refundErr } = await supabaseAdmin.rpc("refund_order_to_total", {
        p_order_id: (order as any).id,
        p_target_total: price,
        p_reason: "Refund: supplier balance is too low",
        p_new_status: "failed",
      });
      if (refundErr) console.error("[placeMarketplaceOrder] refund failed for order", (order as any).id, refundErr.message);
      return { ok: false as const, error: lowBalanceMessage };
    }

    try {
      const providerBody: Record<string, string | number> = {
        action: "add",
        service: (order as any).provider_service_id_snapshot,
        link: (order as any).link,
        quantity: (order as any).quantity,
      };
      // N1 Panel / standard SMM v2 drip-feed fields: runs = batches, interval = minutes.
      // Only sent when the database accepted the service as drip-feed capable.
      if (dripfeed) {
        providerBody.dripfeed = 1;
        providerBody.runs = Number((order as any).dripfeed_runs);
        providerBody.interval = Number((order as any).dripfeed_interval);
      }
      const res = await callProvider(providerCode, providerBody);
      const providerOrderId = String(res.order ?? res.orderId ?? "");
      if (!providerOrderId) throw new Error("Provider did not return an order id");

      await supabaseAdmin
        .from("orders")
        .update({
          provider_order_id: providerOrderId,
          provider: providerCode,
          provider_status: "Pending",
          status: "processing",
          provider_raw: res,
          last_synced_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as any)
        .eq("id", (order as any).id);

      return { ok: true as const, order: { ...(order as any), provider_order_id: providerOrderId } };
    } catch (e: any) {
      const providerError = String(e?.message ?? e);
      const outOfFunds = /not enough funds|insufficient (funds|balance)/i.test(providerError);
      const customerMessage = outOfFunds
        ? "The supplier account does not have enough balance for this order right now. The order was not submitted, and your wallet has been refunded."
        : "We couldn't process this order right now, and your wallet has been refunded. Please try again later.";
      await supabaseAdmin
        .from("orders")
        .update({
          error_message: customerMessage,
          admin_notes: `Provider submit failed: ${providerError}`,
          provider_status: "Rejected",
          updated_at: new Date().toISOString(),
        })
        .eq("id", (order as any).id);

      const { error: refundErr } = await supabaseAdmin.rpc("refund_order_to_total", {
        p_order_id: (order as any).id,
        p_target_total: price,
        p_reason: "Refund: order could not be processed",
        p_new_status: "failed",
      });
      if (refundErr) console.error("[placeMarketplaceOrder] refund failed for order", (order as any).id, refundErr.message);

      return {
        ok: false as const,
        error: customerMessage,
      };
    }
  });

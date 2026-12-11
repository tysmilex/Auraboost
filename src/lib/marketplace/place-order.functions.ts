import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { displayPlatform } from "./taxonomy";
import { validateOrderLink } from "./order-input";

/**
 * Marketplace order submission.
 *
 * The legacy product-order function debits the wallet and submits the order,
 * but it trusted the browser for the link and had no duplicate guard. This
 * wrapper adds those checks without changing the wallet transaction itself:
 *
 *  1. Check the product, platform link and quantity limit before money moves.
 *  2. Refuse a repeat of the same order inside 90 seconds.
 *  3. Debit and create the order atomically with the database RPC.
 *  4. Refund at once if the charge is below the minimum.
 *  5. Submit with the product's exact mapped supplier service ID.
 *  6. Refund the full amount if the supplier rejects the order.
 */
export const placeMarketplaceOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { productId: string; link: string; quantity: number }) => {
    if (!d.productId) throw new Error("Choose a service first.");
    if (!d.link || d.link.trim().length < 2) throw new Error("A valid link is required.");
    if (d.link.length > 500) throw new Error("That link is too long.");
    if (!Number.isInteger(d.quantity) || d.quantity <= 0) throw new Error("Invalid quantity.");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { callProvider } = await import("@/lib/providers/provider.server");

    const { data: product, error: productError } = await supabaseAdmin
      .from("products")
      .select("id, platform, category, display_name, is_active")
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

    const { data: order, error } = await supabaseAdmin.rpc("place_product_order", {
      p_user_id: context.userId,
      p_product_id: data.productId,
      p_link: linkCheck.value,
      p_quantity: data.quantity,
    });
    if (error) return { ok: false as const, error: error.message };

    const price = Number((order as any).price);
    if (!Number.isFinite(price) || price < 1) {
      await supabaseAdmin.rpc("refund_order_to_total", {
        p_order_id: (order as any).id,
        p_target_total: price,
        p_reason: "Refund: order amount is below the N1.00 minimum",
        p_new_status: "cancelled",
      });
      return {
        ok: false as const,
        error: "This quantity is below the minimum charge. Increase the quantity and try again.",
      };
    }

    const providerCode = String((order as any).provider ?? "thekclaut");
    try {
      const res = await callProvider(providerCode, {
        action: "add",
        service: (order as any).provider_service_id_snapshot,
        link: (order as any).link,
        quantity: (order as any).quantity,
      });
      const providerOrderId = String(res.order ?? res.orderId ?? "");
      if (!providerOrderId) throw new Error("Provider did not return an order id");

      await supabaseAdmin
        .from("orders")
        .update({
          provider_order_id: providerOrderId,
          provider: providerCode,
          provider_status: "Pending",
          status: "processing",
          last_synced_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", (order as any).id);

      return { ok: true as const, order: { ...(order as any), provider_order_id: providerOrderId } };
    } catch (e: any) {
      await supabaseAdmin
        .from("orders")
        .update({
          error_message: "We couldn't process this order, and your wallet has been refunded.",
          admin_notes: `Provider submit failed: ${e.message}`,
          updated_at: new Date().toISOString(),
        })
        .eq("id", (order as any).id);

      const { error: refundErr } = await supabaseAdmin.rpc("refund_order_to_total", {
        p_order_id: (order as any).id,
        p_target_total: price,
        p_reason: "Refund: order could not be processed",
        p_new_status: "cancelled",
      });
      if (refundErr) console.error("[placeMarketplaceOrder] refund failed for order", (order as any).id, refundErr.message);

      return {
        ok: false as const,
        error: "We couldn't process this order right now, and your wallet has been refunded. Please try again later.",
      };
    }
  });

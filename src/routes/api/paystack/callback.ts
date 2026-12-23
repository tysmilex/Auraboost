import { createFileRoute } from "@tanstack/react-router";
import { cleanPaystackReference } from "@/lib/paystack/paystack-rules";

/**
 * Paystack Live callback URL: https://auraboost.online/api/paystack/callback
 *
 * Paystack redirects the customer here with ?reference= or ?trxref=. We verify
 * the payment with Paystack and settle it, then send the customer to the wallet.
 * A redirect is never proof of payment; the wallet confirms again with the
 * signed-in account before it shows a success message.
 */
export const Route = createFileRoute("/api/paystack/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { getSiteUrl, verifyAndSettlePaystackReference } = await import("@/lib/paystack/paystack.server");
        const requestUrl = new URL(request.url);
        const rawReference = requestUrl.searchParams.get("reference") || requestUrl.searchParams.get("trxref") || "";
        const reference = cleanPaystackReference(rawReference);
        const target = new URL("/wallet", getSiteUrl());

        if (!reference) {
          target.searchParams.set("payment", "missing");
          return new Response(null, { status: 302, headers: { Location: target.toString() } });
        }

        target.searchParams.set("reference", reference);
        try {
          const result = await verifyAndSettlePaystackReference(reference);
          if (!result.ok && result.code === "not_configured") {
            target.searchParams.set("payment", "unavailable");
          } else if (!result.ok) {
            target.searchParams.set("payment", "failed");
          } else {
            target.searchParams.set("payment", String(result.status ?? "pending"));
          }
        } catch (error: any) {
          console.error("[paystack callback] settle failed:", String(error?.message ?? error));
          target.searchParams.set("payment", "pending");
        }
        return new Response(null, { status: 302, headers: { Location: target.toString() } });
      },
    },
  },
});

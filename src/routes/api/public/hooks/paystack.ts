import { createFileRoute } from "@tanstack/react-router";

/**
 * Older Paystack webhook URL kept as an alias of /api/paystack/webhook.
 * Use https://auraboost.online/api/paystack/webhook in the Paystack dashboard.
 */
export const Route = createFileRoute("/api/public/hooks/paystack")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handlePaystackWebhook } = await import("@/lib/paystack/paystack-webhook.server");
        return handlePaystackWebhook(request);
      },
    },
  },
});

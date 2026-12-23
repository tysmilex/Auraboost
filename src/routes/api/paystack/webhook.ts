import { createFileRoute } from "@tanstack/react-router";

/** Paystack Live webhook URL: https://auraboost.online/api/paystack/webhook */
export const Route = createFileRoute("/api/paystack/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handlePaystackWebhook } = await import("@/lib/paystack/paystack-webhook.server");
        return handlePaystackWebhook(request);
      },
    },
  },
});

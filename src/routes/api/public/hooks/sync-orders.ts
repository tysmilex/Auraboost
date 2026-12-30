import { createFileRoute } from "@tanstack/react-router";
import { syncOpenOrders } from "@/lib/order-status-sync.server";

export const Route = createFileRoute("/api/public/hooks/sync-orders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { rejectUnlessCron } = await import("@/lib/cron-auth.server");
        const denied = rejectUnlessCron(request);
        if (denied) return denied;
        const result = await syncOpenOrders({ minAgeMs: 0 });
        return Response.json({
          ok: true,
          synced: result.synced,
          failed: result.failed,
          perProvider: result.perProvider,
        });
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/sync-fx-rate")({
  server: {
    handlers: {
      // Scheduled timer: run one exchange-rate monitor cycle (AbokiRate + Aboki Forex API).
      // Display currencies other than NGN (GBP, EUR) are refreshed separately; NGN is owned by
      // the Aboki monitor and is never overwritten with an international mid-market rate.
      POST: async ({ request }) => {
        const { rejectUnlessCron } = await import("@/lib/cron-auth.server");
        const denied = rejectUnlessCron(request);
        if (denied) return denied;
        try {
          const { runScheduledExchangeRateUpdate } = await import("@/lib/fx-monitor.server");
          const result = await runScheduledExchangeRateUpdate();
          const { refreshDisplayRates } = await import("@/lib/fx-display.server");
          const display = await refreshDisplayRates();
          return Response.json({ ...result, display }, { status: result.ok ? 200 : 502 });
        } catch (e: any) {
          return Response.json(
            { ok: false, error: e?.message ?? "fx sync failed" },
            { status: 500 },
          );
        }
      },
    },
  },
});

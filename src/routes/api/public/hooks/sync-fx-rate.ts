import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/sync-fx-rate")({
  server: {
    handlers: {
      // Daily timer: fetch today's dollar -> Naira market rate and update the dollar-priced suppliers.
      POST: async ({ request }) => {
        const { rejectUnlessCron } = await import("@/lib/cron-auth.server");
        const denied = rejectUnlessCron(request);
        if (denied) return denied;
        try {
          const { applyDailyFxRate } = await import("@/lib/fx.server");
          const result = await applyDailyFxRate();
          return Response.json(result, { status: result.ok ? 200 : 502 });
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

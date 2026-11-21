import { createFileRoute } from "@tanstack/react-router";
import { runCatalogImportAllProviders } from "@/lib/smm.functions";

export const Route = createFileRoute("/api/public/hooks/sync-services")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { rejectUnlessCron } = await import("@/lib/cron-auth.server");
        const denied = rejectUnlessCron(request);
        if (denied) return denied;
        try {
          // Daily cron: refresh prices/limits on existing mappings for EVERY active provider.
          // New services are added by admin via the UI (or the provider-catalog sync hook).
          const results = await runCatalogImportAllProviders({ createNew: false });
          return Response.json({ ok: true, results });
        } catch (e: any) {
          return Response.json({ ok: false, error: e?.message ?? "sync failed" }, { status: 500 });
        }
      },
    },
  },
});

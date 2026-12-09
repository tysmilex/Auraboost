import { createFileRoute } from "@tanstack/react-router";

/**
 * Cron: re-read the N1 Panel catalogue.
 *
 * Import only. New services arrive hidden and unapproved, price changes are
 * recorded and alerted, and nothing is ever published by this job. Publishing
 * stays a decision an administrator makes on the N1 Panel page.
 */
export const Route = createFileRoute("/api/public/hooks/sync-n1-catalogue")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { rejectUnlessCron } = await import("@/lib/cron-auth.server");
        const denied = rejectUnlessCron(request);
        if (denied) return denied;
        const { syncN1Catalogue } = await import("@/lib/n1/n1-sync.server");
        try {
          const result = await syncN1Catalogue();
          return Response.json({ ok: true, ...result });
        } catch (e: any) {
          console.error("sync-n1-catalogue:", e?.message);
          return Response.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
        }
      },
    },
  },
});

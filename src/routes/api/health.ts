import { createFileRoute } from "@tanstack/react-router";

/**
 * GET /api/health — configuration health for the running server.
 *
 * Answers 200 when every required environment variable is set and 503 when one
 * is missing, so a hosting health check, uptime monitor or the Render deploy
 * itself notices a bad configuration instead of customers finding it.
 *
 * Only variable names are reported. No values, lengths or prefixes.
 */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { getEnvStatus } = await import("@/lib/env-check.server");
        const status = getEnvStatus();
        return Response.json(
          {
            ok: status.ok,
            missing: status.missing,
            degraded: status.degraded,
            warnings: status.warnings,
            checkedAt: new Date().toISOString(),
          },
          {
            status: status.ok ? 200 : 503,
            headers: { "cache-control": "no-store" },
          },
        );
      },
    },
  },
});

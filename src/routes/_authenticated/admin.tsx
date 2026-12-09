import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * The old single-page admin was a duplicate of /control-panel and still carried
 * the previous product's branding. Everything it did now lives in the control
 * panel (orders, customers, catalog, providers, financials with deposit
 * approvals, audit log, alerts and settings), so /admin forwards there.
 */
export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin | AuraBoost" }, { name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: () => {
    throw redirect({ to: "/control-panel", replace: true });
  },
  component: () => null,
});

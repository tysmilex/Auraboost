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
    // On the live customer website, send administrators to the separate admin website.
    if (typeof window !== "undefined" && /^(www\.)?auraboost\.online$/i.test(window.location.hostname)) {
      window.location.replace("https://admin.auraboost.online/control-panel");
      return;
    }
    throw redirect({ to: "/control-panel", replace: true });
  },
  component: () => null,
});

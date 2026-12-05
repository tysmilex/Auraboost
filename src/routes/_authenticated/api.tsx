import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/api")({
  head: () => ({ meta: [{ title: "API — AuraBoost" }] }),
  component: () => <Placeholder title="API" description="Programmatic access to AuraBoost — keys, docs, and usage." />,
});

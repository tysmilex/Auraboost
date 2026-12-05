import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/updates")({
  head: () => ({ meta: [{ title: "Updates — AuraBoost" }] }),
  component: () => <Placeholder title="Updates" description="Product news and service updates." />,
});

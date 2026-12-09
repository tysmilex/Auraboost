import { createFileRoute } from "@tanstack/react-router";
import { Placeholder } from "@/components/engageflow/Placeholder";

export const Route = createFileRoute("/_authenticated/terms")({
  head: () => ({ meta: [{ title: "Terms | AuraBoost" }] }),
  component: () => <Placeholder title="Terms of Service" description="Read the terms that govern your use of AuraBoost." />,
});

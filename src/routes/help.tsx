import { createFileRoute } from "@tanstack/react-router";
import { HelpCentre } from "@/components/site/HelpCentre";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help centre | AuraBoost" },
      { name: "description", content: "Searchable answers to common AuraBoost questions." },
    ],
  }),
  component: HelpCentre,
});

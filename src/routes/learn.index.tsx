import { createFileRoute } from "@tanstack/react-router";
import { LearnIndex } from "@/components/site/GuidePage";
import { breadcrumbSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/learn/")({
  head: () =>
    seoHead({
      title: "SMM Panel Guides | Learn About Social Media Engagement – AuraBoost",
      description:
        "Free guides from AuraBoost: what an SMM panel is, how Instagram follower services work, how to choose an SMM panel and how social media engagement fits together.",
      path: "/learn",
      graph: [breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Learn", path: "/learn" }])],
    }),
  component: LearnIndex,
});

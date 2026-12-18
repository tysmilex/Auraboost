import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/HomePage";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    seoHead({
      title: "AuraBoost | SMM Panel to Buy Followers, Likes and Views",
      description:
        "AuraBoost is an SMM panel to buy Instagram followers, likes and views, TikTok followers and likes, YouTube views and more. Clear prices per 1,000, one dashboard.",
      path: "/",
      imageAlt: "AuraBoost SMM panel for social media followers, likes and views",
    }),
  component: HomePage,
});

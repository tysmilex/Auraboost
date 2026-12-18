import { createFileRoute, notFound } from "@tanstack/react-router";
import { GuidePage } from "@/components/site/GuidePage";
import { getGuide } from "@/content/guides";
import { articleSchema, breadcrumbSchema, faqSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/learn/$slug")({
  loader: ({ params }) => {
    const guide = getGuide(params.slug);
    if (!guide) throw notFound();
    return { guide };
  },
  head: ({ loaderData }) => {
    const guide = loaderData?.guide;
    if (!guide) {
      return {
        meta: [{ title: "Guide not found | AuraBoost" }, { name: "robots", content: "noindex, nofollow" }],
      };
    }
    const path = `/learn/${guide.slug}`;
    return seoHead({
      title: guide.title,
      description: guide.description,
      path,
      type: "article",
      graph: [
        articleSchema({
          headline: guide.h1,
          description: guide.description,
          path,
          datePublished: guide.published,
          dateModified: guide.modified,
        }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Learn", path: "/learn" },
          { name: guide.h1, path },
        ]),
        ...(guide.faqs?.length ? [faqSchema(guide.faqs, path)] : []),
      ],
    });
  },
  component: GuideRoute,
});

function GuideRoute() {
  const { guide } = Route.useLoaderData();
  return <GuidePage guide={guide} />;
}

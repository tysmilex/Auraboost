/**
 * Shared SEO helpers for the public pages.
 *
 * The official site is https://auraboost.online (no www). The www host and the
 * old Render subdomain redirect here, so canonical URLs, structured data and
 * the sitemap use the apex host. Every fact in the structured data comes from
 * the live site; no ratings, reviews, addresses or awards are invented.
 */

export const SITE_URL = "https://auraboost.online";
export const SITE_NAME = "AuraBoost";
export const SITE_ALTERNATE_NAME = "Aura Boost";
export const SITE_LOGO = `${SITE_URL}/favicon-192.png`;
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const SITE_DESCRIPTION =
  "AuraBoost is an SMM panel to buy Instagram followers, likes and views, TikTok followers and likes, YouTube views and more. Clear prices per 1,000, one dashboard.";

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!path || path === "/") return `${SITE_URL}/`;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function organizationSchema(): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    url: `${SITE_URL}/`,
    logo: {
      "@type": "ImageObject",
      url: SITE_LOGO,
      width: 192,
      height: 192,
    },
    description:
      "AuraBoost (also called Aura Boost) is a social media marketing (SMM) panel offering social media followers, likes, views and engagement services from one dashboard.",
  };
}

export function websiteSchema(): Record<string, unknown> {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    publisher: { "@id": ORG_ID },
    inLanguage: "en",
  };
}

export function webPageSchema({
  url,
  title,
  description,
}: {
  url: string;
  title: string;
  description: string;
}): Record<string, unknown> {
  return {
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORG_ID },
    inLanguage: "en",
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]): Record<string, unknown> {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function serviceSchema({
  name,
  description,
  path,
  serviceType = "Social media marketing service",
}: {
  name: string;
  description: string;
  path: string;
  serviceType?: string;
}): Record<string, unknown> {
  const url = absoluteUrl(path);
  return {
    "@type": "Service",
    "@id": `${url}#service`,
    name,
    serviceType,
    description,
    url,
    provider: { "@id": ORG_ID },
    areaServed: { "@type": "Place", name: "Worldwide" },
    termsOfService: absoluteUrl("/terms-of-service"),
  };
}

export function faqSchema(
  items: { question: string; answer: string }[],
  path: string,
): Record<string, unknown> {
  const url = absoluteUrl(path);
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function articleSchema({
  headline,
  description,
  path,
  datePublished,
  dateModified,
}: {
  headline: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
}): Record<string, unknown> {
  const url = absoluteUrl(path);
  return {
    "@type": "Article",
    "@id": `${url}#article`,
    headline,
    description,
    mainEntityOfPage: { "@type": "WebPage", "@id": `${url}#webpage` },
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    datePublished,
    dateModified,
    image: DEFAULT_OG_IMAGE,
    inLanguage: "en",
  };
}

export type SeoOptions = {
  title: string;
  description: string;
  /** Site-relative path of the canonical page, for example "/buy-instagram-followers". */
  path: string;
  type?: "website" | "article";
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
  /** Extra Schema.org objects for this page (Service, FAQPage, Article, BreadcrumbList). */
  graph?: Record<string, unknown>[];
};

/**
 * Build the route `head` object for a public page: title, description, robots,
 * canonical URL, Open Graph, Twitter card and JSON-LD in one @graph.
 */
export function seoHead({
  title,
  description,
  path,
  type = "website",
  image = DEFAULT_OG_IMAGE,
  imageAlt = "AuraBoost SMM panel for social media followers, likes and views",
  noindex = false,
  graph = [],
}: SeoOptions) {
  const url = absoluteUrl(path);
  const meta: Array<Record<string, unknown>> = [
    { title },
    { name: "description", content: description },
    {
      name: "robots",
      content: noindex
        ? "noindex, nofollow"
        : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: url },
    { property: "og:image", content: image },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: imageAlt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@graph": [
          organizationSchema(),
          websiteSchema(),
          webPageSchema({ url, title, description }),
          ...graph,
        ],
      },
    },
  ];

  return {
    meta,
    links: [{ rel: "canonical", href: url }],
  };
}

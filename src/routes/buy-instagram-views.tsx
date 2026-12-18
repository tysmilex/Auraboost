import { createFileRoute } from "@tanstack/react-router";
import { ServiceLandingPage } from "@/components/site/ServiceLandingPage";
import { getServiceLanding } from "@/content/services";
import { breadcrumbSchema, faqSchema, seoHead, serviceSchema } from "@/lib/seo";

const service = getServiceLanding("buy-instagram-views")!;

export const Route = createFileRoute("/buy-instagram-views")({
  head: () => {
    const path = `/${service.slug}`;
    return seoHead({
      title: service.title,
      description: service.description,
      path,
      graph: [
        serviceSchema({ name: service.serviceName, description: service.description, path }),
        breadcrumbSchema([{ name: "Home", path: "/" }, { name: service.name, path }]),
        faqSchema(service.faqs, path),
      ],
    });
  },
  component: () => <ServiceLandingPage service={service} />,
});

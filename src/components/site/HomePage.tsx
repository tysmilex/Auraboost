import { PublicLayout } from "./PublicLayout";
import { HeroSection } from "./home/HeroSection";
import { ServicesShowcase } from "./home/ServicesShowcase";
import { PopularServices } from "./home/PopularServices";
import { HowItWorks, WhyAuraBoost } from "./home/HomeSections";
import { FaqTeaser, SupportSection } from "./home/HomeClosing";

/**
 * Homepage: kept short. Account creation is in the hero and the header, and
 * the guides live under /learn, so the page does not repeat those sections.
 */
export function HomePage() {
  return (
    <PublicLayout>
      <HeroSection />
      <ServicesShowcase />
      <PopularServices />
      <HowItWorks />
      <WhyAuraBoost />
      <FaqTeaser />
      <SupportSection />
    </PublicLayout>
  );
}

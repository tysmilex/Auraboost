import { PublicLayout } from "./PublicLayout";
import { HeroSection, HowItWorks } from "./home/HeroSection";
import { ServicesShowcase } from "./home/ServicesShowcase";
import { Testimonials, WhyAuraBoost } from "./home/HomeSections";
import { FaqTeaser, FinalCta, SupportSection } from "./home/HomeClosing";

export function HomePage() {
  return (
    <PublicLayout>
      <HeroSection />
      <HowItWorks />
      <ServicesShowcase />
      <WhyAuraBoost />
      <Testimonials />
      <FaqTeaser />
      <SupportSection />
      <FinalCta />
    </PublicLayout>
  );
}

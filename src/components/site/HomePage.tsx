import { PublicLayout } from "./PublicLayout";
import { HeroSection, AccountAccess } from "./home/HeroSection";
import { ServicesShowcase } from "./home/ServicesShowcase";
import { HowItWorks, Testimonials, WhyAuraBoost } from "./home/HomeSections";
import { FaqTeaser, FinalCta, SupportSection } from "./home/HomeClosing";

export function HomePage() {
  return (
    <PublicLayout>
      <HeroSection />
      <AccountAccess />
      <ServicesShowcase />
      <HowItWorks />
      <WhyAuraBoost />
      <Testimonials />
      <FaqTeaser />
      <SupportSection />
      <FinalCta />
    </PublicLayout>
  );
}

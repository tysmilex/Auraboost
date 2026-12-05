import { PublicLayout } from "./PublicLayout";
import { HeroSection, AccountAccess } from "./home/HeroSection";
import { ServicesShowcase } from "./home/ServicesShowcase";
import { HowItWorks, WhyAuraBoost } from "./home/HomeSections";
import { ReviewsSection } from "./home/ReviewsSection";
import { FaqTeaser, FinalCta, SupportSection } from "./home/HomeClosing";

export function HomePage() {
  return (
    <PublicLayout>
      <HeroSection />
      <AccountAccess />
      <ServicesShowcase />
      <HowItWorks />
      <WhyAuraBoost />
      <ReviewsSection />
      <FaqTeaser />
      <SupportSection />
      <FinalCta />
    </PublicLayout>
  );
}

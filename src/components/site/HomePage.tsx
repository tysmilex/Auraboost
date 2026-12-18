import { PublicLayout } from "./PublicLayout";
import { HeroSection, AccountAccess } from "./home/HeroSection";
import { ServicesShowcase } from "./home/ServicesShowcase";
import { PopularServices, LearnTeaser } from "./home/PopularServices";
import { HowItWorks, WhyAuraBoost } from "./home/HomeSections";
import { ReviewsSection } from "./home/ReviewsSection";
import { FaqTeaser, SupportSection } from "./home/HomeClosing";

export function HomePage() {
  return (
    <PublicLayout>
      <HeroSection />
      <AccountAccess />
      <ServicesShowcase />
      <PopularServices />
      <HowItWorks />
      <WhyAuraBoost />
      <LearnTeaser />
      <ReviewsSection />
      <FaqTeaser />
      <SupportSection />
    </PublicLayout>
  );
}

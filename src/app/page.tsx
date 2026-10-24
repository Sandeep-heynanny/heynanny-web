import { AppProviders } from "@/providers/AppProviders";
import { CaregiverSection } from "@/components/caregivers/CaregiverSection";
import { FinalCta } from "@/components/cta/FinalCta";
import { FAQ } from "@/components/faq/FAQ";
import { MapHero } from "@/components/hero/MapHero";
import { HowItWorks } from "@/components/how-it-works/HowItWorks";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileBookBar } from "@/components/layout/MobileBookBar";
import { WhatsAppLead } from "@/components/whatsapp/WhatsAppLead";
import { PricingSection } from "@/components/pricing/PricingSection";
import { FamilyReassurance } from "@/components/reassurance/FamilyReassurance";
import { ScopeOfWork } from "@/components/scope/ScopeOfWork";
import { ServicesSection } from "@/components/services/ServicesSection";
import { Testimonials } from "@/components/testimonials/Testimonials";
import { SafetySection } from "@/components/trust/SafetySection";
import { TrustStats } from "@/components/trust/TrustStats";
import { TrainingSection } from "@/components/training/TrainingSection";
import { WhyHeyNanny } from "@/components/why/WhyHeyNanny";

export default function HomePage() {
  return (
    <AppProviders>
      <Header />
      <main>
        <MapHero />
        <ServicesSection />
        <PricingSection />
        <ScopeOfWork />
        <TrustStats />
        <WhyHeyNanny />
        <SafetySection />
        <TrainingSection />
        <HowItWorks />
        <FamilyReassurance />
        <Testimonials />
        <CaregiverSection />
        <FAQ />
        <FinalCta />
      </main>
      <Footer />
      <MobileBookBar />
      <WhatsAppLead />
    </AppProviders>
  );
}

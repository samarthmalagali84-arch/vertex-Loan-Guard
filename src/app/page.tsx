import { HeroSection } from "@/components/sections/hero-section";
import { ScanSection } from "@/components/sections/scan-section";
import { ProjectsSection } from "@/components/sections/projects-section";
import { AssistantSection } from "@/components/sections/assistant-section";
import { ExperienceSection } from "@/components/sections/experience-section";
import { ContactSection } from "@/components/sections/contact-section";

export default function HomePage() {
  return (
    <div className="flex flex-col w-full bg-white dark:bg-background">
      {/* 1. Vivid Blue-to-Violet Hero with 48px Grid, Prominent Scan Action, Sample Safety Preview & 144px Fade to White */}
      <HeroSection />

      {/* Crisp White Content Canvas Below Hero */}
      <div className="w-full bg-white dark:bg-background">
        {/* 2. Live Forensic Lender & Loan Scanner */}
        <ScanSection />

        {/* 3. Comprehensive Scam Protection Modules */}
        <ProjectsSection />

        {/* 4. Multilingual AI Research & Borrower Safety Assistant */}
        <AssistantSection />

        {/* 5. Regulatory Verification Methodology */}
        <ExperienceSection />

        {/* 6. Fraud Reporting & Contact */}
        <ContactSection />
      </div>
    </div>
  );
}

import { HeroSection } from "@/components/sections/hero-section";
import { ScanSection } from "@/components/sections/scan-section";
import { AssistantSection } from "@/components/sections/assistant-section";
import { ExperienceSection } from "@/components/sections/experience-section";
import { ProjectsSection } from "@/components/sections/projects-section";
import { ContactSection } from "@/components/sections/contact-section";

export default function HomePage() {
  return (
    <div className="flex flex-col w-full space-y-12 sm:space-y-20">
      {/* 1. Hero Section */}
      <HeroSection />

      {/* 2. Central Live Threat & Lender Verification Scanner */}
      <ScanSection />

      {/* 3. Central AI Safety & Threat Intelligence Assistant */}
      <AssistantSection />

      {/* 4. Consumer Protection Framework & Security Milestones */}
      <ExperienceSection />

      {/* 5. Production Systems & Verified Defense Modules */}
      <ProjectsSection />

      {/* 6. Grievance Intake & Emergency Contact Form */}
      <ContactSection />
    </div>
  );
}

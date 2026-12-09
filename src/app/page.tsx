import Link from "next/link";
import { HeroSection } from "@/components/sections/hero-section";
import { Button } from "@/components/ui/button";
import {
  Search,
  Radar,
  Bot,
  Wallet,
  ShieldCheck,
  CheckCircle2,
  Scale,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";

const POWERFUL_FEATURES = [
  {
    icon: Search,
    title: "Loan App & Lender Verification",
    description:
      "Check any app name, store URL, or package ID against listed digital lending directories and RBI-registered NBFC/bank backing details.",
    href: "/scan",
    cta: "Open Loan Scanner",
  },
  {
    icon: Radar,
    title: "ScannerX+ Threat Suite",
    description:
      "Inspect suspicious WhatsApp messages, SMS offers, Android APK permissions, and harassing recovery callers in one place.",
    href: "/scannerx",
    cta: "Open ScannerX+",
  },
  {
    icon: Bot,
    title: "BB-AI Loan Safety Assistant",
    description:
      "Get clear voice or text help on suspicious charges, Key Fact Statements (KFS), contact threats, and complaint steps in 7 languages.",
    href: "/bb-ai",
    cta: "Ask BB-AI",
  },
  {
    icon: Wallet,
    title: "Guided Student & Personal Loans",
    description:
      "Check indicative affordability and compare regulated bank and NBFC options cleanly without sharing data without consent.",
    href: "/borrow-loans",
    cta: "Explore Borrow Loans",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Submit an App, Link, Message or Caller",
    description:
      "Enter a loan app name, Play Store link, APK file, suspicious SMS/WhatsApp text, or caller details.",
  },
  {
    step: "02",
    title: "Inspect Verified Signals & Warnings",
    description:
      "BorrowBeacon cross-checks regulatory lender lists, public caution notices, permission patterns, and red flags.",
  },
  {
    step: "03",
    title: "Review Evidence & Take Safe Action",
    description:
      "See what was verified, what remains unknown, a clear borrowing caution level, and official RBI or 1930 reporting links.",
  },
];

const RBI_HIGHLIGHTS = [
  "Mandatory Key Fact Statement (KFS) showing APR, fees, tenure, and cooling-off period before loan disbursal.",
  "Direct bank-to-borrower disbursement—never accept personal UPI or advance file-fee demands.",
  "Strict privacy rules prohibit loan apps from harvesting your phone contacts, call logs, or photo gallery.",
  "Permissible recovery communication is limited to 08:00 to 19:00 with zero threats or family shaming.",
];

export default function HomePage() {
  return (
    <div className="flex flex-col w-full bg-transparent text-white">
      {/* 1. Hero Section */}
      <HeroSection />

      {/* 2. Powerful Features */}
      <section
        id="features"
        className="relative py-6 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full"
      >
        <div className="text-center max-w-2xl mx-auto space-y-1.5 sm:space-y-3 mb-4 sm:mb-12">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] sm:tracking-[0.22em] text-purple-300">
            Complete Protection Suite
          </p>
          <h2 className="text-[20px] leading-tight sm:text-4xl font-extrabold tracking-tight text-white">
            Powerful <span className="bb-purple-text">Features</span>
          </h2>
          <p className="text-[13px] sm:text-base text-purple-100/75 leading-relaxed">
            Practical verification tools designed to catch loan traps before you share KYC documents or send money.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
          {POWERFUL_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bb-glass bb-glass-hover rounded-xl sm:rounded-2xl p-3.5 sm:p-6 flex flex-col justify-between space-y-2.5 sm:space-y-5"
              >
                <div className="space-y-2 sm:space-y-4">
                  <div className="flex items-center gap-2.5 sm:block sm:space-y-4">
                    <div className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_22px_-4px_rgba(168,85,247,0.75)] shrink-0">
                      <Icon className="h-4 w-4 sm:h-6 sm:w-6" />
                    </div>
                    <h3 className="text-[15px] sm:text-lg font-bold text-white leading-snug">
                      {feat.title}
                    </h3>
                  </div>
                  <p className="text-[12.5px] sm:text-sm text-purple-100/75 leading-relaxed">
                    {feat.description}
                  </p>
                </div>

                <Link
                  href={feat.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-amber-300 transition-colors pt-0.5 sm:pt-2 min-h-[32px] sm:min-h-[36px]"
                >
                  <span>{feat.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. How It Works */}
      <section
        id="how-it-works"
        className="relative py-6 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full"
      >
        <div className="text-center max-w-2xl mx-auto space-y-1.5 sm:space-y-3 mb-4 sm:mb-12">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] sm:tracking-[0.22em] text-purple-300">
            Transparent Process
          </p>
          <h2 className="text-[20px] leading-tight sm:text-4xl font-extrabold tracking-tight text-white">
            How It <span className="bb-purple-text">Works</span>
          </h2>
          <p className="text-[13px] sm:text-base text-purple-100/75 leading-relaxed">
            Fast, structured checks that show evidence clearly instead of guessing safety.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-6">
          {HOW_IT_WORKS.map((item) => (
            <div
              key={item.step}
              className="bb-glass rounded-xl sm:rounded-2xl p-3.5 sm:p-7 space-y-2 sm:space-y-4 relative overflow-hidden"
            >
              <div className="inline-flex items-center justify-center h-7 sm:h-10 px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-purple-600/20 border border-purple-400/35 text-[11px] sm:text-xs font-bold tracking-widest text-amber-300">
                STEP {item.step}
              </div>
              <h3 className="text-[15px] sm:text-xl font-bold text-white leading-snug">{item.title}</h3>
              <p className="text-[13px] sm:text-sm text-purple-100/75 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. RBI Information Highlight */}
      <section
        id="rbi-info"
        className="relative py-6 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full"
      >
        <div className="bb-glass rounded-2xl sm:rounded-3xl p-4 sm:p-10 border border-purple-400/35 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-center">
          <div className="lg:col-span-7 space-y-3 sm:space-y-5">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-purple-400/35 bg-purple-600/15 px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold text-purple-200">
              <Scale className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>RBI Digital Lending &amp; Borrower Rights</span>
            </div>

            <h2 className="text-[20px] leading-tight sm:text-4xl font-extrabold tracking-tight text-white">
              Know Your <span className="bb-purple-text">RBI Safeguards</span>
            </h2>

            <p className="text-[13px] sm:text-base text-purple-100/75 leading-relaxed">
              Before accepting any digital loan or responding to recovery threats, review the rules that regulated banks and NBFCs must follow—and where to escalate unauthorized apps.
            </p>

            <ul className="space-y-2 sm:space-y-3">
              {RBI_HIGHLIGHTS.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2 text-[12.5px] sm:text-sm text-purple-100/85 leading-snug sm:leading-normal"
                >
                  <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:gap-3 pt-1 sm:pt-2">
              <Button asChild size="lg" className="w-full sm:w-auto rounded-xl">
                <Link href="/rbi-info" className="gap-2">
                  <span>Explore RBI Info Page</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto rounded-xl">
                <a
                  href="https://sachet.rbi.org.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gap-2"
                >
                  <span>RBI Sachet Portal</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2.5 sm:space-y-4">
            <div className="rounded-xl sm:rounded-2xl bg-[#0a0616]/85 border border-purple-500/30 p-3.5 sm:p-5 space-y-1.5 sm:space-y-3">
              <div className="flex items-center gap-2 text-amber-300 text-[11px] sm:text-xs font-bold uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Important Independence Note</span>
              </div>
              <p className="text-[12.5px] sm:text-sm text-purple-100/80 leading-relaxed">
                BorrowBeacon is an independent digital safety platform. It is not affiliated with, approved by, or endorsed by the Reserve Bank of India (RBI).
              </p>
            </div>

            <div className="rounded-xl sm:rounded-2xl bg-[#0a0616]/85 border border-purple-500/30 p-3.5 sm:p-5 space-y-1.5 sm:space-y-3">
              <h3 className="text-[13.5px] sm:text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-purple-300 shrink-0" />
                <span>Emergency Cyber-Fraud Channels</span>
              </h3>
              <p className="text-[12px] sm:text-xs text-purple-100/75 leading-relaxed">
                If you face extortion, fake arrest threats, contact-list harassment, or paid an advance fee, call <strong className="text-white">1930</strong> and file at <strong className="text-purple-200">cybercrime.gov.in</strong>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Borrow Smart CTA */}
      <section
        id="borrow-smart"
        className="relative py-6 pb-10 sm:py-16 sm:pb-24 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full"
      >
        <div className="bb-glass rounded-2xl sm:rounded-3xl p-4 sm:p-12 text-center space-y-3.5 sm:space-y-6 border border-purple-400/40 shadow-[0_0_50px_-14px_rgba(168,85,247,0.55)]">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.18em] sm:tracking-[0.22em] text-amber-300">
            BorrowBeacon — Check Before You Borrow
          </p>
          <h2 className="text-[22px] leading-tight sm:text-5xl font-extrabold tracking-tight text-white">
            Borrow <span className="bb-purple-text">Smart &amp; Safely</span>
          </h2>
          <p className="text-[13px] sm:text-base text-purple-100/75 max-w-2xl mx-auto leading-relaxed">
            Verify any loan offer first, scan suspicious messages or APKs before installing, or check indicative student and personal borrowing options transparently.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 sm:gap-4 pt-1 sm:pt-2">
            <Button asChild size="lg" className="w-full sm:w-auto rounded-xl px-8">
              <Link href="/scan" className="gap-2">
                <span>Scan a Loan App Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto rounded-xl px-8">
              <Link href="/borrow-loans">Explore Borrow Loans</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

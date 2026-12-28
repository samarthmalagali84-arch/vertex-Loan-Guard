import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Scale,
  ShieldCheck,
  Lock,
  Building2,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  PhoneCall,
  FileText,
  ArrowRight,
} from "lucide-react";
import { RbiCimsPanel } from "@/components/rbi/rbi-cims-panel";

const DIGITAL_LENDING_GUIDELINES = [
  {
    title: "Mandatory Key Fact Statement (KFS)",
    detail:
      "Regulated lenders must present a standardized Key Fact Statement showing exact Annual Percentage Rate (APR), processing fees, tenure, cooling-off window, and grievance officer details before execution.",
  },
  {
    title: "Direct Bank-to-Borrower Disbursal",
    detail:
      "Loan funds and repayments must move directly between the borrower's bank account and the RBI-regulated lender's bank account—without passing through an unregulated third-party pool.",
  },
  {
    title: "Strict Device & Contact Privacy",
    detail:
      "Digital Lending Apps are prohibited from accessing mobile phonebooks, call logs, private photo galleries, or storage files unrelated to basic one-time KYC with explicit consent.",
  },
  {
    title: "Cooling-Off / Look-Up Period",
    detail:
      "Borrowers must receive an explicit cooling-off window allowing exit from a digital loan by paying principal and proportionate APR without arbitrary penalty.",
  },
];

const BORROWER_RIGHTS = [
  "Right to know the actual RBI-regulated Bank or NBFC behind any lending app or web offer.",
  "Right against unlawful debt-recovery calls outside 08:00 AM to 07:00 PM.",
  "Right to privacy and dignity—no agent may threaten, abuse, or contact your family, employer, or phonebook contacts.",
  "Right to receive clear receipts, zero hidden deductions, and an accurate closure / No Objection Certificate after full repayment.",
  "Right to escalate unresolved disputes with a regulated lender to the RBI Integrated Ombudsman (after contacting the lender's Grievance Officer and waiting up to 30 days).",
];

const OFFICIAL_PORTALS = [
  {
    title: "Reserve Bank of India (Official Website)",
    description:
      "Authoritative lists of registered NBFCs, scheduled commercial banks, digital lending circulars, and consumer advisories.",
    url: "https://rbi.org.in",
    action: "Visit rbi.org.in",
  },
  {
    title: "RBI Sachet Portal",
    description:
      "Report illegal, unregistered loan apps, unauthorized schemes, and suspicious money collection operations.",
    url: "https://sachet.rbi.org.in",
    action: "Report on sachet.rbi.org.in",
  },
  {
    title: "National Cybercrime Portal & Helpline 1930",
    description:
      "Call 1930 immediately or file at cybercrime.gov.in for financial extortion, contact shaming, morphed-photo threats, or money lost to advance-fee scams.",
    url: "https://cybercrime.gov.in",
    action: "Open cybercrime.gov.in",
  },
  {
    title: "RBI Complaint Management System (Ombudsman)",
    description:
      "Escalate complaints against an RBI-regulated bank or NBFC if the lender's internal Grievance Redressal Officer fails to resolve within 30 days.",
    url: "https://cms.rbi.org.in",
    action: "Open cms.rbi.org.in",
  },
];

export function RbiInfoContent() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-6 sm:space-y-12">
      {/* Header */}
      <div className="text-center space-y-2 sm:space-y-4">
        <Badge variant="brand" className="px-2.5 sm:px-3.5 py-0.5 sm:py-1 text-[11px] sm:text-xs">
          <Scale className="h-3.5 w-3.5 mr-1.5 text-amber-300 shrink-0" />
          BORROWER AWARENESS &amp; OFFICIAL GUIDANCE
        </Badge>
        <h1 className="text-[24px] min-[375px]:text-[26px] sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          RBI Digital Lending <span className="bb-purple-text">Information</span>
        </h1>
        <p className="text-[13px] sm:text-base text-purple-100/75 max-w-2xl mx-auto leading-relaxed">
          Understand official digital lending safeguards, how to verify legitimate lenders, your rights against abusive recovery, and where to report suspicious apps.
        </p>

        {/* Explicit Independence Disclaimer */}
        <div className="max-w-3xl mx-auto p-3 sm:p-4 rounded-xl sm:rounded-2xl bb-glass border border-amber-400/40 text-[12px] sm:text-sm text-amber-100/90 text-left flex items-start gap-2.5 sm:gap-3 leading-relaxed">
          <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-amber-300 shrink-0 mt-0.5" />
          <div>
            <strong className="text-amber-300 block mb-0.5">
              Independent Platform Disclosure:
            </strong>
            BorrowBeacon is an independent consumer-safety resource. It is <strong>not</strong> approved, endorsed, licensed by, or officially partnered with the Reserve Bank of India (RBI).
          </div>
        </div>
      </div>

      {/* Live RBI CIMS Portal Whitelist & Package Verifier */}
      <RbiCimsPanel />

      {/* Section 1: RBI Digital Lending Guidelines */}
      <div className="space-y-3 sm:space-y-5">
        <div className="space-y-0.5 sm:space-y-1">
          <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-purple-300">
            Digital Lending Rules
          </span>
          <h2 className="text-[19px] sm:text-3xl font-extrabold text-white leading-snug">
            Core RBI Digital Lending Guidelines
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-5">
          {DIGITAL_LENDING_GUIDELINES.map((rule) => (
            <div key={rule.title} className="bb-glass rounded-xl sm:rounded-2xl p-3.5 sm:p-6 space-y-1.5 sm:space-y-2.5">
              <div className="flex items-center gap-2 text-white font-bold text-[14.5px] sm:text-base leading-snug">
                <FileText className="h-4 w-4 text-purple-300 shrink-0" />
                <span>{rule.title}</span>
              </div>
              <p className="text-[12.5px] sm:text-sm text-purple-100/75 leading-relaxed">
                {rule.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Lender Verification Guidance */}
      <div className="bb-glass rounded-2xl sm:rounded-3xl p-4 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-center">
        <div className="lg:col-span-7 space-y-3 sm:space-y-4">
          <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-purple-300">
            <Building2 className="h-4 w-4 shrink-0" />
            <span>How to Verify Any Lender</span>
          </div>
          <h2 className="text-[19px] sm:text-3xl font-extrabold text-white leading-snug">
            Separate the App Name from the Regulated Lender
          </h2>
          <p className="text-[13px] sm:text-sm text-purple-100/80 leading-relaxed">
            Many legitimate apps act only as digital lending platforms partnered with an RBI-registered NBFC or bank. Scam apps often copy popular names or use unofficial download links without backing registration.
          </p>
          <ul className="space-y-2 sm:space-y-2.5 text-[12.5px] sm:text-sm text-purple-100/85">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0 mt-0.5" />
              <span>Always confirm the exact NBFC or bank name listed on official disclosures and your Key Fact Statement.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0 mt-0.5" />
              <span>Check the exact Android package ID and store listing rather than trusting app logos or WhatsApp links.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0 mt-0.5" />
              <span>Remember: a directory match is only one check—always review interest rates, fees, and repayment duration yourself.</span>
            </li>
          </ul>
          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3 pt-2">
            <Button asChild className="w-full sm:w-auto min-h-[42px] rounded-xl gap-2">
              <Link href="/scan">
                <span>Check an App with BorrowBeacon</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full sm:w-auto min-h-[42px] rounded-xl">
              <Link href="/lenders">Browse Lender Directory</Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-3 sm:space-y-4">
          <div className="p-3.5 sm:p-5 rounded-xl sm:rounded-2xl bg-[#0a0616]/85 border border-purple-500/25 space-y-2.5 sm:space-y-3">
            <div className="flex items-center gap-2 text-[14px] sm:text-sm font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-purple-300 shrink-0" />
              <span>Essential Borrower Rights</span>
            </div>
            <ul className="space-y-2 sm:space-y-2.5 text-[12px] sm:text-xs text-purple-100/80 leading-snug sm:leading-relaxed">
              {BORROWER_RIGHTS.map((right) => (
                <li key={right} className="flex items-start gap-2">
                  <Lock className="h-3.5 w-3.5 text-amber-300 shrink-0 mt-0.5" />
                  <span>{right}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Section 3: Official Reporting & Regulatory Resources */}
      <div className="space-y-3.5 sm:space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-0.5 sm:space-y-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-purple-300">
              Official Portals
            </span>
            <h2 className="text-[19px] sm:text-3xl font-extrabold text-white leading-snug">
              Where to Report &amp; Verify Officially
            </h2>
          </div>

          <Button asChild variant="cyber" className="w-full sm:w-auto min-h-[42px] rounded-xl gap-2">
            <Link href="/report">
              <PhoneCall className="h-4 w-4" />
              <span>Prepare Fraud Evidence Dossier</span>
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-5">
          {OFFICIAL_PORTALS.map((portal) => (
            <div
              key={portal.title}
              className="bb-glass bb-glass-hover rounded-xl sm:rounded-2xl p-3.5 sm:p-6 flex flex-col justify-between space-y-2.5 sm:space-y-4"
            >
              <div className="space-y-1.5 sm:space-y-2">
                <h3 className="text-[15px] sm:text-lg font-bold text-white leading-snug">{portal.title}</h3>
                <p className="text-[12.5px] sm:text-sm text-purple-100/75 leading-relaxed">
                  {portal.description}
                </p>
              </div>
              <div>
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-amber-300 transition-colors"
                >
                  <span>{portal.action}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

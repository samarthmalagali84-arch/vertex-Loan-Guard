"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ScanSection } from "@/components/sections/scan-section";
import { ShieldCheck, Radar, ArrowRight } from "lucide-react";

export default function LoanAppScanPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-4 sm:space-y-8">
      <div className="text-center space-y-2 sm:space-y-3">
        <Badge variant="brand" className="px-2.5 sm:px-3.5 py-0.5 sm:py-1 text-[11px] sm:text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-sky-600 shrink-0" />
          LOAN APP VERIFICATION &amp; RESULTS
        </Badge>
        <h1 className="text-[24px] min-[375px]:text-[26px] sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
          Scan Now <span className="bb-blue-text">&amp; Check Lender Safety</span>
        </h1>
        <p className="text-[13px] sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Check any loan app name, Play Store link, website, package ID, or Key Fact Statement (KFS) for verified lender details and risk indicators.
        </p>
        <div className="pt-0.5 sm:pt-2">
          <Link
            href="/scannerx"
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[40px] rounded-xl sm:rounded-full text-[11.5px] sm:text-xs font-semibold bg-white border border-slate-200 shadow-2xs hover:border-sky-300 text-slate-700 hover:text-sky-700 transition-all max-w-full leading-snug text-center"
          >
            <Radar className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            <span>Need WhatsApp, APK, SMS, or Call checks? Open ScannerX+</span>
            <ArrowRight className="h-3.5 w-3.5 text-sky-600 shrink-0" />
          </Link>
        </div>
      </div>

      <ScanSection />
    </div>
  );
}

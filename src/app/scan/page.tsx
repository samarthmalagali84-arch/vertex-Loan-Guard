"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ScanSection } from "@/components/sections/scan-section";
import { ShieldCheck, Radar, ArrowRight } from "lucide-react";

export default function LoanAppScanPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3.5 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          LOAN APP VERIFICATION &amp; RESULTS
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Scan Now <span className="bb-purple-text">&amp; Check Lender Safety</span>
        </h1>
        <p className="text-sm sm:text-base text-purple-100/75 max-w-2xl mx-auto">
          Check any loan app name, Play Store link, website, package ID, or Key Fact Statement (KFS) for verified lender details and risk indicators.
        </p>
        <div className="pt-2">
          <Link
            href="/scannerx"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bb-glass hover:border-purple-400/60 text-purple-100 hover:text-white transition-all"
          >
            <Radar className="h-3.5 w-3.5 text-purple-300" />
            <span>Need WhatsApp, APK, SMS, or Fake Call checks? Open ScannerX+</span>
            <ArrowRight className="h-3.5 w-3.5 text-purple-300" />
          </Link>
        </div>
      </div>

      <ScanSection />
    </div>
  );
}

"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { ScanSection } from "@/components/sections/scan-section";
import {
  ShieldCheck,
  MessageSquareWarning,
  FileCode2,
  PhoneCall,
  ArrowRight
} from "lucide-react";
import Link from "next/link";

export default function LoanAppScanPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Page Title & Navigation Banner */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1" />
          AUTHORITATIVE LENDER & DLA VERIFICATION ENGINE
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Loan Application <span className="text-brand">Risk & Verification</span> Scanner
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Scan any loan application name, company, Play Store URL, or Key Fact Statement to verify regulated balance-sheet lenders, genuine co-lenders, and predatory risk indicators.
        </p>

        {/* Independent 4-Scanner Navigation */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
          <span className="px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-brand text-black shadow-[0_0_15px_rgba(74,222,128,0.35)] flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            <span>Loan App Scanner</span>
          </span>

          <Link
            href="/scan-messages"
            className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all flex items-center gap-2"
          >
            <MessageSquareWarning className="h-4 w-4" />
            <span>WhatsApp & SMS Scanner</span>
          </Link>

          <Link
            href="/scan-apk"
            className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all flex items-center gap-2"
          >
            <FileCode2 className="h-4 w-4" />
            <span>APK Security Scanner</span>
          </Link>

          <Link
            href="/scan-calls"
            className="px-4 py-2 rounded-full text-xs sm:text-sm font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all flex items-center gap-2"
          >
            <PhoneCall className="h-4 w-4" />
            <span>Fake Call & Harassment Detector</span>
          </Link>
        </div>
      </div>

      {/* Core Loan Application Scanner Section */}
      <ScanSection />
    </div>
  );
}

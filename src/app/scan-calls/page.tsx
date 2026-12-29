"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CallScannerPanel } from "@/components/scannerx/call-scanner-panel";
import { PhoneCall, Radar, ArrowRight } from "lucide-react";

export default function CallScannerPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-4 sm:space-y-8">
      <div className="text-center space-y-2 sm:space-y-3">
        <Badge variant="brand" className="px-2.5 sm:px-3.5 py-0.5 sm:py-1 text-[11px] sm:text-xs">
          <PhoneCall className="h-3.5 w-3.5 mr-1.5 text-sky-600 shrink-0" />
          SCANNERX+ CALL CHECKER
        </Badge>
        <h1 className="text-[24px] sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
          Fake Loan <span className="bb-blue-text">Call Scanner</span>
        </h1>
        <p className="text-[13px] sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Review suspicious recovery callers, impersonation claims, and threatening phone demands against RBI guidelines.
        </p>
        <div className="pt-1">
          <Link
            href="/scannerx"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:border-sky-300 hover:text-sky-700 shadow-2xs"
          >
            <Radar className="h-3.5 w-3.5 text-sky-600" />
            <span>Back to ScannerX+ Centre</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <CallScannerPanel />
    </div>
  );
}

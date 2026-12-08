"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ApkScannerPanel } from "@/components/scannerx/apk-scanner-panel";
import { FileCode2, Radar, ArrowRight } from "lucide-react";

export default function ApkScannerPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3.5 py-1 text-xs">
          <FileCode2 className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          SCANNERX+ APK INSPECTION
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          APK <span className="bb-purple-text">Security Scanner</span>
        </h1>
        <p className="text-sm sm:text-base text-purple-100/75 max-w-2xl mx-auto">
          Upload an Android APK file or check declared permissions before installing any third-party lending app.
        </p>
        <div className="pt-1">
          <Link
            href="/scannerx"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold bb-glass text-purple-200 hover:text-white"
          >
            <Radar className="h-3.5 w-3.5 text-purple-300" />
            <span>Back to ScannerX+ Centre</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <ApkScannerPanel />
    </div>
  );
}

"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, AlertTriangle, AlertOctagon, HelpCircle, Activity } from "lucide-react";

interface RiskGaugeProps {
  score: number;
  classification: string;
  riskBand: string;
  evidenceCoverage: number;
  scanTimestamp: string;
}

export function RiskGauge({
  score,
  classification,
  riskBand,
  evidenceCoverage,
  scanTimestamp,
}: RiskGaugeProps) {
  let scoreColor = "#16a34a"; // Emerald
  let badgeVariant: "brand" | "secondary" | "destructive" | "outline" = "brand";

  if (
    classification === "INSUFFICIENT DATA" ||
    classification === "INSUFFICIENT_EVIDENCE" ||
    riskBand === "GREY"
  ) {
    scoreColor = "#0284c7"; // Sky Blue for insufficient data
    badgeVariant = "outline";
  } else if (riskBand === "RED" || score > 60) {
    scoreColor = "#dc2626"; // Red
    badgeVariant = "destructive";
  } else if (riskBand === "AMBER" || score > 40) {
    scoreColor = "#d97706"; // Amber
    badgeVariant = "secondary";
  }

  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const formattedDate = scanTimestamp
    ? new Date(scanTimestamp).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Just now";

  return (
    <div className="flex flex-col items-center p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm text-center">
      <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pb-3 sm:pb-4 border-b border-slate-100">
        <span className="flex items-center gap-1.5 font-bold text-slate-900">
          <Activity className="h-3.5 w-3.5 text-sky-600" />
          <span>Risk Meter</span>
        </span>
        <span>Checked: {formattedDate}</span>
      </div>

      <div className="relative my-4 sm:my-6 flex items-center justify-center">
        <svg viewBox="0 0 180 180" className="w-36 h-36 sm:w-[180px] sm:h-[180px] -rotate-90">
          <circle
            cx="90"
            cy="90"
            r={radius}
            stroke="#e2e8f0"
            strokeWidth="12"
            fill="transparent"
          />
          <circle
            cx="90"
            cy="90"
            r={radius}
            stroke={scoreColor}
            strokeWidth="12"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            style={{
              transition: "stroke-dashoffset 0.9s ease-in-out, stroke 0.4s ease",
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Risk Score
          </span>
          <span
            className="text-3xl sm:text-4xl font-extrabold tracking-tight"
            style={{ color: scoreColor }}
          >
            {Math.round(score)}
          </span>
          <span className="text-[11px] sm:text-xs text-slate-400 mt-0.5">out of 100</span>
        </div>
      </div>

      <Badge
        variant={badgeVariant}
        className="px-4 py-1 text-xs font-bold uppercase tracking-wider mb-4"
      >
        {riskBand === "GREY" ? (
          <HelpCircle className="h-3.5 w-3.5 mr-1.5" />
        ) : riskBand === "RED" || score > 60 ? (
          <AlertOctagon className="h-3.5 w-3.5 mr-1.5" />
        ) : riskBand === "AMBER" || score > 40 ? (
          <AlertTriangle className="h-3.5 w-3.5 mr-1.5" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
        )}
        <span>{classification.replace(/_/g, " ")}</span>
      </Badge>

      <div className="w-full pt-4 border-t border-slate-100 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500">Evidence Coverage</span>
          <span className="font-bold text-slate-900">{evidenceCoverage}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-sky-500 to-blue-700 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(8, evidenceCoverage))}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-500 pt-1">
          Lower risk scores indicate fewer detected warning signs across available checks.
        </p>
      </div>
    </div>
  );
}

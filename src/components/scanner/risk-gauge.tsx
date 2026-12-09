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
  let scoreColor = "#34d399"; // Emerald (Low risk)
  let glowColor = "rgba(52, 211, 153, 0.45)";
  let badgeVariant: "brand" | "secondary" | "destructive" | "outline" = "brand";

  if (
    classification === "INSUFFICIENT DATA" ||
    classification === "INSUFFICIENT_EVIDENCE" ||
    riskBand === "GREY"
  ) {
    scoreColor = "#c084fc"; // Purple-slate for insufficient data
    glowColor = "rgba(192, 132, 252, 0.35)";
    badgeVariant = "outline";
  } else if (riskBand === "RED" || score > 60) {
    scoreColor = "#fb7185"; // Rose Red
    glowColor = "rgba(251, 113, 133, 0.45)";
    badgeVariant = "destructive";
  } else if (riskBand === "AMBER" || score > 40) {
    scoreColor = "#fbbf24"; // Amber Gold
    glowColor = "rgba(251, 191, 36, 0.45)";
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
    <div className="flex flex-col items-center p-4 sm:p-6 rounded-2xl bb-glass text-center">
      {/* Header */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-purple-200/75 pb-3 sm:pb-4 border-b border-purple-500/20">
        <span className="flex items-center gap-1.5 font-semibold text-white">
          <Activity className="h-3.5 w-3.5 text-purple-300" />
          <span>Risk Meter</span>
        </span>
        <span>Checked: {formattedDate}</span>
      </div>

      {/* Circular Gauge */}
      <div className="relative my-3 sm:my-6 flex items-center justify-center">
        <svg viewBox="0 0 180 180" className="w-32 h-32 sm:w-[180px] sm:h-[180px] rotate-[-90deg]">
          <circle
            cx="90"
            cy="90"
            r={radius}
            stroke="rgba(168, 85, 247, 0.16)"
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
              filter: `drop-shadow(0 0 12px ${glowColor})`,
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-purple-200/70">
            Risk Score
          </span>
          <span
            className="text-3xl sm:text-4xl font-extrabold tracking-tight"
            style={{ color: scoreColor }}
          >
            {Math.round(score)}
          </span>
          <span className="text-[11px] sm:text-xs text-purple-200/60 mt-0.5">out of 100</span>
        </div>
      </div>

      {/* Classification Badge */}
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

      {/* Evidence Coverage */}
      <div className="w-full pt-4 border-t border-purple-500/20 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-purple-200/75">Evidence Coverage</span>
          <span className="font-semibold text-white">{evidenceCoverage}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-purple-950/80 overflow-hidden border border-purple-500/20">
          <div
            className="h-full rounded-full bg-gradient-to-r from-purple-600 to-amber-400 transition-all duration-700"
            style={{ width: `${Math.min(100, Math.max(8, evidenceCoverage))}%` }}
          />
        </div>
        <p className="text-[11px] text-purple-200/65 pt-1">
          Lower risk scores indicate fewer detected warning signs across available checks.
        </p>
      </div>
    </div>
  );
}

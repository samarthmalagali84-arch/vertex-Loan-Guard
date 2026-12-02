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
  scanTimestamp
}: RiskGaugeProps) {
  // Determine color scheme based on 0-100 score
  let scoreColor = "#4ade80"; // Green <= 40
  let glowColor = "rgba(74, 222, 128, 0.4)";
  let badgeVariant: "brand" | "secondary" | "destructive" | "outline" = "brand";

  if (classification === "INSUFFICIENT DATA" || classification === "INSUFFICIENT_EVIDENCE" || riskBand === "GREY") {
    scoreColor = "#94a3b8"; // Grey
    glowColor = "rgba(148, 163, 184, 0.3)";
    badgeVariant = "outline";
  } else if (riskBand === "RED" || score > 60) {
    scoreColor = "#ef4444"; // Red
    glowColor = "rgba(239, 68, 68, 0.4)";
    badgeVariant = "destructive";
  } else if (riskBand === "AMBER" || score > 40) {
    scoreColor = "#f59e0b"; // Amber
    glowColor = "rgba(245, 158, 11, 0.4)";
    badgeVariant = "secondary";
  } else {
    scoreColor = "#4ade80"; // Green
    glowColor = "rgba(74, 222, 128, 0.4)";
    badgeVariant = "brand";
  }

  // Circular gauge calculations
  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const formattedDate = scanTimestamp
    ? new Date(scanTimestamp).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Just now";

  return (
    <div className="flex flex-col items-center p-6 rounded-2xl bg-card/80 border border-border/70 backdrop-blur-md shadow-xl text-center">
      {/* Top Header */}
      <div className="w-full flex items-center justify-between text-xs text-muted-foreground pb-4 border-b border-border/40 font-mono">
        <span className="flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-brand" />
          <span>Dynamic Risk Engine</span>
        </span>
        <span>Scanned: {formattedDate}</span>
      </div>

      {/* Radial Circular Meter */}
      <div className="relative my-6 flex items-center justify-center">
        <svg width="180" height="180" className="rotate-[-90deg]">
          {/* Background Track */}
          <circle
            cx="90"
            cy="90"
            r={radius}
            stroke="currentColor"
            strokeWidth="12"
            className="text-muted/30"
            fill="transparent"
          />
          {/* Active Meter Fill */}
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
              transition: "stroke-dashoffset 1s ease-in-out, stroke 0.5s ease",
              filter: `drop-shadow(0 0 10px ${glowColor})`,
            }}
          />
        </svg>

        {/* Center Score Indicator */}
        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
          <span
            className="font-mono text-4xl sm:text-5xl font-black tracking-tight"
            style={{ color: scoreColor }}
          >
            {classification === "INSUFFICIENT DATA" ? "--" : score}
          </span>
          <span className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground mt-0.5">
            / 100 RISK
          </span>
        </div>
      </div>

      {/* Horizontal Multi-Tier Progress Bar */}
      <div className="w-full max-w-sm mb-4 space-y-1.5">
        <div className="h-2.5 w-full rounded-full bg-muted/40 overflow-hidden relative">
          {/* Colored gradient track */}
          <div
            className="h-full rounded-full transition-all duration-1000 ease-out"
            style={{
              width: `${Math.min(100, Math.max(5, score))}%`,
              backgroundColor: scoreColor,
              boxShadow: `0 0 12px ${glowColor}`,
            }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-muted-foreground px-0.5">
          <span>0 (Low)</span>
          <span>40 (Caution)</span>
          <span>60 (High)</span>
          <span>100 (Critical)</span>
        </div>
      </div>

      {/* Classification Badge & Evidence Coverage */}
      <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
        <Badge
          variant={badgeVariant}
          className="px-3.5 py-1 text-xs font-mono font-bold tracking-wide uppercase flex items-center gap-1.5 shadow-sm"
        >
          {score > 60 ? (
            <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
          ) : score > 40 ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          ) : classification === "INSUFFICIENT DATA" ? (
            <HelpCircle className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{classification}</span>
        </Badge>

        <span className="px-3 py-1 rounded-full text-xs font-mono bg-muted/60 text-muted-foreground border border-border/40">
          Coverage: {evidenceCoverage}%
        </span>
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground/80 max-w-xs leading-relaxed">
        Calculated from actual available evidence. Higher score indicates higher observed risk.
      </p>
    </div>
  );
}

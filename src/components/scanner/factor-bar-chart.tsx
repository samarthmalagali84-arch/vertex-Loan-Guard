"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Info, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface RiskFactor {
  id: string;
  category: string;
  weight: number;
  score: number;
  maxScore: number;
  status: "GREEN" | "AMBER" | "RED";
  reason: string;
}

interface FactorBarChartProps {
  factors: RiskFactor[];
}

export function FactorBarChart({ factors }: FactorBarChartProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  return (
    <div className="p-6 rounded-2xl bg-card/80 border border-border/70 backdrop-blur-md shadow-xl">
      <div className="flex items-center justify-between pb-4 border-b border-border/40">
        <div>
          <h3 className="font-heading text-lg font-bold text-foreground">
            Weighted Risk Factor Comparison
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Transparent breakdown across the 6 statutory evaluation pillars.
          </p>
        </div>
        <span className="text-xs font-mono text-muted-foreground hidden sm:inline">
          Sum = 0–100 Max Risk
        </span>
      </div>

      {/* Bar Graph Rows */}
      <div className="mt-5 space-y-4">
        {factors.map((factor) => {
          const percent = Math.min(100, Math.round((factor.score / factor.maxScore) * 100));
          const isExpanded = expandedId === factor.id;

          let barColor = "#4ade80"; // Green
          if (factor.status === "RED" || percent > 60) {
            barColor = "#ef4444"; // Red
          } else if (factor.status === "AMBER" || percent > 30) {
            barColor = "#f59e0b"; // Amber
          }

          return (
            <div
              key={factor.id}
              className="rounded-xl border border-border/40 bg-background/40 hover:bg-background/60 transition-colors p-3.5"
            >
              <div
                onClick={() => toggleExpand(factor.id)}
                className="cursor-pointer select-none space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span className="font-semibold text-foreground">
                      {factor.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono">
                    <span className="font-bold text-foreground">
                      +{factor.score}
                    </span>
                    <span className="text-muted-foreground">/ {factor.maxScore} pts</span>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>

                {/* Horizontal Bar Graphic */}
                <div className="h-2 w-full rounded-full bg-muted/40 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{
                      width: `${percent === 0 ? 3 : percent}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </div>

              {/* Expandable Explanation of why points were added */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-border/40 text-xs text-muted-foreground leading-relaxed animate-in fade-in-0 duration-200">
                  <div className="flex items-start gap-2">
                    {factor.score > 0 ? (
                      <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold text-foreground block mb-0.5">
                        {factor.score > 0 ? "Risk Points Added:" : "No Risk Detected:"}
                      </span>
                      <span>{factor.reason}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px] font-mono text-muted-foreground pt-3 border-t border-border/30">
        <span>Click any factor bar to inspect forensic evidence</span>
        <span>Green = 0 pts • Red = High Risk</span>
      </div>
    </div>
  );
}

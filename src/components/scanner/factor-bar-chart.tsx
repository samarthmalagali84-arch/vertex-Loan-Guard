"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Info, AlertTriangle, CheckCircle2 } from "lucide-react";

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
  const [expandedId, setExpandedId] = useState<string | null>(factors[0]?.id ?? null);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-[15px] sm:text-lg font-extrabold text-slate-900">
            Detected Warning Signs &amp; Checks
          </h3>
          <p className="text-[12px] sm:text-xs text-slate-500 mt-0.5">
            Breakdown of registry checks, storefront signals, permissions, and borrower feedback.
          </p>
        </div>
        <span className="text-xs font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full hidden sm:inline">
          0–100 Scale
        </span>
      </div>

      <div className="mt-3.5 sm:mt-5 space-y-2.5 sm:space-y-3">
        {factors.map((factor) => {
          const percent = Math.min(
            100,
            Math.round((factor.score / Math.max(1, factor.maxScore)) * 100)
          );
          const isExpanded = expandedId === factor.id;

          let barColor = "#16a34a";
          if (factor.status === "RED" || percent > 60) {
            barColor = "#dc2626";
          } else if (factor.status === "AMBER" || percent > 30) {
            barColor = "#d97706";
          }

          return (
            <div
              key={factor.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 hover:border-sky-300 transition-colors p-3.5"
            >
              <button
                type="button"
                onClick={() => toggleExpand(factor.id)}
                className="w-full text-left select-none space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: barColor }}
                    />
                    <span className="font-bold text-slate-900">{factor.category}</span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-500">
                    <span className="font-bold text-slate-900">+{factor.score}</span>
                    <span>/ {factor.maxScore}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-sky-600" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{
                      width: `${percent === 0 ? 4 : percent}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </button>

              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-200 text-xs flex items-start gap-2 text-slate-600">
                  {factor.status === "GREEN" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : factor.status === "AMBER" ? (
                    <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <p className="leading-relaxed">{factor.reason}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

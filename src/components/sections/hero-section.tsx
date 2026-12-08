"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PurpleCubesHero } from "@/components/background/purple-cubes-hero";
import {
  Search,
  ShieldCheck,
  Radar,
  Building2,
  Scale,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

const QUICK_EXAMPLES = ["KreditBee", "Navi", "com.wonder.loan.cash"];

const TRUST_INDICATORS = [
  {
    icon: Building2,
    title: "RBI Registry Cross-Check",
    detail: "Matched against listed NBFC & Digital Lending App records",
  },
  {
    icon: Radar,
    title: "Multi-Channel Scam Shield",
    detail: "Screen suspicious apps, WhatsApp links, SMS, APKs & calls",
  },
  {
    icon: Scale,
    title: "Evidence-First Risk Clarity",
    detail: "Verified facts clearly separated from unverified unknowns",
  },
  {
    icon: ShieldCheck,
    title: "Safe Borrowing Guidance",
    detail: "Zero fake approvals or undisclosed lender data sharing",
  },
];

export function HeroSection() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned || cleaned.length < 2) {
      setValidationError("Enter an app name, Play Store link, website, or package ID to scan.");
      return;
    }
    setValidationError(null);
    router.push(`/scan?q=${encodeURIComponent(cleaned)}`);
  };

  return (
    <section
      id="hero"
      aria-label="BorrowBeacon Loan Safety Search"
      className="relative w-full min-h-[640px] flex items-center overflow-hidden bg-[#05030a] text-white"
    >
      {/* Floating Purple 3D Cubes Backdrop */}
      <PurpleCubesHero />

      <div className="relative z-10 mx-auto max-w-6xl w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="max-w-3xl mx-auto text-center space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/35 bg-purple-950/55 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-purple-200 shadow-[0_0_24px_-6px_rgba(168,85,247,0.65)]">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>BorrowBeacon Digital Lending Safety</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.06] text-white">
            Check{" "}
            <span className="bb-purple-text drop-shadow-[0_0_24px_rgba(168,85,247,0.45)]">
              before you borrow.
            </span>
          </h1>

          <p className="text-base sm:text-xl text-purple-100/80 max-w-2xl mx-auto leading-relaxed">
            Scan loan apps, detect fraud, verify lenders and borrow safely with BorrowBeacon.
          </p>

          {/* Search & Scan Form */}
          <form
            onSubmit={handleSubmit}
            className="max-w-2xl mx-auto space-y-2.5"
          >
            <div className="bb-glass rounded-2xl p-2 flex flex-col sm:flex-row gap-2.5 border border-purple-400/40 shadow-[0_0_40px_-10px_rgba(168,85,247,0.55)]">
              <div className="relative flex-1 flex items-center">
                <Search className="h-4 w-4 text-purple-300 absolute left-4 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Enter loan app name, Play Store link, website, or package ID..."
                  aria-label="Enter loan app name, Play Store URL, website, or package ID"
                  className="w-full h-12 pl-11 pr-4 rounded-xl bg-[#070412]/70 text-sm text-white placeholder:text-purple-200/45 border border-purple-500/20 focus:outline-none focus:border-purple-400 transition-colors"
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="h-12 px-7 rounded-xl bb-purple-cta text-white font-semibold shrink-0 gap-2"
              >
                <span>Scan Now</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            {validationError && (
              <p
                role="alert"
                className="text-xs text-rose-300 flex items-center justify-center gap-1.5 pt-1"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{validationError}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-purple-200/70 pt-1">
              <span>Quick checks:</span>
              {QUICK_EXAMPLES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => router.push(`/scan?q=${encodeURIComponent(sample)}`)}
                  className="px-3 py-1 rounded-full bg-purple-950/55 border border-purple-500/25 text-purple-100 hover:border-purple-400/60 hover:text-white transition-all"
                >
                  {sample}
                </button>
              ))}
            </div>
          </form>
        </div>

        {/* Four Trust Indicators */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TRUST_INDICATORS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bb-glass bb-glass-hover rounded-2xl p-4 flex items-start gap-3"
              >
                <div className="h-10 w-10 rounded-xl bg-purple-600/20 border border-purple-400/35 flex items-center justify-center text-purple-300 shrink-0 shadow-[0_0_16px_-4px_rgba(168,85,247,0.65)]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-white leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-purple-100/70 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

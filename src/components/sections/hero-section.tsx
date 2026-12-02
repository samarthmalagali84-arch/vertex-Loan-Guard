"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  Search,
  ArrowRight,
  Database,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from "lucide-react";

const QUICK_SAMPLES = [
  { label: "KreditBee", query: "KreditBee" },
  { label: "Navi", query: "Navi" },
  { label: "com.wonder.loan.cash", query: "com.wonder.loan.cash" },
];

export function HeroSection() {
  const pathname = usePathname();
  const router = useRouter();
  const [quickQuery, setQuickQuery] = useState("");

  const triggerHeroScan = (targetValue?: string) => {
    const query = (targetValue ?? quickQuery).trim();
    if (!query) {
      if (pathname === "/") {
        document.getElementById("scan")?.scrollIntoView({ behavior: "smooth" });
      } else {
        router.push("/scan");
      }
      return;
    }

    if (pathname === "/") {
      window.dispatchEvent(
        new CustomEvent("vertex-quick-scan", { detail: { query } })
      );
      document.getElementById("scan")?.scrollIntoView({ behavior: "smooth" });
    } else {
      router.push(`/scan?q=${encodeURIComponent(query)}`);
    }
  };

  return (
    <section
      id="hero"
      aria-label="Hero Loan Safety Scanner"
      className="relative w-full overflow-hidden text-white"
      style={{
        background:
          "linear-gradient(135deg, #3B44E0 0%, #4953F5 30%, #5E66F7 55%, #7B5CF0 80%, #9B6DFA 100%)",
      }}
    >
      {/* Fine 48px Architectural Grid Overlay (white lines @ 0.4 opacity inside 0.18 layer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: 0.18,
          backgroundImage:
            "linear-gradient(to right, rgba(255, 255, 255, 0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.4) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Foreground Container */}
      <div className="relative z-20 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-36 md:pt-16 md:pb-44">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Bold Headline + Prominent Live Scan Action */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 backdrop-blur-sm px-3.5 py-1.5 text-xs font-medium text-white/95">
              <ShieldCheck className="h-3.5 w-3.5 text-white shrink-0" />
              <span>RBI DLA &amp; NBFC Registry Verification Engine</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[1.08] text-white">
              Verify Any Loan App{" "}
              <span className="text-indigo-100">Before You Borrow.</span>
            </h1>

            <p className="text-base sm:text-lg text-white/88 max-w-2xl leading-relaxed">
              Cross-check lenders against RBI Digital Lending directories, audit Android APK permissions, inspect scam messages, and review transparent borrower safeguard guidance.
            </p>

            {/* Prominent Working Scan Action */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                triggerHeroScan();
              }}
              className="rounded-2xl bg-white p-2 shadow-2xl border border-white/60 flex flex-col sm:flex-row gap-2 max-w-2xl"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="App name, Play Store URL, website domain, or package ID..."
                  aria-label="Enter loan app name, URL, or package ID to scan"
                  className="w-full h-11 pl-10 pr-3 rounded-xl bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-11 px-6 rounded-xl text-white font-semibold text-sm shadow-md shrink-0 hover:opacity-95 transition-opacity"
                style={{
                  background:
                    "linear-gradient(135deg, #3B44E0 0%, #4953F5 60%, #7B5CF0 100%)",
                }}
              >
                Scan Loan App
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            {/* Quick Example Chips & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/85 pt-1">
              <span className="font-medium text-white/75">Try scanning:</span>
              {QUICK_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setQuickQuery(sample.query);
                    triggerHeroScan(sample.query);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white font-mono text-[11px] transition-colors"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/lenders"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white transition-colors"
              >
                <Database className="h-3.5 w-3.5" />
                Verified Lender Directory
              </Link>
              <Link
                href="/trust"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors"
              >
                <Lock className="h-3.5 w-3.5" />
                Trust &amp; Data Sources
              </Link>
            </div>
          </div>

          {/* Right Column: Safety-Report Preview Card (explicitly illustrative) */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white text-slate-900 shadow-2xl border border-white/70 p-5 sm:p-6 space-y-4">
              {/* Header + Clear Illustrative Label */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase text-[#3B44E0]">
                    Illustrative Sample Report Preview
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 mt-2">
                    Sample Borrower Safety Dossier
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Structured output shown by live scanner checks below
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-center shrink-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                    Band
                  </div>
                  <div className="text-xs font-extrabold text-emerald-800">
                    LOW RISK
                  </div>
                </div>
              </div>

              {/* Sample Forensic Signals */}
              <div className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">
                        RBI DLA &amp; NBFC Entity Check
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Separates legal balance-sheet lender from operating LSP
                      </div>
                    </div>
                  </div>
                  <span className="rounded-md bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 text-[10px] shrink-0">
                    MATCHED
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">
                        Permission &amp; Key Fact Audit
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Flags contact/call-log overreach, upfront fees &amp; &lt;90d tenure
                      </div>
                    </div>
                  </div>
                  <span className="rounded-md bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 text-[10px] shrink-0">
                    AUDITED
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="flex items-start gap-2.5">
                    <Database className="h-4 w-4 text-[#4953F5] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">
                        Evidence &amp; Source Provenance
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Missing store/registry fields stay UNVERIFIED, never guessed
                      </div>
                    </div>
                  </div>
                  <span className="rounded-md bg-indigo-100 text-[#3B44E0] font-semibold px-2 py-0.5 text-[10px] shrink-0">
                    6 FACTORS
                  </span>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100">
                <span>Run a real lookup to inspect live records</span>
                <button
                  type="button"
                  onClick={() => triggerHeroScan("KreditBee")}
                  className="font-semibold text-[#3B44E0] hover:underline inline-flex items-center gap-1"
                >
                  Inspect KreditBee
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Exact 144px Bottom White Fade Overlay for Smooth Seamless Transition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 dark:hidden"
        style={{
          height: "144px",
          background:
            "linear-gradient(to top, #fff 0%, rgba(255,255,255,.88) 12%, rgba(255,255,255,.65) 28%, rgba(255,255,255,.4) 45%, rgba(255,255,255,.2) 62%, rgba(255,255,255,.08) 78%, rgba(255,255,255,.02) 92%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden dark:block absolute bottom-0 left-0 right-0 z-10"
        style={{
          height: "144px",
          background:
            "linear-gradient(to top, hsl(222 47% 5%) 0%, rgba(7,11,19,.85) 18%, rgba(7,11,19,.4) 50%, transparent 100%)",
        }}
      />
    </section>
  );
}

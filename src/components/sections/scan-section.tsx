"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { RiskGauge } from "@/components/scanner/risk-gauge";
import { FactorBarChart, RiskFactor } from "@/components/scanner/factor-bar-chart";
import { LenderCard, CompanyAndLenderDetails, EvidenceSource } from "@/components/scanner/lender-card";
import { LoanOfferCard, LoanOfferAnalysis } from "@/components/scanner/loan-offer-card";
import { RedirectModal } from "@/components/scanner/redirect-modal";
import {
  ShieldCheck,
  Search,
  Loader2,
  RefreshCw,
  AlertTriangle,
  FileText,
  Link as LinkIcon,
  CheckCircle2,
} from "lucide-react";

interface ScanResponse {
  scanId: string;
  appName: string;
  packageName?: string;
  riskScore: number;
  riskBand: string;
  riskClassification: string;
  riskFactorBreakdown: RiskFactor[];
  companyAndLenderDetails: CompanyAndLenderDetails;
  evidenceCoverage: number;
  evidenceSources: EvidenceSource[];
  loanOfferAnalysis?: LoanOfferAnalysis;
  recommendation: string;
  recommendationDetails: {
    summary: string;
    nextSteps: string[];
  };
  scanTimestamp: string;
}

export function ScanSection() {
  const [activeTab, setActiveTab] = useState<"name" | "url" | "offer">("name");
  const [appName, setAppName] = useState("");
  const [inputUrl, setInputUrl] = useState("");
  const [offerText, setOfferText] = useState("");

  const [loading, setLoading] = useState(false);
  const [progressStep, setProgressStep] = useState<string>("");
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Redirect confirmation modal state
  const [redirectModalOpen, setRedirectModalOpen] = useState(false);
  const [redirectUrl, setRedirectUrl] = useState("");
  const [redirectDomain, setRedirectDomain] = useState("");

  const lastQuickScanRef = useRef<string>("");

  const runScan = useCallback(async (overrideParams?: {
    appName?: string;
    websiteUrl?: string;
    offerText?: string;
  }) => {
    const targetApp = overrideParams?.appName ?? appName;
    const targetUrl = overrideParams?.websiteUrl ?? inputUrl;
    const targetOffer = overrideParams?.offerText ?? offerText;

    if (!targetApp.trim() && !targetUrl.trim() && !targetOffer.trim()) {
      setError("Please enter a loan application name, company, official URL, or loan offer text.");
      return;
    }

    setLoading(true);
    setError(null);
    setProgressStep("Querying RBI Regulated NBFC & DLA Directories...");

    const progressTimer1 = setTimeout(() => {
      setProgressStep("Cross-referencing storefront & developer telemetry...");
    }, 400);

    const progressTimer2 = setTimeout(() => {
      setProgressStep("Auditing permissions & financial transparency...");
    }, 800);

    const progressTimer3 = setTimeout(() => {
      setProgressStep("Calculating 6-factor dynamic risk score...");
    }, 1200);

    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appName: targetApp || undefined,
          websiteUrl: targetUrl && !targetUrl.includes("play.google.com") ? targetUrl : undefined,
          playStoreUrl: targetUrl && targetUrl.includes("play.google.com") ? targetUrl : undefined,
          rawLoanOfferText: targetOffer || undefined,
        }),
      });

      clearTimeout(progressTimer1);
      clearTimeout(progressTimer2);
      clearTimeout(progressTimer3);

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || "Assessment failed.");
      }

      // Format response cleanly
      const normalizedResult: ScanResponse = {
        scanId: data.scanId || `scan_${Date.now()}`,
        appName: data.appName || data.appProfile?.name || targetApp || "Target Application",
        packageName: data.packageName || data.appProfile?.package || undefined,
        riskScore: typeof data.riskScore === "number" ? data.riskScore : (data.trustSnapshot?.finalScore ?? 50),
        riskBand: data.riskBand || (data.trustSnapshot?.overallRiskCategory === "HIGH RISK" ? "RED" : "AMBER"),
        riskClassification: data.riskClassification || data.trustSnapshot?.overallRiskCategory || "CAUTION",
        riskFactorBreakdown: Array.isArray(data.riskFactorBreakdown) ? data.riskFactorBreakdown : [],
        companyAndLenderDetails: data.companyAndLenderDetails || {
          brandName: data.appName || targetApp,
          legalLenderName: data.trustSnapshot?.lender || "Unknown Entity",
          entityType: data.trustSnapshot?.lenderType || "Unclassified",
          rbiStatus: data.trustSnapshot?.regulatory || "Verification Pending",
          registrationNumber: "Unavailable",
          officialWebsite: data.appProfile?.developerWebsite || null,
        },
        evidenceCoverage: typeof data.evidenceCoverage === "number" ? data.evidenceCoverage : 65,
        evidenceSources: Array.isArray(data.evidenceSources) ? data.evidenceSources : [],
        loanOfferAnalysis: data.loanOfferAnalysis || undefined,
        recommendation: data.recommendation || data.trustSnapshot?.overallRiskCategory || "CAUTION",
        recommendationDetails: data.recommendationDetails || {
          summary: data.trustSnapshot?.explanation || "Review loan documentation carefully.",
          nextSteps: data.trustSnapshot?.recommendations || [
            "Verify registration on RBI website.",
            "Review Key Fact Statement before sharing KYC.",
          ],
        },
        scanTimestamp: data.scanTimestamp || new Date().toISOString(),
      };

      setResult(normalizedResult);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to connect to assessment engine.");
    } finally {
      setLoading(false);
      setProgressStep("");
    }
  }, [appName, inputUrl, offerText]);

  const applyAndScanQuery = useCallback((rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    if (/^https?:\/\//i.test(trimmed) || trimmed.includes("play.google.com") || (/\.(com|in|co\.in|org|net)\b/i.test(trimmed) && !trimmed.includes(" "))) {
      setActiveTab("url");
      setInputUrl(trimmed);
      setAppName("");
      runScan({ websiteUrl: trimmed, appName: "", offerText: "" });
    } else {
      setActiveTab("name");
      setAppName(trimmed);
      setInputUrl("");
      runScan({ appName: trimmed, websiteUrl: "", offerText: "" });
    }
  }, [runScan]);

  useEffect(() => {
    const handleQuickScan = (event: Event) => {
      const customEvent = event as CustomEvent<{ query?: string }>;
      const query = customEvent.detail?.query?.trim();
      if (query) {
        applyAndScanQuery(query);
      }
    };

    window.addEventListener("vertex-quick-scan", handleQuickScan);

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get("q")?.trim();
      if (qParam && lastQuickScanRef.current !== qParam) {
        lastQuickScanRef.current = qParam;
        applyAndScanQuery(qParam);
      }
    }

    return () => window.removeEventListener("vertex-quick-scan", handleQuickScan);
  }, [applyAndScanQuery]);

  const handleOpenRedirect = (url: string, domain: string) => {
    setRedirectUrl(url);
    setRedirectDomain(domain);
    setRedirectModalOpen(true);
  };

  return (
    <section id="scan" className="relative py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Section Header */}
      <div className="flex flex-col items-center text-center mb-10">
        <Badge variant="brand" className="mb-3 px-3.5 py-1 font-mono text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1" />
          VERTEX Autonomous Risk Engine
        </Badge>

        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          AI-Powered Lender Risk &amp; Verification
        </h2>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed font-sans">
          Cross-reference digital lending applications against official RBI NBFC registries, 2,930 certified DLAs, and multi-factor threat telemetry.
        </p>
      </div>

      {/* Main Input Card */}
      <div className="max-w-4xl mx-auto">
        <Card className="border-slate-200 dark:border-border/80 bg-white dark:bg-card/80 shadow-xl p-6 sm:p-8 rounded-2xl">
          {/* Input Mode Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-border/60 pb-4">
            <button
              onClick={() => setActiveTab("name")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold font-mono transition-all ${
                activeTab === "name"
                  ? "bg-brand text-white shadow-md shadow-brand/20"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>App / Company Name</span>
            </button>

            <button
              onClick={() => setActiveTab("url")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold font-mono transition-all ${
                activeTab === "url"
                  ? "bg-brand text-white shadow-md shadow-brand/20"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5" />
              <span>Website / Store URL</span>
            </button>

            <button
              onClick={() => setActiveTab("offer")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold font-mono transition-all ${
                activeTab === "offer"
                  ? "bg-brand text-white shadow-md shadow-brand/20"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Loan Offer / KFS Details</span>
            </button>
          </div>

          {/* Tab 1: App / Company Name */}
          {activeTab === "name" && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Enter loan app name or legal company name (e.g. KreditBee, CASHe, SpeedRupee)..."
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runScan()}
                  className="pl-12 h-13 text-base rounded-2xl bg-background/50"
                />
              </div>
            </div>
          )}

          {/* Tab 2: Website / Play Store URL */}
          {activeTab === "url" && (
            <div className="space-y-4">
              <div className="relative">
                <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Paste official website URL or Play Store link (e.g. https://play.google.com/store/apps/details?id=...)..."
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runScan()}
                  className="pl-12 h-13 text-base rounded-2xl bg-background/50 font-mono text-xs sm:text-sm"
                />
              </div>
            </div>
          )}

          {/* Tab 3: Loan Offer / KFS Text */}
          {activeTab === "offer" && (
            <div className="space-y-4">
              <Textarea
                rows={4}
                placeholder="Paste your loan offer summary, SMS sanction text, or Key Fact Statement (KFS) terms here (e.g. Principal: 20000, Tenure: 7 days, Processing Fee: 3000, Interest: 36%)..."
                value={offerText}
                onChange={(e) => setOfferText(e.target.value)}
                className="rounded-2xl bg-background/50 text-sm font-sans"
              />
            </div>
          )}

          {/* Action Trigger Button */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <Button
              variant="brand"
              size="lg"
              disabled={loading}
              onClick={() => runScan()}
              className="w-full sm:w-auto px-8 h-12 rounded-xl font-semibold shadow-lg shadow-brand/20 gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Evaluating Telemetry...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  <span>Launch Deep Risk Audit</span>
                </>
              )}
            </Button>

            {/* Quick Test Presets */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-mono text-[11px]">Presets:</span>
              <button
                onClick={() => {
                  setAppName("KreditBee");
                  runScan({ appName: "KreditBee" });
                }}
                className="px-2.5 py-1 rounded-full border border-border/60 bg-muted/30 hover:border-brand/50 hover:text-brand transition-colors font-mono"
              >
                KreditBee (Regulated)
              </button>

              <button
                onClick={() => {
                  setAppName("Speed Rupee Fast Cash 7-Days");
                  runScan({ appName: "Speed Rupee Fast Cash 7-Days" });
                }}
                className="px-2.5 py-1 rounded-full border border-border/60 bg-muted/30 hover:border-brand/50 hover:text-red-400 transition-colors font-mono"
              >
                Predatory 7-Day Loan
              </button>

              <button
                onClick={() => {
                  setAppName("Alpha Student Credit Beta");
                  runScan({ appName: "Alpha Student Credit Beta" });
                }}
                className="px-2.5 py-1 rounded-full border border-border/60 bg-muted/30 hover:border-brand/50 hover:text-foreground transition-colors font-mono"
              >
                Unverified Entity
              </button>
            </div>
          </div>

          {/* Loading Animation with Progressive Steps */}
          {loading && (
            <div className="mt-6 p-4 rounded-2xl bg-muted/30 border border-border/50 text-center space-y-3 animate-in fade-in-0">
              <div className="flex items-center justify-center gap-2 text-brand font-mono text-xs font-semibold">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{progressStep}</span>
              </div>
              <div className="w-full max-w-md mx-auto h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-brand rounded-full animate-pulse w-3/4" />
              </div>
            </div>
          )}

          {/* Error Message with Retry */}
          {error && (
            <div className="mt-6 p-4 rounded-2xl bg-destructive/10 border border-destructive/40 text-destructive text-sm flex items-start justify-between gap-3 animate-in fade-in-0">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block">Scan Interrupted</span>
                  <span className="text-xs opacity-90">{error}</span>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => runScan()}
                className="rounded-xl h-8 px-3 text-xs gap-1"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Retry</span>
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Visual Risk Dashboard Results */}
      {result && (
        <div className="mt-12 space-y-8 animate-in fade-in-0 duration-500">
          {/* Top Row: Risk Score Gauge + Factor Comparison Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <RiskGauge
                score={result.riskScore}
                classification={result.riskClassification}
                riskBand={result.riskBand}
                evidenceCoverage={result.evidenceCoverage}
                scanTimestamp={result.scanTimestamp}
              />
            </div>

            <div className="lg:col-span-7">
              <FactorBarChart factors={result.riskFactorBreakdown} />
            </div>
          </div>

          {/* Recommendation Banner */}
          <div
            className={`p-6 rounded-2xl border ${
              result.riskBand === "GREY" || result.riskClassification === "INSUFFICIENT_EVIDENCE" || result.riskClassification === "INSUFFICIENT DATA"
                ? "bg-slate-50 dark:bg-slate-500/10 border-slate-200 dark:border-slate-500/30 text-slate-700 dark:text-slate-300"
                : result.riskBand === "GREEN" || result.riskScore <= 40
                ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
                : result.riskBand === "AMBER" || result.riskScore <= 65
                ? "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300"
                : "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300"
            }`}
          >
            <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs font-bold uppercase tracking-wider">
                    Recommendation: {result.recommendation.replace(/_/g, " ")}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-xs font-bold">
                    Risk Score: {result.riskScore}/100
                  </Badge>
                  <Badge
                    className={`font-mono text-xs font-bold ${
                      result.riskBand === "GREEN"
                        ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40"
                        : result.riskBand === "AMBER"
                        ? "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40"
                        : result.riskBand === "RED"
                        ? "bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border-red-300 dark:border-red-500/40"
                        : "bg-slate-200 dark:bg-slate-500/20 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-500/40"
                    }`}
                  >
                    Risk Band: {result.riskBand}
                  </Badge>
                  <span className="text-[11px] font-mono text-muted-foreground ml-auto">
                    Evidence Coverage: {result.evidenceCoverage}%
                  </span>
                </div>
                <p className="text-sm font-sans leading-relaxed text-foreground/90 font-medium pt-1">
                  {result.recommendationDetails.summary}
                </p>
              </div>
            </div>

            {result.recommendationDetails.nextSteps.length > 0 && (
              <div className="mt-4 pt-3 border-t border-border/30">
                <span className="text-xs font-mono font-semibold uppercase text-muted-foreground block mb-2">
                  Recommended Borrower Safeguard Steps:
                </span>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  {result.recommendationDetails.nextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-foreground/80">
                      <CheckCircle2 className="h-3.5 w-3.5 text-brand shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Row 2: Comprehensive Lender Card */}
          <LenderCard
            details={result.companyAndLenderDetails}
            sources={result.evidenceSources}
            onOpenRedirectModal={handleOpenRedirect}
          />

          {/* Row 3: Loan Offer & KFS Transparency Audit (if applicable) */}
          {result.loanOfferAnalysis && (
            <LoanOfferCard offer={result.loanOfferAnalysis} />
          )}

          {/* Mandatory Safeguard Disclaimer */}
          <div className="p-4 rounded-2xl border border-brand/20 bg-brand/5 text-xs text-muted-foreground leading-relaxed text-center">
            <span className="font-semibold text-brand">Regulatory & Forensic Notice:</span> All VERTEX risk outputs represent evidence-backed risk indicators requiring independent corroboration. Scores do not constitute formal credit ratings, legal fraud adjudications, or statutory guarantees.
          </div>
        </div>
      )}

      {/* Redirect Confirmation Dialog Modal */}
      <RedirectModal
        isOpen={redirectModalOpen}
        onClose={() => setRedirectModalOpen(false)}
        targetUrl={redirectUrl}
        domain={redirectDomain}
      />
    </section>
  );
}

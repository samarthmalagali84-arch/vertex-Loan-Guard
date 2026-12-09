"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { RiskGauge } from "@/components/scanner/risk-gauge";
import { FactorBarChart, RiskFactor } from "@/components/scanner/factor-bar-chart";
import {
  LenderCard,
  CompanyAndLenderDetails,
  EvidenceSource,
} from "@/components/scanner/lender-card";
import { LoanOfferCard, LoanOfferAnalysis } from "@/components/scanner/loan-offer-card";
import { RedirectModal } from "@/components/scanner/redirect-modal";
import { getAuthHeaders } from "@/lib/auth-client";
import {
  ShieldCheck,
  Search,
  Loader2,
  RefreshCw,
  AlertTriangle,
  FileText,
  Link as LinkIcon,
  CheckCircle2,
  Lock,
  MessageSquare,
} from "lucide-react";

interface ScanResponse {
  scanId: string;
  appName: string;
  packageName?: string;
  verificationStatus?: string;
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

function getStrictBorrowingGuidance(result: ScanResponse): {
  tone: "safe" | "danger" | "caution";
  headline: string;
} {
  const threat = result.companyAndLenderDetails?.threatIntelligence;
  const isSerious =
    result.riskBand === "RED" ||
    result.riskScore >= 60 ||
    result.companyAndLenderDetails?.appIdentityStatus === "POSSIBLE_IMPERSONATION" ||
    result.companyAndLenderDetails?.identityStatus === "POSSIBLE_IMPERSONATION" ||
    Boolean(threat?.exactMatch || threat?.packageMatch || result.loanOfferAnalysis?.hasCriticalFlags);

  if (isSerious) {
    return {
      tone: "danger",
      headline: "Do not proceed. This app shows significant warning signs.",
    };
  }

  const isRegulated = Boolean(
    result.verificationStatus === "VERIFIED_APP_IDENTITY" ||
      result.verificationStatus === "VERIFIED_REGULATED_ENTITY" ||
      result.verificationStatus === "VERIFIED_LENDER_ONLY" ||
      result.companyAndLenderDetails?.entityType === "NBFC" ||
      result.companyAndLenderDetails?.entityType === "BANK"
  );

  if (isRegulated && result.riskScore <= 40 && result.riskBand !== "GREY") {
    return {
      tone: "safe",
      headline: "Consider borrowing only after reviewing the loan terms.",
    };
  }

  return {
    tone: "caution",
    headline: "Unable to verify this lender. Proceed with caution.",
  };
}

export function ScanSection() {
  const [activeTab, setActiveTab] = useState<"name" | "url" | "offer">("name");
  const [appName, setAppName] = useState("");
  const [inputUrl, setInputUrl] = useState("");
  const [offerText, setOfferText] = useState("");

  const [loading, setLoading] = useState(false);
  const [progressStep, setProgressStep] = useState("");
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [redirectModalOpen, setRedirectModalOpen] = useState(false);
  const [redirectUrl, setRedirectUrl] = useState("");
  const [redirectDomain, setRedirectDomain] = useState("");

  const lastQuickScanRef = useRef<string>("");

  const runScan = useCallback(
    async (overrideParams?: {
      appName?: string;
      websiteUrl?: string;
      offerText?: string;
    }) => {
      const targetApp = (overrideParams?.appName ?? appName).trim();
      const targetUrl = (overrideParams?.websiteUrl ?? inputUrl).trim();
      const targetOffer = (overrideParams?.offerText ?? offerText).trim();

      if (!targetApp && !targetUrl && !targetOffer) {
        setError("Enter a loan app name, Play Store link, website, package ID, or offer terms.");
        return;
      }

      setLoading(true);
      setError(null);
      setProgressStep("Checking RBI lender and digital lending directories...");

      const t1 = setTimeout(() => {
        setProgressStep("Checking public store and threat records...");
      }, 450);
      const t2 = setTimeout(() => {
        setProgressStep("Evaluating permissions, reviews, and loan details...");
      }, 900);

      try {
        const res = await fetch("/api/scans", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({
            appName: targetApp || undefined,
            websiteUrl:
              targetUrl && !targetUrl.includes("play.google.com") ? targetUrl : undefined,
            playStoreUrl:
              targetUrl && targetUrl.includes("play.google.com") ? targetUrl : undefined,
            rawLoanOfferText: targetOffer || undefined,
          }),
        });

        clearTimeout(t1);
        clearTimeout(t2);

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || data.error || "Unable to complete loan app scan.");
        }

        const normalizedResult: ScanResponse = {
          scanId: data.scanId || `scan_${Date.now()}`,
          appName: data.appName || data.appProfile?.name || targetApp || "Submitted Loan App",
          packageName: data.packageName || data.appProfile?.package || undefined,
          verificationStatus: data.verificationStatus || data.trustSnapshot?.regulatory,
          riskScore:
            typeof data.riskScore === "number"
              ? data.riskScore
              : data.trustSnapshot?.finalScore ?? 50,
          riskBand: data.riskBand || "AMBER",
          riskClassification:
            data.riskClassification || data.trustSnapshot?.overallRiskCategory || "CAUTION",
          riskFactorBreakdown: Array.isArray(data.riskFactorBreakdown)
            ? data.riskFactorBreakdown
            : [],
          companyAndLenderDetails: data.companyAndLenderDetails || {
            brandName: data.appName || targetApp || "Loan App",
            legalLenderName: data.trustSnapshot?.lender || undefined,
            entityType: data.trustSnapshot?.lenderType || undefined,
            rbiStatus: data.trustSnapshot?.regulatory || "UNVERIFIED",
          },
          evidenceCoverage:
            typeof data.evidenceCoverage === "number" ? data.evidenceCoverage : 50,
          evidenceSources: Array.isArray(data.evidenceSources) ? data.evidenceSources : [],
          loanOfferAnalysis: data.loanOfferAnalysis || undefined,
          recommendation: data.recommendation || "CAUTION",
          recommendationDetails: data.recommendationDetails || {
            summary:
              data.trustSnapshot?.explanation || "Review available loan details carefully.",
            nextSteps: data.trustSnapshot?.recommendations || [],
          },
          scanTimestamp: data.scanTimestamp || new Date().toISOString(),
        };

        setResult(normalizedResult);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to complete scan.");
      } finally {
        setLoading(false);
        setProgressStep("");
      }
    },
    [appName, inputUrl, offerText]
  );

  const applyAndScanQuery = useCallback(
    (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) return;
      if (
        /^https?:\/\//i.test(trimmed) ||
        trimmed.includes("play.google.com") ||
        (/\.(com|in|co\.in|org|net)\b/i.test(trimmed) && !trimmed.includes(" "))
      ) {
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
    },
    [runScan]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q")?.trim();
    if (qParam && lastQuickScanRef.current !== qParam) {
      lastQuickScanRef.current = qParam;
      applyAndScanQuery(qParam);
    }
  }, [applyAndScanQuery]);

  const handleOpenRedirect = (url: string, domain: string) => {
    setRedirectUrl(url);
    setRedirectDomain(domain);
    setRedirectModalOpen(true);
  };

  const permFactor = result?.riskFactorBreakdown?.find((f) =>
    /permission/i.test(f.category)
  );
  const reviewFactor = result?.riskFactorBreakdown?.find((f) =>
    /review|storefront/i.test(f.category)
  );

  const guidance = result ? getStrictBorrowingGuidance(result) : null;

  return (
    <section id="scan" className="relative py-2 sm:py-10 max-w-7xl mx-auto">
      {/* Scanner Input Card */}
      <div className="max-w-4xl mx-auto">
        <Card className="p-3.5 sm:p-8 rounded-2xl">
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2 mb-3.5 sm:mb-6 border-b border-purple-500/20 pb-3 sm:pb-4">
            <button
              type="button"
              onClick={() => setActiveTab("name")}
              className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-semibold leading-tight text-center transition-all ${
                activeTab === "name"
                  ? "bb-purple-cta text-white"
                  : "bg-[#120b24]/70 border border-purple-500/20 text-purple-200/80 hover:text-white"
              }`}
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span>App / Lender</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("url")}
              className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-semibold leading-tight text-center transition-all ${
                activeTab === "url"
                  ? "bb-purple-cta text-white"
                  : "bg-[#120b24]/70 border border-purple-500/20 text-purple-200/80 hover:text-white"
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Store / URL</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("offer")}
              className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-semibold leading-tight text-center transition-all ${
                activeTab === "offer"
                  ? "bb-purple-cta text-white"
                  : "bg-[#120b24]/70 border border-purple-500/20 text-purple-200/80 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>Offer / KFS</span>
            </button>
          </div>

          {activeTab === "name" && (
            <div className="relative">
              <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-purple-300 pointer-events-none" />
              <Input
                placeholder="App name, package ID, or lender..."
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runScan()}
                className="pl-10 sm:pl-12 h-11 sm:h-12 text-sm sm:text-base"
              />
            </div>
          )}

          {activeTab === "url" && (
            <div className="relative">
              <LinkIcon className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-purple-300 pointer-events-none" />
              <Input
                placeholder="Paste Google Play Store URL or website URL..."
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runScan()}
                className="pl-10 sm:pl-12 h-11 sm:h-12 text-xs sm:text-sm"
              />
            </div>
          )}

          {activeTab === "offer" && (
            <Textarea
              rows={4}
              placeholder="Paste your loan offer message, sanction summary, or Key Fact Statement (KFS) terms..."
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
            />
          )}

          <div className="mt-3.5 sm:mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            <Button
              size="lg"
              disabled={loading}
              onClick={() => runScan()}
              className="w-full sm:w-auto px-8 rounded-xl gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Scanning...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  <span>Scan Now</span>
                </>
              )}
            </Button>

            <div className="flex flex-wrap items-center gap-2 text-xs text-purple-200/75">
              <span>Examples:</span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("name");
                  setAppName("KreditBee");
                  runScan({ appName: "KreditBee", websiteUrl: "", offerText: "" });
                }}
                className="px-3 py-1 rounded-full bg-[#140d29] border border-purple-500/25 hover:border-purple-400/60 text-purple-100 transition-colors"
              >
                KreditBee
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("name");
                  setAppName("Navi");
                  runScan({ appName: "Navi", websiteUrl: "", offerText: "" });
                }}
                className="px-3 py-1 rounded-full bg-[#140d29] border border-purple-500/25 hover:border-purple-400/60 text-purple-100 transition-colors"
              >
                Navi
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("name");
                  setAppName("Speed Rupee Fast Cash 7-Days");
                  runScan({
                    appName: "Speed Rupee Fast Cash 7-Days",
                    websiteUrl: "",
                    offerText: "",
                  });
                }}
                className="px-3 py-1 rounded-full bg-[#140d29] border border-purple-500/25 hover:border-rose-400/60 text-rose-200 transition-colors"
              >
                Unverified 7-Day Offer
              </button>
            </div>
          </div>

          {loading && (
            <div className="mt-6 p-4 rounded-2xl bg-[#0c071b]/80 border border-purple-500/25 text-center space-y-2.5">
              <div className="flex items-center justify-center gap-2 text-purple-200 text-xs font-semibold">
                <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
                <span>{progressStep}</span>
              </div>
              <div className="w-full max-w-md mx-auto h-1.5 rounded-full bg-purple-950 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-purple-500 to-amber-400 rounded-full animate-pulse w-3/4" />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-6 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-rose-300" />
                <div>
                  <span className="font-semibold block">Scan Could Not Complete</span>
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

      {/* Dedicated Structured Scan Results */}
      {result && guidance && (
        <div className="mt-5 sm:mt-10 space-y-4 sm:space-y-8">
          {/* C. Clear Borrowing Recommendation */}
          <div
            className={`p-3.5 sm:p-6 rounded-2xl border backdrop-blur-xl space-y-3 sm:space-y-4 ${
              guidance.tone === "danger"
                ? "bg-rose-950/35 border-rose-500/45 text-rose-100"
                : guidance.tone === "safe"
                ? "bg-emerald-950/35 border-emerald-500/45 text-emerald-100"
                : "bg-amber-950/35 border-amber-500/45 text-amber-100"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest opacity-85 block">
                  C. Borrowing Recommendation
                </span>
                <h2 className="text-[17px] leading-snug sm:text-2xl font-extrabold text-white">
                  {guidance.headline}
                </h2>
              </div>
              <Badge
                variant={guidance.tone === "danger" ? "destructive" : guidance.tone === "safe" ? "brand" : "gold"}
                className="text-[11px] sm:text-xs px-2.5 sm:px-3 py-1"
              >
                Risk Score: {result.riskScore}/100 ({result.riskClassification.replace(/_/g, " ")})
              </Badge>
            </div>

            <p className="text-[13px] sm:text-sm leading-relaxed opacity-95">
              {result.recommendationDetails.summary}
            </p>

            {result.recommendationDetails.nextSteps.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80 block mb-2">
                  Practical Next Steps:
                </span>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  {result.recommendationDetails.nextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-purple-300" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* A. App Information & E. Official Actions */}
          <LenderCard
            details={result.companyAndLenderDetails}
            packageName={result.packageName}
            sources={result.evidenceSources}
            onOpenRedirectModal={handleOpenRedirect}
          />

          {/* B. Risk Assessment + Permissions & Reviews Summary */}
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-purple-300 block px-1">
              B. Risk Assessment
            </span>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
              <div className="lg:col-span-5">
                <RiskGauge
                  score={result.riskScore}
                  classification={result.riskClassification}
                  riskBand={result.riskBand}
                  evidenceCoverage={result.evidenceCoverage}
                  scanTimestamp={result.scanTimestamp}
                />
              </div>

              <div className="lg:col-span-7 space-y-3.5 sm:space-y-5">
                <FactorBarChart factors={result.riskFactorBreakdown} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
                  <div className="bb-glass rounded-xl sm:rounded-2xl p-3.5 sm:p-4 space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <Lock className="h-4 w-4 text-purple-300" />
                      <span>App Permissions Analysis</span>
                    </div>
                    <p className="text-purple-100/75 leading-relaxed">
                      {permFactor?.reason || "App permissions data was not available for this query."}
                    </p>
                  </div>

                  <div className="bb-glass rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <MessageSquare className="h-4 w-4 text-purple-300" />
                      <span>Review &amp; Feedback Analysis</span>
                    </div>
                    <p className="text-purple-100/75 leading-relaxed">
                      {reviewFactor?.reason || "Public app-store reviews were not available for this query."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* D. Loan Details */}
          <LoanOfferCard offer={result.loanOfferAnalysis} />

          <div className="p-4 rounded-2xl bb-glass text-xs text-purple-200/75 leading-relaxed text-center">
            BorrowBeacon summarizes available public and regulatory signals—it does not guarantee safety, credit terms, or future lender behavior. Always read your official Key Fact Statement carefully before borrowing.
          </div>
        </div>
      )}

      <RedirectModal
        isOpen={redirectModalOpen}
        onClose={() => setRedirectModalOpen(false)}
        targetUrl={redirectUrl}
        domain={redirectDomain}
      />
    </section>
  );
}

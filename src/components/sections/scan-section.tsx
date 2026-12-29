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
  DeceptionSignals,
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
  ExternalLink,
  X,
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
  deceptionSignals?: DeceptionSignals;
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
  const deception =
    result.deceptionSignals || result.companyAndLenderDetails?.deceptionSignals;
  const hasSeriousDeception = Boolean(
    deception?.severeDeception ||
      (deception?.kycDataHarvestFlag && deception?.highCostPredatoryFlag)
  );
  const hasModerateDeception = Boolean(
    deception?.kycDataHarvestFlag ||
      deception?.highCostPredatoryFlag ||
      deception?.unhappyOrPaddedReviewsFlag ||
      deception?.ratingSkewAlert
  );

  const isSerious =
    result.riskBand === "RED" ||
    result.riskScore >= 60 ||
    hasSeriousDeception ||
    result.companyAndLenderDetails?.appIdentityStatus === "POSSIBLE_IMPERSONATION" ||
    result.companyAndLenderDetails?.identityStatus === "POSSIBLE_IMPERSONATION" ||
    Boolean(threat?.exactMatch || threat?.packageMatch || result.loanOfferAnalysis?.hasCriticalFlags);

  if (isSerious) {
    return {
      tone: "danger",
      headline: hasSeriousDeception
        ? "Do not proceed. High-fee, review-padding, or customer-trap warning signs detected."
        : "Do not proceed. This app shows significant warning signs.",
    };
  }

  if (hasModerateDeception) {
    return {
      tone: "caution",
      headline: deception?.unhappyOrPaddedReviewsFlag
        ? "Proceed with caution — detailed customer reviews show heavy dissatisfaction despite star average."
        : deception?.highCostPredatoryFlag
        ? "Do not take blindly — user complaints flag heavy fees or hidden deductions."
        : "Proceed with extreme caution — review complaints and KFS charges carefully.",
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
  const [safePopupOpen, setSafePopupOpen] = useState(false);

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
          deceptionSignals:
            data.deceptionSignals || data.companyAndLenderDetails?.deceptionSignals,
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
        const guidanceCheck = getStrictBorrowingGuidance(normalizedResult);
        const resThreat = normalizedResult.companyAndLenderDetails?.threatIntelligence;
        const resDeception =
          normalizedResult.deceptionSignals ||
          normalizedResult.companyAndLenderDetails?.deceptionSignals;
        const hasDeceptionBlock = Boolean(
          resDeception?.kycDataHarvestFlag ||
            resDeception?.highCostPredatoryFlag ||
            resDeception?.unhappyOrPaddedReviewsFlag ||
            resDeception?.severeDeception ||
            resDeception?.ratingSkewAlert ||
            resDeception?.isGoodRatingMaskingScam
        );
        const verifiedDest =
          normalizedResult.companyAndLenderDetails?.playStoreUrl ||
          normalizedResult.companyAndLenderDetails?.officialWebsite ||
          "";
        if (
          guidanceCheck.tone === "safe" &&
          normalizedResult.riskBand === "GREEN" &&
          normalizedResult.riskScore <= 30 &&
          !hasDeceptionBlock &&
          !resThreat?.exactMatch &&
          !resThreat?.packageMatch &&
          verifiedDest
        ) {
          setSafePopupOpen(true);
        }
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
    /review|storefront|reputation|complaint/i.test(f.category)
  );

  const guidance = result ? getStrictBorrowingGuidance(result) : null;

  return (
    <section id="scan" className="relative py-2 sm:py-8 max-w-7xl mx-auto">
      {/* Scanner Input Card */}
      <div className="max-w-4xl mx-auto">
        <Card className="p-4 sm:p-8 rounded-2xl">
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2 mb-4 sm:mb-6 border-b border-slate-100 pb-3.5 sm:pb-4">
            <button
              type="button"
              onClick={() => setActiveTab("name")}
              className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
                activeTab === "name"
                  ? "bb-blue-cta text-white shadow-sm"
                  : "bg-slate-50 border border-slate-200 text-slate-600 hover:text-sky-700 hover:border-sky-300"
              }`}
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span>App / Lender</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("url")}
              className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
                activeTab === "url"
                  ? "bb-blue-cta text-white shadow-sm"
                  : "bg-slate-50 border border-slate-200 text-slate-600 hover:text-sky-700 hover:border-sky-300"
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Store / URL</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("offer")}
              className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
                activeTab === "offer"
                  ? "bb-blue-cta text-white shadow-sm"
                  : "bg-slate-50 border border-slate-200 text-slate-600 hover:text-sky-700 hover:border-sky-300"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>Offer / KFS</span>
            </button>
          </div>

          {activeTab === "name" && (
            <div className="relative">
              <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-sky-600 pointer-events-none" />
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
              <LinkIcon className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-sky-600 pointer-events-none" />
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

          <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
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

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Examples:</span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("name");
                  setAppName("KreditBee");
                  runScan({ appName: "KreditBee", websiteUrl: "", offerText: "" });
                }}
                className="px-3 py-1 rounded-full bg-slate-50 border border-slate-200 hover:border-sky-400 text-slate-700 hover:text-sky-700 font-semibold transition-colors"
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
                className="px-3 py-1 rounded-full bg-slate-50 border border-slate-200 hover:border-sky-400 text-slate-700 hover:text-sky-700 font-semibold transition-colors"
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
                className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 hover:border-rose-400 text-rose-700 font-semibold transition-colors"
              >
                Unverified 7-Day Offer
              </button>
            </div>
          </div>

          {loading && (
            <div className="mt-6 p-4 rounded-2xl bg-sky-50 border border-sky-200 text-center space-y-2.5">
              <div className="flex items-center justify-center gap-2 text-sky-900 text-xs font-semibold">
                <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
                <span>{progressStep}</span>
              </div>
              <div className="w-full max-w-md mx-auto h-1.5 rounded-full bg-sky-100 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-sky-400 to-blue-700 rounded-full animate-pulse w-3/4" />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <span className="font-semibold block">Scan Could Not Complete</span>
                  <span className="text-xs text-rose-700">{error}</span>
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
        <div className="mt-6 sm:mt-10 space-y-4 sm:space-y-8">
          {/* C. Clear Borrowing Recommendation */}
          <div
            className={`p-4 sm:p-6 rounded-2xl border shadow-sm space-y-3 sm:space-y-4 ${
              guidance.tone === "danger"
                ? "bg-rose-50 border-rose-200 text-rose-950"
                : guidance.tone === "safe"
                ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                : "bg-amber-50 border-amber-200 text-amber-950"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest opacity-80 block">
                  C. Borrowing Recommendation
                </span>
                <h2 className="text-[18px] leading-snug sm:text-2xl font-extrabold text-slate-900">
                  {guidance.headline}
                </h2>
              </div>
              <Badge
                variant={guidance.tone === "danger" ? "destructive" : guidance.tone === "safe" ? "brand" : "gold"}
                className={`text-[11px] sm:text-xs px-2.5 sm:px-3 py-1 ${guidance.tone === "safe" ? "bg-emerald-600 text-white border-emerald-700" : ""}`}
              >
                Risk Score: {result.riskScore}/100 ({result.riskClassification.replace(/_/g, " ")})
              </Badge>
            </div>

            <p className="text-[13px] sm:text-sm leading-relaxed text-slate-700">
              {result.recommendationDetails.summary}
            </p>

            {result.recommendationDetails.nextSteps.length > 0 && (
              <div className="pt-3 border-t border-black/10">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-2">
                  Practical Next Steps:
                </span>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-700">
                  {result.recommendationDetails.nextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-sky-600" />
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
            <span className="text-xs font-bold uppercase tracking-widest text-sky-700 block px-1">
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
                  <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Lock className="h-4 w-4 text-sky-600" />
                      <span>App Permissions Analysis</span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      {permFactor?.reason || "App permissions data was not available for this query."}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <MessageSquare className="h-4 w-4 text-sky-600" />
                      <span>Review &amp; Feedback Analysis</span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      {reviewFactor?.reason || "Public app-store reviews were not available for this query."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* D. Loan Details */}
          <LoanOfferCard offer={result.loanOfferAnalysis} />

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 leading-relaxed text-center">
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

      {/* Verified Real & Safe App Confirmation Popup (Includes App Logo + Verified Link) */}
      {safePopupOpen && result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Verified Safe Loan App"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white border border-emerald-200 p-5 sm:p-7 shadow-2xl text-slate-900 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                {result.companyAndLenderDetails?.appLogo &&
                !result.companyAndLenderDetails.appLogo.startsWith("data:image/svg+xml") ? (
                  <div className="h-12 w-12 rounded-2xl overflow-hidden bg-slate-50 border border-emerald-200 flex items-center justify-center p-1 shrink-0">
                    <img
                      src={
                        result.companyAndLenderDetails.appLogo.startsWith("https://")
                          ? `/api/scans/app-icon?url=${encodeURIComponent(result.companyAndLenderDetails.appLogo)}`
                          : result.companyAndLenderDetails.appLogo
                      }
                      alt={`${result.appName} logo`}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                ) : (
                  <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                )}
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1">
                    Verified Official RBI-Regulated App
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                    Yes — This App Looks Safe &amp; Genuine
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSafePopupOpen(false)}
                aria-label="Close verified safe app popup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Verified App / Brand</span>
                  <span className="font-bold text-slate-900 text-right">
                    {result.companyAndLenderDetails?.officialAppTitle || result.appName}
                  </span>
                </div>
                {result.companyAndLenderDetails?.legalLenderName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Regulated Lender</span>
                    <span className="font-bold text-emerald-700 text-right">
                      {result.companyAndLenderDetails.legalLenderName}
                    </span>
                  </div>
                )}
                {result.packageName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Verified Package ID</span>
                    <span className="font-mono text-[11px] text-slate-700 text-right break-all">
                      {result.packageName}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
                  <span className="text-slate-500">BorrowBeacon Risk Score</span>
                  <span className="font-extrabold text-emerald-700">
                    {result.riskScore}/100 ({result.riskBand})
                  </span>
                </div>
              </div>

              {(() => {
                const safeLink =
                  result.companyAndLenderDetails?.playStoreUrl ||
                  result.companyAndLenderDetails?.officialWebsite ||
                  "";
                return safeLink ? (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                      Official Verified Destination Link
                    </span>
                    <p className="text-[11px] text-emerald-900 break-all font-mono">
                      {safeLink}
                    </p>
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-xl bb-blue-cta font-bold text-xs sm:text-sm transition-all"
                    >
                      <span>Go to Official Verified App / Website</span>
                      <ExternalLink className="h-4 w-4 shrink-0" />
                    </a>
                  </div>
                ) : null;
              })()}

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Tip: Always review the official Key Fact Statement (KFS), total APR, and cooling-off period inside the app before confirming any loan, and never pay an upfront deposit outside the app.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSafePopupOpen(false)}
                className="rounded-xl px-4"
              >
                View Full Scan Breakdown
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

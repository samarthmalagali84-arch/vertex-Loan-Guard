"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building2,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Phone,
  Mail,
  UserCheck,
  FileCheck,
  AlertCircle,
  Flag,
  Smartphone,
  Globe,
} from "lucide-react";

export interface EvidenceFieldItem {
  field: string;
  value: string;
  status: "Confirmed" | "Not found" | "Unknown" | "Conflicting" | "Not applicable";
  source: string;
}

export interface DeceptionSignals {
  isGoodRatingMaskingScam?: boolean;
  kycDataHarvestFlag?: boolean;
  highCostPredatoryFlag?: boolean;
  unhappyOrPaddedReviewsFlag?: boolean;
  severeDeception?: boolean;
  ratingSkewAlert?: boolean;
  kycHarvestCount?: number;
  highCostCount?: number;
  harassmentCount?: number;
  paidReviewCount?: number;
  detailedStats?: {
    detailedCount?: number;
    detailedNegCount?: number;
    detailedNegPct?: number;
    detailedAvg?: number | null;
    shortFiveStarPctOf5?: number;
  };
  findings?: string[];
  kycSampleExcerpts?: string[];
  highCostSampleExcerpts?: string[];
  histogramStats?: {
    hasHistogram?: boolean;
    totalRatings?: number;
    oneStarPct?: number;
    lowStarPct?: number;
    skewReason?: string | null;
  };
}

export interface CompanyAndLenderDetails {
  brandName: string;
  appLogo?: string;
  companyName?: string;
  legalLenderName?: string;
  entityType?: string;
  rbiStatus: string;
  identityStatus?: string;
  appIdentityStatus?: string;
  officialPackageMatched?: boolean;
  deceptionSignals?: DeceptionSignals;
  playStoreStats?: {
    score?: number | null;
    ratingsCount?: number | null;
  } | null;
  registrationNumber?: string;
  cin?: string;
  officialWebsite?: string;
  officialAppTitle?: string;
  ownerLsp?: string;
  developer?: string;
  developerEmail?: string;
  customerSupport?: string;
  grievanceOfficer?: string;
  grievanceEmail?: string;
  grievancePhone?: string;
  verificationSource?: string;
  lastVerificationDate?: string;
  dlaMatchesCount?: number;
  lendingPartners?: string[];
  playStoreUrl?: string;
  evidenceFields?: EvidenceFieldItem[];
  threatIntelligence?: {
    isThreat?: boolean;
    exactMatch?: boolean;
    packageMatch?: boolean;
    hashMatch?: boolean;
    sources?: string[];
    evidence?: string[];
    verificationStatus?: string;
  };
}

export interface EvidenceSource {
  title: string;
  url: string;
  verified: boolean;
}

interface LenderCardProps {
  details: CompanyAndLenderDetails;
  packageName?: string;
  sources: EvidenceSource[];
  onOpenRedirectModal: (targetUrl: string, domain: string) => void;
}

export function LenderCard({
  details,
  packageName,
  sources,
  onOpenRedirectModal,
}: LenderCardProps) {
  const [logoStage, setLogoStage] = React.useState<"proxy" | "direct" | "failed">("proxy");

  React.useEffect(() => {
    setLogoStage("proxy");
  }, [details.appLogo]);

  const rawLogo =
    details.appLogo && !details.appLogo.startsWith("data:image/svg+xml")
      ? details.appLogo
      : null;
  const resolvedLogoSrc = React.useMemo(() => {
    if (!rawLogo || logoStage === "failed") return null;
    if (logoStage === "proxy" && rawLogo.startsWith("https://")) {
      return `/api/scans/app-icon?url=${encodeURIComponent(rawLogo)}`;
    }
    return rawLogo;
  }, [rawLogo, logoStage]);

  const handleLogoError = () => {
    if (logoStage === "proxy" && rawLogo?.startsWith("https://")) {
      setLogoStage("direct");
    } else {
      setLogoStage("failed");
    }
  };

  const isRegulatedLender = Boolean(
    details.entityType === "NBFC" ||
      details.entityType === "BANK" ||
      details.rbiStatus === "VERIFIED_APP_IDENTITY" ||
      details.rbiStatus === "VERIFIED_LENDER_ONLY" ||
      details.rbiStatus === "VERIFIED_REGULATED_ENTITY" ||
      (details.legalLenderName &&
        !details.legalLenderName.toLowerCase().includes("could not be independently verified"))
  );

  const isPossibleImpersonation =
    details.appIdentityStatus === "POSSIBLE_IMPERSONATION" ||
    details.identityStatus === "POSSIBLE_IMPERSONATION";
  const isConflicting =
    details.appIdentityStatus === "CONFLICTING_EVIDENCE" ||
    details.identityStatus === "CONFLICTING_EVIDENCE";
  const isAppVerified =
    details.appIdentityStatus === "VERIFIED_APP_IDENTITY" ||
    details.identityStatus === "VERIFIED_APP_IDENTITY" ||
    Boolean(details.officialPackageMatched);
  const isLenderOnlyVerified =
    !isAppVerified &&
    (details.appIdentityStatus === "VERIFIED_LENDER_ONLY" ||
      details.identityStatus === "VERIFIED_LENDER_ONLY");
  const deception = details.deceptionSignals;
  const hasDeceptionAlert = Boolean(
    deception &&
      (deception.kycDataHarvestFlag ||
        deception.highCostPredatoryFlag ||
        deception.unhappyOrPaddedReviewsFlag ||
        deception.ratingSkewAlert)
  );

  const officialUrl = details.officialWebsite || null;
  const playUrl = details.playStoreUrl || null;

  const openSafely = (url: string, fallbackLabel: string) => {
    try {
      const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
      onOpenRedirectModal(parsed.toString(), parsed.hostname);
    } catch {
      onOpenRedirectModal(url, fallbackLabel);
    }
  };

  return (
    <div className="p-4 sm:p-7 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 sm:space-y-6">
      {/* Header: Real App Icon + Name + Verification Status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 pb-3.5 sm:pb-5 border-b border-slate-100">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="relative w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-slate-50 border border-sky-200 flex items-center justify-center p-1 sm:p-1.5 shrink-0 shadow-sm">
            {resolvedLogoSrc ? (
              <img
                src={resolvedLogoSrc}
                alt={`${details.brandName} app icon`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-xl"
                onError={handleLogoError}
              />
            ) : (
              <Building2 className="h-7 w-7 text-sky-600" />
            )}
          </div>

          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-widest text-sky-700">
              A. App &amp; Lender Information
            </span>
            <h3 className="text-[18px] leading-snug sm:text-2xl font-extrabold text-slate-900 break-words">
              {details.officialAppTitle || details.brandName}
            </h3>
            <p className="text-xs text-slate-500">
              {details.developer && !details.developer.toLowerCase().includes("could not be")
                ? `Developer / Operator: ${details.developer}`
                : details.ownerLsp && !details.ownerLsp.toLowerCase().includes("could not be")
                ? `Platform Operator: ${details.ownerLsp}`
                : "Developer details unavailable in public directories"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAppVerified ? (
            <Badge variant="brand" className="px-3 py-1 text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5 mr-1 text-emerald-600" />
              App Identity Matched
            </Badge>
          ) : isPossibleImpersonation ? (
            <Badge variant="destructive" className="px-3 py-1 text-[11px]">
              <ShieldAlert className="h-3.5 w-3.5 mr-1" />
              Possible Impersonation
            </Badge>
          ) : isConflicting ? (
            <Badge variant="destructive" className="px-3 py-1 text-[11px]">
              <ShieldAlert className="h-3.5 w-3.5 mr-1" />
              Conflicting Details
            </Badge>
          ) : isLenderOnlyVerified ? (
            <Badge variant="gold" className="px-3 py-1 text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5 mr-1 text-amber-600" />
              Lender Matched (Verify App Link)
            </Badge>
          ) : (
            <Badge variant="outline" className="px-3 py-1 text-[11px]">
              <AlertCircle className="h-3.5 w-3.5 mr-1 text-amber-600" />
              App Unverified
            </Badge>
          )}

          <Badge
            variant={isRegulatedLender ? "brand" : isPossibleImpersonation ? "destructive" : "secondary"}
            className="px-3 py-1 text-[11px]"
          >
            {isRegulatedLender
              ? `Regulated ${details.entityType || "Lender"} Found`
              : "Lender Verification Unconfirmed"}
          </Badge>
        </div>
      </div>

      {/* Warning Callouts */}
      {isPossibleImpersonation && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Warning: Potential Lookalike or Cloned App</span>
          </div>
          <p className="leading-relaxed">
            The name resembles a listed lender, but the package ID or developer profile does not match official records. Do not install unofficial APK links or share permissions.
          </p>
        </div>
      )}

      {hasDeceptionAlert && deception && (
        <div
          className={`p-4 rounded-xl border space-y-2 text-xs ${
            deception.severeDeception
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider flex items-center gap-2 text-rose-800">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {deception.kycDataHarvestFlag && deception.highCostPredatoryFlag
                ? "Good-Rating Scam Warning: KYC Data Trap & High Fees"
                : deception.unhappyOrPaddedReviewsFlag && (deception.highCostPredatoryFlag || deception.kycDataHarvestFlag)
                ? "Fake-Review Padding & Customer Warning Detected"
                : deception.unhappyOrPaddedReviewsFlag
                ? "Customer Dissatisfaction / Review Padding Warning"
                : deception.kycDataHarvestFlag
                ? "KYC Data-Harvesting Trap Detected"
                : deception.highCostPredatoryFlag
                ? "High-Cost / Hidden Fee Deduction Warning"
                : "Rating Skew Alert: Check 1-Star Reviews"}
            </span>
            {details.playStoreStats?.score ? (
              <Badge variant="outline" className="text-[10px]">
                Store Avg: {Number(details.playStoreStats.score).toFixed(1)}★
                {deception.histogramStats?.oneStarPct
                  ? ` (${deception.histogramStats.oneStarPct}% 1★)`
                  : ""}
              </Badge>
            ) : null}
          </div>
          {deception.findings && deception.findings.length > 0 && (
            <ul className="space-y-1 opacity-95">
              {deception.findings.map((finding, idx) => (
                <li key={idx}>• {finding}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {details.threatIntelligence?.isThreat && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-rose-700 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Public Risk Alert Match
            </span>
            <Badge variant="destructive" className="text-[10px]">CAUTION NOTICE</Badge>
          </div>
          {details.threatIntelligence.evidence && details.threatIntelligence.evidence.length > 0 && (
            <ul className="space-y-1 text-rose-800">
              {details.threatIntelligence.evidence.map((ev, idx) => (
                <li key={idx}>• {ev}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Structured App & Lender Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 text-xs">
        <div className="p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-sky-700 uppercase tracking-wider text-[10px] font-bold">
            Backing Regulated Lender
          </p>
          <p className="font-bold text-slate-900 text-[13px] sm:text-sm">
            {details.legalLenderName &&
            !details.legalLenderName.toLowerCase().includes("could not be")
              ? details.legalLenderName
              : "Not confirmed"}
          </p>
          <span className="text-[11px] text-slate-500">
            Category: {details.entityType || "Unclassified"}
          </span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-sky-700 uppercase tracking-wider text-[10px] font-bold">
            Package ID
          </p>
          <p className="font-semibold text-slate-900 text-[13px] sm:text-sm break-all">
            {packageName || "Not provided"}
          </p>
          <span className="text-[11px] text-slate-500">
            Registration: {details.registrationNumber && details.registrationNumber !== "Unavailable" ? details.registrationNumber : "Not listed"}
          </span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-sky-700 uppercase tracking-wider text-[10px] font-bold">
            Developer &amp; Grievance Contact
          </p>
          <p className="font-semibold text-slate-900 flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            <span>{details.grievanceOfficer || "Check official Key Fact Statement"}</span>
          </p>
          <div className="space-y-0.5 text-[11px] text-slate-600 pt-0.5">
            {details.grievanceEmail && (
              <p className="flex items-center gap-1 break-all">
                <Mail className="h-3 w-3 text-sky-600 shrink-0" />
                <span>{details.grievanceEmail}</span>
              </p>
            )}
            {details.grievancePhone && (
              <p className="flex items-center gap-1">
                <Phone className="h-3 w-3 text-sky-600 shrink-0" />
                <span>{details.grievancePhone}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Verification Evidence Breakdown Table */}
      {details.evidenceFields && details.evidenceFields.length > 0 && (
        <div className="p-3 sm:p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <FileCheck className="h-4 w-4 text-sky-600" />
              <span>Available Evidence Checklist</span>
            </span>
            <span className="text-slate-500 text-[11px] sm:text-xs font-semibold">
              {details.evidenceFields.filter((f) => f.status === "Confirmed").length}/
              {details.evidenceFields.length} Confirmed
            </span>
          </div>

          <div className="sm:hidden divide-y divide-slate-200">
            {details.evidenceFields.map((item, idx) => (
              <div key={idx} className="py-2 first:pt-0.5 last:pb-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] font-semibold text-slate-900 leading-snug">{item.field}</span>
                  <span
                    className={`shrink-0 inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      item.status === "Confirmed"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : item.status === "Conflicting"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : item.status === "Unknown"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 break-words leading-snug">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                  <th className="pb-2 font-semibold">Item Checked</th>
                  <th className="pb-2 font-semibold">Observed Value</th>
                  <th className="pb-2 font-semibold text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {details.evidenceFields.map((item, idx) => (
                  <tr key={idx} className="hover:bg-sky-50/40 transition-colors">
                    <td className="py-2 pr-3 font-semibold text-slate-900">{item.field}</td>
                    <td className="py-2 pr-3 text-slate-600 max-w-[260px] truncate" title={item.value}>
                      {item.value}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                          item.status === "Confirmed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : item.status === "Conflicting"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : item.status === "Unknown"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Partner NBFCs / Co-Lenders */}
      {details.lendingPartners && details.lendingPartners.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
            Disclosed Co-Lending Partners ({details.lendingPartners.length})
          </p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {details.lendingPartners.map((partner, idx) => (
              <Badge key={idx} variant="secondary" className="text-[11px] sm:text-xs font-normal text-left whitespace-normal py-1">
                {partner}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* E. Official Actions */}
      <div className="pt-3.5 sm:pt-4 border-t border-slate-100 space-y-2.5 sm:space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-widest text-sky-700">
          E. Official Actions
        </p>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 sm:gap-3">
          {playUrl ? (
            <Button
              type="button"
              size="sm"
              onClick={() => openSafely(playUrl, "play.google.com")}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 gap-2 rounded-xl"
            >
              <Smartphone className="h-4 w-4" />
              <span>Visit Official App</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 gap-2 rounded-xl opacity-55"
            >
              <Smartphone className="h-4 w-4" />
              <span>Official App Link Unavailable</span>
            </Button>
          )}

          {officialUrl && isRegulatedLender ? (
            <Button
              type="button"
              variant="cyber"
              size="sm"
              onClick={() => openSafely(officialUrl, officialUrl)}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 gap-2 rounded-xl"
            >
              <Globe className="h-4 w-4" />
              <span>Visit Official Website</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 gap-2 rounded-xl opacity-55"
            >
              <Globe className="h-4 w-4" />
              <span>Official Website Unverified</span>
            </Button>
          )}

          <Button asChild variant="outline" size="sm" className="w-full sm:w-auto min-h-[42px] sm:min-h-0 rounded-xl">
            <Link
              href={`/lenders?q=${encodeURIComponent(details.legalLenderName && !details.legalLenderName.toLowerCase().includes("could not be") ? details.legalLenderName : details.brandName)}`}
            >
              View Lender Details
            </Link>
          </Button>

          <Button asChild variant="destructive" size="sm" className="w-full sm:w-auto min-h-[42px] sm:min-h-0 rounded-xl gap-1.5">
            <Link
              href={`/report?target=${encodeURIComponent(details.brandName)}&category=FAKE_APP`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Report Suspicious App</span>
            </Link>
          </Button>
        </div>

        {sources && sources.length > 0 && (
          <div className="pt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Sources:</span>
            {sources.map((src, idx) => (
              <a
                key={idx}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-sky-700 hover:bg-sky-50 hover:border-sky-300 transition-colors"
              >
                <span>{src.title}</span>
                <ExternalLink className="h-3 w-3 text-sky-600" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

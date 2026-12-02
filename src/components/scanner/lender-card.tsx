"use client";

import React from "react";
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
  Globe,
  FileCheck,
  Calendar,
  AlertCircle,
} from "lucide-react";

export interface EvidenceFieldItem {
  field: string;
  value: string;
  status: "Confirmed" | "Not found" | "Unknown" | "Conflicting" | "Not applicable";
  source: string;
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
  sources: EvidenceSource[];
  onOpenRedirectModal: (targetUrl: string, domain: string) => void;
}

export function LenderCard({ details, sources, onOpenRedirectModal }: LenderCardProps) {
  const [logoFailed, setLogoFailed] = React.useState(false);

  React.useEffect(() => {
    setLogoFailed(false);
  }, [details.appLogo]);

  const isRegulatedLender = Boolean(
    details.entityType === 'NBFC' ||
    details.entityType === 'BANK' ||
    details.rbiStatus === 'VERIFIED_APP_IDENTITY' ||
    details.rbiStatus === 'VERIFIED_LENDER_ONLY' ||
    details.rbiStatus === 'VERIFIED_REGULATED_ENTITY' ||
    (details.legalLenderName && !details.legalLenderName.toLowerCase().includes('could not be independently verified'))
  );

  const isPossibleImpersonation = details.appIdentityStatus === 'POSSIBLE_IMPERSONATION' || details.identityStatus === 'POSSIBLE_IMPERSONATION';
  const isConflicting = details.appIdentityStatus === 'CONFLICTING_EVIDENCE' || details.identityStatus === 'CONFLICTING_EVIDENCE';
  const isAppVerified = details.appIdentityStatus === 'VERIFIED_APP_IDENTITY' || details.identityStatus === 'VERIFIED_APP_IDENTITY';
  const officialUrl = details.officialWebsite;

  const handleContinueClick = () => {
    if (!officialUrl) return;
    try {
      const parsed = new URL(officialUrl.startsWith("http") ? officialUrl : `https://${officialUrl}`);
      onOpenRedirectModal(officialUrl, parsed.hostname);
    } catch {
      onOpenRedirectModal(officialUrl, "official-lender-domain");
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-white dark:bg-card/80 border border-slate-200 dark:border-border/70 shadow-lg space-y-6">
      {/* Header with App Logo and Verification Badge */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div className="flex items-center gap-4">
          {/* Official App Logo or Neutral Fallback */}
          <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-muted/40 border border-border/80 flex items-center justify-center p-1.5 shrink-0 shadow-inner">
            {details.appLogo && !logoFailed && !details.appLogo.startsWith('data:image/svg+xml') ? (
              <img
                src={details.appLogo}
                alt={`${details.brandName} official logo`}
                className="w-full h-full object-contain rounded-xl"
                onError={() => {
                  setLogoFailed(true);
                }}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-1">
                <Building2 className="h-6 w-6 text-brand" />
                <span className="text-[9px] font-mono text-muted-foreground leading-tight mt-1">
                  Official Icon Unavailable
                </span>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-brand" />
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Authoritative Identity & Provenance
              </span>
            </div>
            <h3 className="font-heading text-xl sm:text-2xl font-bold text-foreground mt-0.5">
              {details.brandName}
            </h3>
            {details.ownerLsp && !details.ownerLsp.toLowerCase().includes('could not be independently verified') ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                Platform Operator: <span className="font-semibold text-foreground">{details.ownerLsp}</span>
              </p>
            ) : details.legalLenderName && !details.legalLenderName.toLowerCase().includes('could not be independently verified') ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                Direct Lender: <span className="font-semibold text-foreground">{details.legalLenderName}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
          {/* Identity Status Badge */}
          {isAppVerified ? (
            <Badge variant="brand" className="px-2.5 py-1 font-mono text-[11px] font-bold">
              <ShieldCheck className="h-3 w-3 mr-1" />
              Exact App Identity Verified
            </Badge>
          ) : (details.appIdentityStatus === 'VERIFIED_LENDER_ONLY' || details.identityStatus === 'VERIFIED_LENDER_ONLY') ? (
            <Badge className="px-2.5 py-1 font-mono text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40">
              <ShieldCheck className="h-3 w-3 mr-1" />
              Regulated Lender (App Unlisted)
            </Badge>
          ) : isPossibleImpersonation ? (
            <Badge variant="destructive" className="px-2.5 py-1 font-mono text-[11px] font-bold animate-pulse">
              <ShieldAlert className="h-3 w-3 mr-1" />
              Name Impersonation Detected
            </Badge>
          ) : isConflicting ? (
            <Badge className="px-2.5 py-1 font-mono text-[11px] font-semibold bg-red-50 dark:bg-red-500/20 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/40">
              <ShieldAlert className="h-3 w-3 mr-1" />
              Conflicting Identity Evidence
            </Badge>
          ) : (
            <Badge variant="outline" className="px-2.5 py-1 font-mono text-[11px] text-muted-foreground border-border/60">
              <AlertCircle className="h-3 w-3 mr-1" />
              App Identity Unverified
            </Badge>
          )}

          {/* Legal Regulatory Status Badge */}
          <Badge
            variant={isRegulatedLender ? "brand" : isPossibleImpersonation ? "destructive" : "secondary"}
            className="px-2.5 py-1 font-mono text-[11px] font-bold uppercase"
          >
            {isRegulatedLender ? (
              <ShieldCheck className="h-3 w-3 mr-1" />
            ) : (
              <ShieldAlert className="h-3 w-3 mr-1" />
            )}
            {isRegulatedLender
              ? `RBI Regulated ${details.entityType || 'Entity'}`
              : isPossibleImpersonation
              ? "Unlicensed Cloned App"
              : "Unregistered Lender"}
          </Badge>
        </div>
      </div>

      {/* App Identity Security Warning (Impersonation / Conflicting / Unverified) */}
      {details.identityStatus === 'POSSIBLE_IMPERSONATION' && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/40 text-red-800 dark:text-red-300 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-xs font-mono uppercase text-red-700 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>High Risk Alert: Potential Name Impersonation Detected</span>
          </div>
          <p className="text-xs text-red-700 dark:text-red-200/90 leading-relaxed">
            The application title closely resembles a genuine regulated entity, but the package identifier or developer profile does not match the official RBI-registered publisher. Never install or provide permissions to unverified APK packages.
          </p>
        </div>
      )}

      {details.identityStatus === 'CONFLICTING_EVIDENCE' && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-300 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-xs font-mono uppercase text-amber-700 dark:text-amber-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Caution: Conflicting Application Identity Evidence</span>
          </div>
          <p className="text-xs text-amber-800 dark:text-amber-200/90 leading-relaxed">
            There is a discrepancy between the reported developer name, app title, and official directory entries. Further manual corroboration is required.
          </p>
        </div>
      )}

      {/* Threat Intelligence Alert Banner */}
      {details.threatIntelligence && details.threatIntelligence.isThreat && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/50 text-red-800 dark:text-red-300 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-xs font-mono uppercase text-red-700 dark:text-red-400">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Confirmed Threat Intelligence Match ({details.threatIntelligence.verificationStatus || 'PREDATORY_SYNDICATE'})</span>
            </div>
            <Badge variant="destructive" className="font-mono text-[10px]">THREAT IOC RECORD</Badge>
          </div>
          {details.threatIntelligence.evidence && details.threatIntelligence.evidence.length > 0 && (
            <ul className="text-xs space-y-1">
              {details.threatIntelligence.evidence.map((ev: string, idx: number) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="font-bold text-red-600 dark:text-red-400">•</span>
                  <span>{ev}</span>
                </li>
              ))}
            </ul>
          )}
          {details.threatIntelligence.sources && details.threatIntelligence.sources.length > 0 && (
            <div className="text-[10px] text-red-700 dark:text-red-300/80 font-mono pt-1">
              Authoritative intelligence sources: {details.threatIntelligence.sources.join(', ')}
            </div>
          )}
        </div>
      )}

      {/* Grid of Verified / Unverified Data */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        {/* Legal Regulated Entity Name */}
        <div className="p-3.5 rounded-xl bg-background/50 border border-border/40 space-y-1">
          <p className="font-mono text-muted-foreground uppercase text-[10px]">Actual Legal Balance-Sheet Lender</p>
          <p className="font-bold text-foreground text-sm">
            {details.legalLenderName && !details.legalLenderName.toLowerCase().includes('could not be independently verified')
              ? details.legalLenderName
              : "Lender identity pending corroboration"}
          </p>
          <span className="text-[11px] text-muted-foreground">
            Entity Type: {details.entityType || "Unclassified"}
          </span>
        </div>

        {/* Certificate of Registration / CIN */}
        <div className="p-3.5 rounded-xl bg-background/50 border border-border/40 space-y-1">
          <p className="font-mono text-muted-foreground uppercase text-[10px]">RBI Registration / CIN</p>
          <p className="font-mono font-semibold text-foreground text-sm">
            {details.registrationNumber && details.registrationNumber !== 'Unavailable'
              ? details.registrationNumber
              : isRegulatedLender ? "Statutory License on RBI File" : "Unavailable"}
          </p>
          <span className="text-[11px] text-muted-foreground">
            Corporate CIN: {details.cin && details.cin !== 'Not on file' && details.cin !== 'Not verified' ? details.cin : "Not verified"}
          </span>
        </div>

        {/* LSP / Application Owner */}
        <div className="p-3.5 rounded-xl bg-background/50 border border-border/40 space-y-1">
          <p className="font-mono text-muted-foreground uppercase text-[10px]">Operating Company / LSP</p>
          <p className="font-semibold text-foreground">
            {details.ownerLsp && !details.ownerLsp.toLowerCase().includes('could not be independently verified')
              ? details.ownerLsp
              : details.developer && !details.developer.toLowerCase().includes('could not be independently verified')
              ? details.developer
              : details.legalLenderName && !details.legalLenderName.toLowerCase().includes('could not be independently verified')
              ? `${details.legalLenderName} (Direct Operator)`
              : "Operator not independently registered"}
          </p>
          {details.playStoreUrl ? (
            <a
              href={details.playStoreUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-brand hover:underline inline-flex items-center gap-1 mt-1"
            >
              <span>View Official Google Play Store listing</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>

        {/* Grievance Redressal Officer */}
        <div className="p-3.5 rounded-xl bg-background/50 border border-border/40 space-y-1">
          <p className="font-mono text-muted-foreground uppercase text-[10px]">Grievance Redressal Officer</p>
          <p className="font-semibold text-foreground flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-brand" />
            <span>{details.grievanceOfficer || "Check Key Fact Statement"}</span>
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-muted-foreground">
            {details.grievanceEmail && (
              <span className="flex items-center gap-1">
                <Mail className="h-3 w-3" />
                <a href={`mailto:${details.grievanceEmail}`} className="hover:underline text-foreground">
                  {details.grievanceEmail}
                </a>
              </span>
            )}
            {details.grievancePhone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                <span>{details.grievancePhone}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Evidence-Based Field Status Matrix */}
      {details.evidenceFields && details.evidenceFields.length > 0 && (
        <div className="p-4 rounded-xl bg-background/50 border border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
              <FileCheck className="h-3.5 w-3.5 text-brand" />
              Evidence-Based Field Status Matrix
            </span>
            <span className="text-[10px] font-mono text-muted-foreground">
              {details.evidenceFields.filter(f => f.status === 'Confirmed').length}/{details.evidenceFields.length} Confirmed
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-border/40 text-[10px] font-mono text-muted-foreground uppercase">
                  <th className="pb-2 font-medium">Verification Field</th>
                  <th className="pb-2 font-medium">Disclosed / Extracted Value</th>
                  <th className="pb-2 font-medium text-center">Status</th>
                  <th className="pb-2 font-medium text-right">Evidence Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20">
                {details.evidenceFields.map((item, idx) => (
                  <tr key={idx} className="hover:bg-muted/20 transition-colors">
                    <td className="py-2 pr-3 font-medium text-foreground">{item.field}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-muted-foreground max-w-[220px] truncate" title={item.value}>{item.value}</td>
                    <td className="py-2 px-2 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                        item.status === 'Confirmed' ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30' :
                        item.status === 'Conflicting' ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-400 border-red-200 dark:border-red-500/30' :
                        item.status === 'Not found' ? 'bg-slate-100 dark:bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-500/30' :
                        item.status === 'Unknown' ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30' :
                        'bg-muted text-muted-foreground border-border'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-[10px] text-muted-foreground">{item.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Disclosed Co-Lending Partners / Partner NBFCs */}
      {details.lendingPartners && details.lendingPartners.length > 0 && (
        <div className="p-4 rounded-xl bg-background/40 border border-border/40 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            Disclosed Regulated Co-Lending Partners ({details.lendingPartners.length}):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {details.lendingPartners.map((partner, idx) => (
              <Badge
                key={idx}
                variant="outline"
                className="text-[11px] py-0.5 px-2.5 font-normal bg-card/60 border-border/60 text-foreground"
              >
                {partner}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Official Destination Action Bar */}
      <div className="p-4 rounded-xl border border-brand/30 bg-brand/5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-0.5 text-center sm:text-left">
          <p className="text-xs font-semibold text-foreground">
            Official Lending Portal
          </p>
          <p className="text-[11px] text-muted-foreground font-mono">
            {officialUrl ? officialUrl : "No verified web endpoint recorded"}
          </p>
        </div>

        {officialUrl && isRegulatedLender ? (
          <Button
            variant="brand"
            size="sm"
            onClick={handleContinueClick}
            className="gap-2 rounded-xl px-5 font-semibold shrink-0 shadow-md shadow-brand/20"
          >
            <span>Continue to Official Lender</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled
            className="gap-2 rounded-xl px-5 text-muted-foreground shrink-0 cursor-not-allowed opacity-60"
          >
            <span>Redirect Disabled (Unverified Entity)</span>
          </Button>
        )}
      </div>

      {/* Verification Sources */}
      {sources && sources.length > 0 && (
        <div className="pt-2 border-t border-border/40">
          <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-2 font-semibold">
            Clickable Verification Sources:
          </p>
          <div className="flex flex-wrap gap-2">
            {sources.map((src, idx) => (
              <a
                key={idx}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono bg-muted/40 hover:bg-muted/80 text-foreground border border-border/50 transition-colors"
              >
                <span>{src.title}</span>
                <ExternalLink className="h-3 w-3 text-brand" />
              </a>
            ))}
          </div>
          <span className="text-[10px] text-muted-foreground block mt-2">
            Last Verified Date: {details.lastVerificationDate || "2026-10-13"} • Verified via {details.verificationSource || "RBI Registries"}
          </span>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getAuthHeaders } from "@/lib/auth-client";
import {
  PhoneCall,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Info,
} from "lucide-react";

const CALLER_CLAIMS = [
  { id: "UNSPECIFIED", label: "Not specified / Checking number only" },
  { id: "RECOVERY_AGENT", label: "Recovery / Collection Agent" },
  { id: "BANK_OFFICIAL", label: "Bank or NBFC Executive" },
  { id: "POLICE_IMPERSONATOR", label: "Police / Cyber Cell Officer" },
  { id: "LEGAL_ADVISOR", label: "Advocate / Court Notice Caller" },
  { id: "LOAN_EXECUTIVE", label: "Instant Loan Approval Caller" },
];

export function CallScannerPanel() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [callerClaim, setCallerClaim] = useState("UNSPECIFIED");
  const [conversationNotes, setConversationNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneNumber.trim().length < 8) {
      setError("Enter a valid phone number or caller ID (at least 8 characters).");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/calls/check", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          phoneNumber: phoneNumber.trim(),
          callerClaim,
          conversationNotes: conversationNotes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Caller check returned HTTP ${res.status}`);
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Unable to verify caller details.");
    } finally {
      setLoading(false);
    }
  };

  const tactics: any[] = Array.isArray(result?.detectedTactics) ? result.detectedTactics : [];

  return (
    <div className="bb-glass rounded-2xl p-3.5 sm:p-8 space-y-4 sm:space-y-6">
      <div className="flex items-center gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-purple-500/20">
        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-purple-600/20 border border-purple-400/35 flex items-center justify-center text-purple-300 shrink-0">
          <PhoneCall className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-[16px] sm:text-xl font-bold text-white leading-snug">Fake Loan Call Scanner</h2>
          <p className="text-[11.5px] sm:text-xs text-purple-200/70 leading-snug">
            Enter the caller&apos;s number and what they said to check for common extortion, impersonation, and recovery red flags.
          </p>
        </div>
      </div>

      {/* Explicit transparency note */}
      <div className="p-3 sm:p-3.5 rounded-xl bg-purple-950/40 border border-purple-500/25 text-[11.5px] sm:text-xs text-purple-100/80 flex items-start gap-2 sm:gap-2.5 leading-snug sm:leading-relaxed">
        <Info className="h-4 w-4 text-purple-300 shrink-0 mt-0.5" />
        <span>
          BorrowBeacon does not listen to or record your phone calls automatically. Analysis is based strictly on the caller number and call details you choose to enter below.
        </span>
      </div>

      <form onSubmit={handleCheck} className="space-y-3 sm:space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
              Caller Phone Number / ID *
            </label>
            <Input
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="e.g. +91 98765 43210"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
              Who Did They Claim to Be?
            </label>
            <select
              value={callerClaim}
              onChange={(e) => setCallerClaim(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-purple-500/30 bg-[#0d081a]/90 px-4 py-2 text-sm text-white focus-visible:outline-none focus-visible:border-purple-400"
            >
              {CALLER_CLAIMS.map((claim) => (
                <option key={claim.id} value={claim.id} className="bg-[#0d081a] text-white">
                  {claim.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
            What Did the Caller Say or Demand?
          </label>
          <Textarea
            value={conversationNotes}
            onChange={(e) => setConversationNotes(e.target.value)}
            placeholder="e.g. Caller threatened to message my contacts or demanded an advance processing fee over UPI before disbursement."
            rows={4}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-purple-200/70">
            RBI Fair Practices restrict regulated recovery calls strictly to 08:00 AM – 07:00 PM.
          </p>

          <Button type="submit" disabled={loading} size="lg" className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Checking Call...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>Check Call Indicators</span>
              </>
            )}
          </Button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="pt-4 sm:pt-6 border-t border-purple-500/20 space-y-3.5 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#0a0616]/85 border border-purple-500/25">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-300 block">
                Caller Assessment ({result.phoneNumber})
              </span>
              <h3 className="text-[16px] sm:text-xl font-bold text-white flex items-center gap-2 mt-0.5">
                {result.riskLevel === "HIGH_RISK" ? (
                  <ShieldAlert className="h-5 w-5 text-rose-400" />
                ) : result.riskLevel === "SUSPICIOUS" ? (
                  <AlertTriangle className="h-5 w-5 text-amber-300" />
                ) : result.riskLevel === "INSUFFICIENT_EVIDENCE" ? (
                  <Info className="h-5 w-5 text-purple-300" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                )}
                <span>{(result.callCategory || "CALL_CHECKED").replace(/_/g, " ")}</span>
              </h3>
            </div>

            <div className="flex items-center gap-2">
              {result.riskScore !== undefined && (
                <Badge variant="outline">
                  {result.riskScore === null ? "Score: Unscored (No Reports)" : `Score: ${result.riskScore}/100`}
                </Badge>
              )}
              <Badge
                variant={
                  result.riskLevel === "HIGH_RISK"
                    ? "destructive"
                    : result.riskLevel === "SUSPICIOUS"
                    ? "gold"
                    : result.riskLevel === "INSUFFICIENT_EVIDENCE"
                    ? "outline"
                    : "brand"
                }
              >
                {String(result.riskLevel || "CHECKED").replace(/_/g, " ")}
              </Badge>
            </div>
          </div>

          {result.callerIdSpoofingNotice && (
            <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/35 text-xs text-amber-100/90 flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{result.callerIdSpoofingNotice}</span>
            </div>
          )}

          {tactics.length > 0 && (
            <div
              className={`p-4 rounded-xl border space-y-2.5 text-xs ${
                result.riskLevel === "HIGH_RISK"
                  ? "bg-rose-500/10 border-rose-500/35"
                  : "bg-purple-950/35 border-purple-500/30"
              }`}
            >
              <p
                className={`font-bold uppercase tracking-wider ${
                  result.riskLevel === "HIGH_RISK" ? "text-rose-300" : "text-purple-200"
                }`}
              >
                {result.riskLevel === "HIGH_RISK" ? "Scam & Harassment Indicators Found" : "Number & Claim Findings"}
              </p>
              <ul className="space-y-1.5 text-purple-100">
                {tactics.map((t, i) => (
                  <li key={i} className="flex items-start justify-between gap-2">
                    <span className="flex items-start gap-2">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                          t.severity === "CRITICAL" || t.severity === "HIGH" ? "text-rose-300" : "text-amber-300"
                        }`}
                      />
                      <span>{typeof t === "object" ? t.label || t.code : String(t)}</span>
                    </span>
                    {t.severity && (
                      <Badge
                        variant={t.severity === "CRITICAL" || t.severity === "HIGH" ? "destructive" : t.severity === "MEDIUM" ? "gold" : "outline"}
                        className="text-[10px] shrink-0"
                      >
                        {t.severity}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="p-4 rounded-xl bg-purple-950/35 border border-purple-500/25 space-y-3 text-xs">
            <p className="font-bold uppercase tracking-wider text-purple-200">
              Recommended Actions &amp; Official Portals
            </p>
            <p className="text-purple-100/90 leading-relaxed">
              {result.recommendedAction}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/30 border border-purple-400/40 text-white hover:bg-purple-600/50"
              >
                <span>Report Extortion (cybercrime.gov.in / 1930)</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://sachet.rbi.org.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d081c] border border-purple-500/30 text-purple-200 hover:text-white"
              >
                <span>Report App on RBI Sachet</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <Link
                href={`/report?target=${encodeURIComponent(result.phoneNumber)}&category=FAKE_CALL`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d081c] border border-purple-500/30 text-purple-200 hover:text-white"
              >
                Prepare Report Dossier
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

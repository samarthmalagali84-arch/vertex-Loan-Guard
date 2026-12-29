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
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-8 space-y-4 sm:space-y-6">
      <div className="flex items-center gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-slate-200">
        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
          <PhoneCall className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-[16px] sm:text-xl font-bold text-slate-900 leading-snug">Fake Loan Call Scanner</h2>
          <p className="text-[11.5px] sm:text-xs text-slate-600 leading-snug">
            Enter the caller&apos;s number and what they said to check for common extortion, impersonation, and recovery red flags.
          </p>
        </div>
      </div>

      {/* Explicit transparency note */}
      <div className="p-3 sm:p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-[11.5px] sm:text-xs text-slate-700 flex items-start gap-2 sm:gap-2.5 leading-snug sm:leading-relaxed">
        <Info className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
        <span>
          BorrowBeacon does not listen to or record your phone calls automatically. Analysis is based strictly on the caller number and call details you choose to enter below.
        </span>
      </div>

      <form onSubmit={handleCheck} className="space-y-3 sm:space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Caller Phone Number / ID *
            </label>
            <Input
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="e.g. +91 98765 43210"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Who Did They Claim to Be?
            </label>
            <select
              value={callerClaim}
              onChange={(e) => setCallerClaim(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:border-sky-500 focus-visible:bg-white"
            >
              {CALLER_CLAIMS.map((claim) => (
                <option key={claim.id} value={claim.id} className="bg-white text-slate-900">
                  {claim.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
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
          <p className="text-xs text-slate-500">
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
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="pt-4 sm:pt-6 border-t border-slate-200 space-y-3.5 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 block">
                Caller Assessment ({result.phoneNumber})
              </span>
              <h3 className="text-[16px] sm:text-xl font-bold text-slate-900 flex items-center gap-2 mt-0.5">
                {result.riskLevel === "HIGH_RISK" ? (
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                ) : result.riskLevel === "SUSPICIOUS" ? (
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                ) : result.riskLevel === "INSUFFICIENT_EVIDENCE" ? (
                  <Info className="h-5 w-5 text-sky-600" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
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
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{result.callerIdSpoofingNotice}</span>
            </div>
          )}

          {tactics.length > 0 && (
            <div
              className={`p-4 rounded-xl border space-y-2.5 text-xs ${
                result.riskLevel === "HIGH_RISK"
                  ? "bg-rose-50 border-rose-200"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <p
                className={`font-bold uppercase tracking-wider ${
                  result.riskLevel === "HIGH_RISK" ? "text-rose-700" : "text-sky-700"
                }`}
              >
                {result.riskLevel === "HIGH_RISK" ? "Scam & Harassment Indicators Found" : "Number & Claim Findings"}
              </p>
              <ul className="space-y-1.5 text-slate-800">
                {tactics.map((t, i) => (
                  <li key={i} className="flex items-start justify-between gap-2">
                    <span className="flex items-start gap-2">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                          t.severity === "CRITICAL" || t.severity === "HIGH" ? "text-rose-600" : "text-amber-600"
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

          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-3 text-xs">
            <p className="font-bold uppercase tracking-wider text-sky-900">
              Recommended Actions &amp; Official Portals
            </p>
            <p className="text-slate-700 leading-relaxed">
              {result.recommendedAction}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bb-blue-cta text-white font-semibold"
              >
                <span>Report Extortion (cybercrime.gov.in / 1930)</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://sachet.rbi.org.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-sky-300 hover:text-sky-700 font-semibold"
              >
                <span>Report App on RBI Sachet</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <Link
                href={`/report?target=${encodeURIComponent(result.phoneNumber)}&category=FAKE_CALL`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-sky-300 hover:text-sky-700 font-semibold"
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

"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  PhoneCall,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  PhoneOff,
  UserX,
  Clock
} from "lucide-react";
import Link from "next/link";

const CALLER_CLAIMS = [
  { id: "RECOVERY_AGENT", label: "Recovery / Collection Agent" },
  { id: "BANK_OFFICIAL", label: "Bank or NBFC Executive" },
  { id: "POLICE_IMPERSONATOR", label: "Police / Cyber Cell Officer" },
  { id: "LEGAL_ADVISOR", label: "Advocate / Court Official" },
  { id: "LOAN_EXECUTIVE", label: "Instant Loan Approval Representative" },
];

export default function CallScannerPage() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [callerClaim, setCallerClaim] = useState("RECOVERY_AGENT");
  const [conversationNotes, setConversationNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) {
      setError("Please enter the caller's phone number or caller ID.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/calls/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber,
          callerClaim,
          conversationNotes
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Checker returned status ${res.status}`);
      }
      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to analyze call incident.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <PhoneCall className="h-3.5 w-3.5 mr-1" />
          HARASSMENT & EXTORTION DEFENSE
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Fake Call & <span className="text-brand">Harassment Detector</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Identify predatory recovery calls, fake legal notices, police impersonation, and violations of RBI Fair Practices Code for loan recovery.
        </p>

        {/* Scanner Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
          <Link
            href="/scan"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            Loan Application Scanner
          </Link>
          <Link
            href="/scan-messages"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            WhatsApp & SMS Scanner
          </Link>
          <Link
            href="/scan-apk"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            APK Security Scanner
          </Link>
          <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-brand text-black shadow-sm">
            Fake Call & Harassment Detector
          </span>
        </div>
      </div>

      {/* Main Scanner Card */}
      <Card className="border border-border/70 bg-card/80 backdrop-blur-xl shadow-xl rounded-2xl">
        <CardHeader className="border-b border-border/40 pb-4">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <PhoneCall className="h-5 w-5 text-brand" />
            Report & Verify Suspicious / Harassing Caller
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <form onSubmit={handleScan} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2">
                  Caller Phone Number / Caller ID
                </label>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2">
                  Caller&apos;s Stated Claim / Authority
                </label>
                <select
                  value={callerClaim}
                  onChange={(e) => setCallerClaim(e.target.value)}
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                >
                  {CALLER_CLAIMS.map((claim) => (
                    <option key={claim.id} value={claim.id}>
                      {claim.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2">
                What Did the Caller Say or Threaten?
              </label>
              <textarea
                value={conversationNotes}
                onChange={(e) => setConversationNotes(e.target.value)}
                placeholder="e.g. 'Caller threatened to message my contacts on WhatsApp and send fake legal summons to my office if I do not pay within 30 minutes.'"
                rows={4}
                className="w-full rounded-xl bg-background/60 border border-border/70 px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-muted-foreground">
                🛡️ RBI Rule Reminder: Regulated recovery agents cannot call before 8:00 AM or after 7:00 PM, or threaten family contacts.
              </p>
              <Button
                type="submit"
                disabled={loading}
                variant="brand"
                className="rounded-xl px-6 font-semibold shadow-md shadow-brand/20 gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>{loading ? "Checking Incident..." : "Verify Caller & Tactics"}</span>
              </Button>
            </div>
          </form>

          {error && (
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Results Display */}
          {result && (
            <div className="mt-6 pt-6 border-t border-border/40 space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-background/60 border border-border/60">
                <div>
                  <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Call Classification & Risk
                  </span>
                  <h3 className="text-xl font-bold text-foreground mt-0.5 flex items-center gap-2">
                    {result.riskLevel === "HIGH_RISK" ? (
                      <ShieldAlert className="h-5 w-5 text-red-500" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-brand" />
                    )}
                    <span>{result.callCategory?.replace(/_/g, " ") || "SUSPICIOUS_RECOVERY_CALL"}</span>
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  {result.riskScore !== undefined && (
                    <Badge variant="outline" className="font-mono text-xs px-2.5 py-1 border-border/80">
                      Score: {result.riskScore}/100
                    </Badge>
                  )}
                  <Badge
                    variant={result.riskLevel === "HIGH_RISK" ? "destructive" : "secondary"}
                    className="font-mono text-xs px-3 py-1"
                  >
                    {result.riskLevel}
                  </Badge>
                </div>
              </div>

              {/* Detected Intimidation Tactics */}
              {result.detectedTactics && result.detectedTactics.length > 0 && (
                <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-wider text-destructive font-semibold">
                    Detected Predatory / Illegal Tactics:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.detectedTactics.map((tactic: any, i: number) => {
                      const text = typeof tactic === "object" && tactic !== null
                        ? (tactic.label || tactic.code || JSON.stringify(tactic))
                        : String(tactic);
                      return (
                        <Badge key={i} variant="destructive" className="text-xs py-1 px-2.5 font-sans leading-relaxed">
                          🚫 {text}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Legal Recourse & Actions */}
              <div className="p-4 rounded-xl bg-brand/5 border border-brand/20 space-y-3">
                <p className="text-xs font-mono uppercase tracking-wider text-brand font-semibold">
                  Official Protection & Complaint Channels:
                </p>
                <p className="text-xs text-foreground leading-relaxed">
                  {result.recommendedAction || "Do not transfer money to personal UPI accounts. Demand the formal registered NBFC name and loan account number. You can lodge an immediate grievance on RBI Sachet or report extortion on cybercrime.gov.in."}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href="https://sachet.rbi.org.in/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand text-black hover:bg-brand/90 transition-all shadow-sm"
                  >
                    <span>Lodge Report on RBI Sachet</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href="https://cybercrime.gov.in/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted/60 hover:bg-muted text-foreground border border-border/50 transition-all"
                  >
                    <span>National Cyber Crime Portal (1930)</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

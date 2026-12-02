"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  MessageSquareWarning,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
  ExternalLink,
  ArrowRight
} from "lucide-react";
import Link from "next/link";

export default function MessageScannerPage() {
  const [messageText, setMessageText] = useState("");
  const [messageChannel, setMessageChannel] = useState<"WHATSAPP" | "SMS" | "TELEGRAM">("WHATSAPP");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || messageText.length < 5) {
      setError("Please paste the message text to analyze (minimum 5 characters).");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/messages/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageText, channel: messageChannel })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Scanner returned status ${res.status}`);
      }
      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to analyze message.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <MessageSquareWarning className="h-3.5 w-3.5 mr-1" />
          COMMUNICATION THREAT INTELLIGENCE
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          WhatsApp & SMS <span className="text-brand">Message Scanner</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Analyze suspicious text messages, fake loan offers, threat intimations, extortion notices, and fraudulent payment links.
        </p>

        {/* Scanner Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
          <Link
            href="/scan"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            Loan Application Scanner
          </Link>
          <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-brand text-black shadow-sm">
            WhatsApp & SMS Scanner
          </span>
          <Link
            href="/scan-apk"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            APK Security Scanner
          </Link>
          <Link
            href="/scan-calls"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            Fake Call & Harassment Detector
          </Link>
        </div>
      </div>

      {/* Main Scanner Card */}
      <Card className="border border-border/70 bg-card/80 backdrop-blur-xl shadow-xl rounded-2xl">
        <CardHeader className="border-b border-border/40 pb-4">
          <CardTitle className="text-lg font-bold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <MessageSquareWarning className="h-5 w-5 text-brand" />
              Scan Suspicious Message Text
            </span>
            <div className="flex items-center gap-1.5">
              {(["WHATSAPP", "SMS", "TELEGRAM"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setMessageChannel(ch)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                    messageChannel === ch
                      ? "bg-brand/20 text-brand border border-brand/40 font-semibold"
                      : "bg-background/50 text-muted-foreground hover:text-foreground border border-border/40"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <form onSubmit={handleScan} className="space-y-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2">
                Paste Received Message (WhatsApp / SMS / Telegram)
              </label>
              <textarea
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="e.g. 'Dear customer, your pre-approved loan of Rs. 1,50,000 is ready. Pay Rs. 1,200 verification fee immediately to UPI: instantloan@upi or your Aadhaar will be blocked.'"
                rows={5}
                className="w-full rounded-xl bg-background/60 border border-border/70 px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-muted-foreground">
                🔒 Privacy Assured: Messages are analyzed for security patterns only. No personal messages are archived publicly.
              </p>
              <Button
                type="submit"
                disabled={loading}
                variant="brand"
                className="rounded-xl px-6 font-semibold shadow-md shadow-brand/20 gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>{loading ? "Analyzing Message..." : "Scan Message for Fraud"}</span>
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
                    Threat Assessment Result
                  </span>
                  <h3 className="text-xl font-bold text-foreground mt-0.5 flex items-center gap-2">
                    {result.classification === "SAFE" ? (
                      <CheckCircle2 className="h-5 w-5 text-brand" />
                    ) : (
                      <ShieldAlert className="h-5 w-5 text-red-500" />
                    )}
                    <span>{result.classification?.replace(/_/g, " ")}</span>
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground font-mono">Risk Score</span>
                    <p className={`text-2xl font-black ${result.riskScore > 50 ? "text-red-400" : "text-brand"}`}>
                      {result.riskScore}/100
                    </p>
                  </div>
                  <Badge
                    variant={result.riskScore > 50 ? "destructive" : "brand"}
                    className="font-mono text-xs px-3 py-1"
                  >
                    {result.riskBand || (result.riskScore > 50 ? "HIGH RISK" : "LOW RISK")}
                  </Badge>
                </div>
              </div>

              {/* Threat Explanation */}
              {result.threatExplanation && (
                <div className="p-4 rounded-xl bg-card border border-border/60 space-y-1.5">
                  <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-semibold">
                    Threat Analysis:
                  </p>
                  <p className="text-sm text-foreground leading-relaxed">
                    {result.threatExplanation}
                  </p>
                </div>
              )}

              {/* Detected Indicators Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Phishing URLs */}
                <div className="p-4 rounded-xl bg-background/40 border border-border/40 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-semibold">
                    Extracted Links / Domains:
                  </p>
                  {result.phishingLinks && result.phishingLinks.length > 0 ? (
                    <div className="space-y-1.5">
                      {result.phishingLinks.map((link: string, i: number) => (
                        <div key={i} className="text-xs font-mono text-red-400 bg-red-950/20 px-2.5 py-1.5 rounded-lg border border-red-500/20 break-all">
                          ⚠️ {link}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No suspicious web links detected.</p>
                  )}
                </div>

                {/* Extracted UPI IDs */}
                <div className="p-4 rounded-xl bg-background/40 border border-border/40 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-semibold">
                    Extracted Payment / UPI Handles:
                  </p>
                  {result.upiIds && result.upiIds.length > 0 ? (
                    <div className="space-y-1.5">
                      {result.upiIds.map((upi: string, i: number) => (
                        <div key={i} className="text-xs font-mono text-amber-400 bg-amber-950/20 px-2.5 py-1.5 rounded-lg border border-amber-500/20 break-all flex items-center justify-between">
                          <span>💸 {upi}</span>
                          <button
                            onClick={() => copyToClipboard(upi)}
                            className="text-muted-foreground hover:text-foreground text-[10px] ml-2"
                          >
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No direct payment handles detected.</p>
                  )}
                </div>
              </div>

              {/* Recommended Safety Actions */}
              {result.recommendedActions && result.recommendedActions.length > 0 && (
                <div className="p-4 rounded-xl bg-brand/5 border border-brand/20 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-wider text-brand font-semibold">
                    Recommended Security Actions:
                  </p>
                  <ul className="space-y-1.5 text-xs text-foreground">
                    {result.recommendedActions.map((action: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-brand font-bold">•</span>
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

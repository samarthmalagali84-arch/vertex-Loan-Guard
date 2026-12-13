"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getAuthHeaders } from "@/lib/auth-client";
import {
  MessageSquareWarning,
  MessageSquare,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";

interface MessageScannerPanelProps {
  defaultChannel?: "WHATSAPP" | "SMS";
  lockChannel?: boolean;
}

export function MessageScannerPanel({
  defaultChannel = "WHATSAPP",
  lockChannel = false,
}: MessageScannerPanelProps) {
  const [messageText, setMessageText] = useState("");
  const [channel, setChannel] = useState<"WHATSAPP" | "SMS">(defaultChannel);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = messageText.trim();
    if (cleaned.length < 5) {
      setError("Paste the suspicious message text (minimum 5 characters) to scan.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/messages/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ messageText: cleaned, channel }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Scanner returned HTTP ${res.status}`);
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Unable to analyze the message right now.");
    } finally {
      setLoading(false);
    }
  };

  const copyValue = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(val);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const urls: string[] = result?.extractedEntities?.urls || result?.phishingLinks || [];
  const upis: string[] = result?.extractedEntities?.upiIds || result?.upiIds || [];
  const phones: string[] = result?.extractedEntities?.phoneNumbers || [];
  const threats: any[] = Array.isArray(result?.detectedThreats) ? result.detectedThreats : [];
  const actions: string[] = Array.isArray(result?.recommendedActions) ? result.recommendedActions : [];

  return (
    <div className="bb-glass rounded-2xl p-3.5 sm:p-8 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-purple-500/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-purple-600/20 border border-purple-400/35 flex items-center justify-center text-purple-300 shrink-0">
            {channel === "WHATSAPP" ? (
              <MessageSquareWarning className="h-4 w-4 sm:h-5 sm:w-5" />
            ) : (
              <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-[16px] sm:text-xl font-bold text-white leading-snug">
              {channel === "WHATSAPP" ? "WhatsApp Message Scanner" : "SMS Scam Scanner"}
            </h2>
            <p className="text-[11.5px] sm:text-xs text-purple-200/70 leading-snug">
              Detect phishing links, advance-fee demands, OTP harvesting, and contact extortion threats.
            </p>
          </div>
        </div>

        {!lockChannel && (
          <div className="flex items-center gap-1.5">
            {(["WHATSAPP", "SMS"] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  channel === ch
                    ? "bb-purple-cta text-white"
                    : "bg-[#120b24] border border-purple-500/25 text-purple-200/80 hover:text-white"
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleScan} className="space-y-4">
        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
            Paste Suspicious {channel === "WHATSAPP" ? "WhatsApp" : "SMS"} Text
          </label>
          <Textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder={
              channel === "WHATSAPP"
                ? "Paste the WhatsApp message, payment demand, link, or recovery threat here..."
                : "Paste the SMS loan approval link, sender message, or payment alert here..."
            }
            rows={5}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setMessageText(
                channel === "WHATSAPP"
                  ? "Urgent: Your Rs. 75,000 loan is pre-approved! Pay Rs. 1,450 processing fee to verify.upi@okicici within 30 mins or we will message your phonebook contacts."
                  : "CONGRATULATIONS! Instant loan Rs 50,000 without documents approved. Click bit.ly/fast-loan-kyc and share your OTP to unlock funds."
              )
            }
            className="text-xs text-purple-300 hover:text-amber-300 underline transition-colors self-start sm:self-auto min-h-[36px] flex items-center"
          >
            Load Sample Message
          </button>

          <Button type="submit" disabled={loading} size="lg" className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scanning Message...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>Scan {channel === "WHATSAPP" ? "WhatsApp" : "SMS"} Message</span>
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
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-300 block">
                Scan Result {result.threatCategory ? `• ${String(result.threatCategory).replace(/_/g, " ")}` : ""}
              </span>
              <h3 className="text-[16px] sm:text-xl font-bold text-white flex items-center gap-2">
                {result.riskScore >= 50 ? (
                  <ShieldAlert className="h-5 w-5 text-rose-400" />
                ) : result.riskScore >= 25 ? (
                  <AlertTriangle className="h-5 w-5 text-amber-300" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                )}
                <span>{(result.classification || "SCANNED").replace(/_/g, " ")}</span>
              </h3>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="text-right">
                <span className="text-[11px] text-purple-200/70 block">Risk Score</span>
                <span
                  className={`text-2xl font-extrabold ${
                    result.riskScore >= 50
                      ? "text-rose-400"
                      : result.riskScore >= 25
                      ? "text-amber-300"
                      : "text-emerald-400"
                  }`}
                >
                  {result.riskScore}/100
                </span>
              </div>
              {result.severity && (
                <Badge
                  variant={result.severity === "CRITICAL" || result.severity === "HIGH" ? "destructive" : result.severity === "MEDIUM" ? "gold" : "brand"}
                >
                  {result.severity}
                </Badge>
              )}
              <Badge
                variant={result.riskScore >= 50 ? "destructive" : result.riskScore >= 25 ? "gold" : "brand"}
              >
                {(result.riskBand || "ASSESSED").replace(/_/g, " ")}
              </Badge>
            </div>
          </div>

          {result.threatExplanation && (
            <div className="p-4 rounded-xl bg-[#0a0616]/75 border border-purple-500/20 text-sm text-purple-100/90 leading-relaxed">
              {result.threatExplanation}
            </div>
          )}

          {threats.length > 0 && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
                Detected Scam &amp; Harassment Patterns
              </p>
              <ul className="space-y-1.5 text-xs text-rose-100">
                {threats.map((t, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-2">
                    <span className="flex items-start gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-300 shrink-0 mt-0.5" />
                      <span>{t.description || t.label || String(t)}</span>
                    </span>
                    {t.severity && (
                      <Badge variant={t.severity === "CRITICAL" || t.severity === "HIGH" ? "destructive" : "gold"} className="text-[10px] shrink-0">
                        {t.severity}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#0a0616]/75 border border-purple-500/20 space-y-2">
              <p className="font-bold uppercase tracking-wider text-purple-300">
                Suspicious Links Detected
              </p>
              {urls.length > 0 ? (
                <div className="space-y-1.5">
                  {urls.map((link, i) => (
                    <div
                      key={i}
                      className="p-2 rounded-lg bg-rose-950/35 border border-rose-500/30 text-rose-200 break-all"
                    >
                      {link}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-purple-200/70">No links found in this message.</p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#0a0616]/75 border border-purple-500/20 space-y-2">
              <p className="font-bold uppercase tracking-wider text-purple-300">
                Extracted Payment Handles &amp; Numbers
              </p>
              {upis.length > 0 || phones.length > 0 ? (
                <div className="space-y-1.5">
                  {upis.map((upi, i) => (
                    <div
                      key={`u-${i}`}
                      className="p-2 rounded-lg bg-amber-950/30 border border-amber-500/30 text-amber-200 flex items-center justify-between gap-2 break-all"
                    >
                      <span>UPI: {upi}</span>
                      <button
                        type="button"
                        onClick={() => copyValue(upi)}
                        className="text-[11px] text-amber-300 hover:text-white inline-flex items-center gap-1 shrink-0"
                      >
                        {copiedKey === upi ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedKey === upi ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  ))}
                  {phones.map((ph, i) => (
                    <div
                      key={`p-${i}`}
                      className="p-2 rounded-lg bg-purple-950/40 border border-purple-500/25 text-purple-100"
                    >
                      Phone: {ph}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-purple-200/70">No UPI handles or phone numbers extracted.</p>
              )}
            </div>
          </div>

          {actions.length > 0 && (
            <div className="p-4 rounded-xl bg-purple-950/30 border border-purple-500/25 space-y-2.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-purple-200">
                Safety Recommendations
              </p>
              <ul className="space-y-1.5 text-purple-100/85">
                {actions.map((act, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-purple-300 shrink-0 mt-0.5" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/30 border border-purple-400/40 text-white hover:bg-purple-600/50 transition-colors"
                >
                  <span>Report on cybercrime.gov.in (Helpline 1930)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <Link
                  href={`/report?category=${channel === "WHATSAPP" ? "WHATSAPP_HARASSMENT" : "SMS_FRAUD"}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d081c] border border-purple-500/30 text-purple-200 hover:text-white"
                >
                  Prepare Evidence Dossier
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

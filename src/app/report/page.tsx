"use client";

import React, { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { getAuthHeaders } from "@/lib/auth-client";
import {
  FileWarning,
  ShieldAlert,
  Download,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  AlertTriangle,
} from "lucide-react";

const FRAUD_CATEGORIES = [
  { id: "FAKE_APP", label: "Fake Digital Loan App", portal: "RBI Sachet Portal", url: "https://sachet.rbi.org.in" },
  { id: "SUSPICIOUS_WEBSITE", label: "Suspicious Loan Website", portal: "Cybercrime Portal", url: "https://cybercrime.gov.in" },
  { id: "FAKE_CALL", label: "Fake Loan Call / Extortion", portal: "Cybercrime Portal (1930)", url: "https://cybercrime.gov.in" },
  { id: "WHATSAPP_HARASSMENT", label: "WhatsApp Threat / Contact Shaming", portal: "Cybercrime Portal (1930)", url: "https://cybercrime.gov.in" },
  { id: "SMS_FRAUD", label: "SMS Phishing / Loan Trap", portal: "Cybercrime Portal", url: "https://cybercrime.gov.in" },
  { id: "RECOVERY_HARASSMENT", label: "Regulated Agent Harassment", portal: "RBI Ombudsman (CMS)", url: "https://cms.rbi.org.in" },
  { id: "BLACKMAIL", label: "Morphed Photo / Blackmail", portal: "Cybercrime Portal (1930)", url: "https://cybercrime.gov.in" },
  { id: "FINANCIAL_FRAUD", label: "Advance Fee Money Lost", portal: "Helpline 1930", url: "https://cybercrime.gov.in" },
];

export default function ReportFraudPage() {
  const [formData, setFormData] = useState({
    category: "FAKE_APP",
    targetName: "",
    targetPhone: "",
    targetUrl: "",
    transactionRef: "",
    amountLost: "0",
    narrative: "",
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const target = params.get("target");
    const cat = params.get("category");
    if (target || cat) {
      setFormData((prev) => ({
        ...prev,
        targetName: target || prev.targetName,
        category: cat && FRAUD_CATEGORIES.some((c) => c.id === cat) ? cat : prev.category,
      }));
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.targetName.trim() || formData.narrative.trim().length < 15) {
      setError("Enter the app or caller name and describe what happened (at least 15 characters).");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/reports/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(formData),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `HTTP ${res.status}`);
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Unable to prepare evidence dossier.");
    } finally {
      setLoading(false);
    }
  };

  const copyDossier = () => {
    if (!result?.dossierSummary) return;
    navigator.clipboard?.writeText(result.dossierSummary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadDossier = () => {
    if (!result?.dossierSummary) return;
    const blob = new Blob([result.dossierSummary], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.reportId || "borrowbeacon"}-dossier.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-5 sm:space-y-10">
      <div className="text-center space-y-2 sm:space-y-3">
        <Badge variant="brand">
          <FileWarning className="h-3.5 w-3.5 mr-1.5 text-sky-600 shrink-0" />
          FRAUD &amp; HARASSMENT EVIDENCE DOSSIER
        </Badge>
        <h1 className="text-[24px] sm:text-5xl font-extrabold text-slate-900 leading-tight">
          Prepare a <span className="bb-blue-text">Report Dossier</span>
        </h1>
        <p className="text-[13px] sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Organize app names, caller numbers, UPI references, and incident timelines before filing on official Cybercrime (1930) or RBI portals.
        </p>
      </div>

      <Card className="p-3.5 sm:p-8 space-y-4 sm:space-y-6">
        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Incident Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="flex h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
              >
                {FRAUD_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-white text-slate-900">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Suspicious App / Lender / Caller Name *</label>
              <Input
                required
                value={formData.targetName}
                onChange={(e) => setFormData({ ...formData, targetName: e.target.value })}
                placeholder="e.g. FastCash7Days or agent name"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Caller / WhatsApp Number</label>
              <Input
                value={formData.targetPhone}
                onChange={(e) => setFormData({ ...formData, targetPhone: e.target.value })}
                placeholder="+91 ..."
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">App Link / Website</label>
              <Input
                value={formData.targetUrl}
                onChange={(e) => setFormData({ ...formData, targetUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">UTR / UPI Reference</label>
              <Input
                value={formData.transactionRef}
                onChange={(e) => setFormData({ ...formData, transactionRef: e.target.value })}
                placeholder="TXN ID or UPI"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Amount (₹)</label>
              <Input
                type="number"
                min={0}
                value={formData.amountLost}
                onChange={(e) => setFormData({ ...formData, amountLost: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700">What Happened? *</label>
            <Textarea
              required
              rows={4}
              value={formData.narrative}
              onChange={(e) => setFormData({ ...formData, narrative: e.target.value })}
              placeholder="Include dates, threats made, advance fees paid, or contact-list harassment details..."
            />
          </div>

          {error && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pt-1">
            <p className="text-[11.5px] sm:text-xs text-slate-600">
              BorrowBeacon prepares this summary for you—always file directly on official government/regulator portals.
            </p>
            <Button type="submit" disabled={loading} size="lg" className="w-full sm:w-auto rounded-xl gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4" />}
              <span>{loading ? "Preparing Dossier..." : "Generate Evidence Dossier"}</span>
            </Button>
          </div>
        </form>

        {result && (
          <div className="pt-4 sm:pt-6 border-t border-slate-200 space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div>
                <Badge variant="brand">{result.categoryLabel}</Badge>
                <p className="text-xs text-slate-600 mt-1">
                  Reference ID: <strong className="text-slate-900">{result.reportId}</strong>
                </p>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <Button type="button" variant="outline" size="sm" onClick={copyDossier} className="flex-1 sm:flex-none gap-1.5">
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied" : "Copy Dossier"}</span>
                </Button>
                <Button type="button" size="sm" onClick={downloadDossier} className="flex-1 sm:flex-none gap-1.5">
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .txt</span>
                </Button>
              </div>
            </div>

            <pre className="p-3 sm:p-4 rounded-xl bg-slate-900 border border-slate-800 text-[11.5px] sm:text-xs text-sky-100 whitespace-pre-wrap [overflow-wrap:anywhere] overflow-x-auto">
              {result.dossierSummary}
            </pre>

            {Array.isArray(result.officialPortals) && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {result.officialPortals.map((p: any) => (
                  <a
                    key={p.name}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-sky-300 space-y-1 transition-colors"
                  >
                    <div className="font-bold text-slate-900 flex items-center justify-between gap-1">
                      <span>{p.name}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                    </div>
                    <p className="text-slate-600">{p.note}</p>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

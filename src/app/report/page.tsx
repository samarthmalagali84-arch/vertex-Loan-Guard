"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  FileWarning,
  ShieldAlert,
  PhoneCall,
  MessageSquare,
  Globe,
  Upload,
  Download,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  AlertTriangle,
  Scale
} from "lucide-react";

const FRAUD_CATEGORIES = [
  { id: "FAKE_APP", label: "A. Fake Digital Loan Application", portal: "RBI Sachet Portal", url: "https://sachet.rbi.org.in" },
  { id: "SUSPICIOUS_WEBSITE", label: "B. Suspicious Loan Website / Phishing", portal: "National Cyber Crime Portal", url: "https://cybercrime.gov.in" },
  { id: "FAKE_CALL", label: "C. Fake Loan Call & Extortion Threat", portal: "National Cyber Crime Portal (1930)", url: "https://cybercrime.gov.in" },
  { id: "WHATSAPP_HARASSMENT", label: "D. WhatsApp Harassment & Contact Shaming", portal: "National Cyber Crime Portal (1930)", url: "https://cybercrime.gov.in" },
  { id: "SMS_FRAUD", label: "E. SMS Fraud & Fake Approval Links", portal: "National Cyber Crime Portal", url: "https://cybercrime.gov.in" },
  { id: "RECOVERY_HARASSMENT", label: "F. Recovery Agent Harassment (Breach of RBI FPC)", portal: "RBI CMS Ombudsman", url: "https://cms.rbi.org.in" },
  { id: "BLACKMAIL", label: "G. Blackmail / Morphed Photo Threat", portal: "National Cyber Crime Portal (1930)", url: "https://cybercrime.gov.in" },
  { id: "FINANCIAL_FRAUD", label: "H. Financial Cyber Fraud (Funds Lost)", portal: "Helpline 1930 (Golden Hour)", url: "https://cybercrime.gov.in" },
  { id: "UNAUTHORIZED_ACCESS", label: "I. Unauthorized Access to Contacts / Storage", portal: "RBI Sachet & Cyber Police", url: "https://sachet.rbi.org.in" }
];

export default function ReportFraudPage() {
  const [formData, setFormData] = useState({
    category: "WHATSAPP_HARASSMENT",
    targetName: "",
    targetPhone: "",
    targetUrl: "",
    transactionRef: "",
    amountLost: "0",
    narrative: "",
    evidenceFiles: [] as string[]
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.targetName || !formData.narrative || formData.narrative.length < 15) {
      setError("Please provide the target entity name and a narrative of at least 15 characters.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/reports/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });

      if (!res.ok) {
        throw new Error(`Report service returned HTTP ${res.status}`);
      }

      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to compile fraud report dossier.");
    } finally {
      setLoading(false);
    }
  };

  const copyDossier = () => {
    if (!result?.dossierSummary) return;
    navigator.clipboard.writeText(result.dossierSummary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadDossier = () => {
    if (!result?.dossierSummary) return;
    const blob = new Blob([result.dossierSummary], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.reportId}-evidence-dossier.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <FileWarning className="h-3.5 w-3.5 mr-1" />
          INCIDENT EVIDENCE DOSSIER COMPILER
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Report Fraud & <span className="text-brand">Illegal Harassment</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Compile an authoritative, structured evidence dossier with timestamps, phone numbers, and violation tags ready for submission to the National Cybercrime Portal (1930) and the RBI Sachet Portal.
        </p>

        {/* Global Disclaimer */}
        <div className="mt-4 max-w-3xl mx-auto p-4 rounded-2xl border border-brand/30 bg-brand/5 text-xs text-brand/90 leading-relaxed text-left flex items-start gap-3">
          <Scale className="h-5 w-5 text-brand shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">Important Legal Distinction:</span>
            VERTEX prepares this structured legal evidence dossier for your use. VERTEX does not officially register police complaints or file court proceedings on your behalf. You must submit the generated dossier to the official government portals linked below.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Intake Form */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border/60 bg-card/60 backdrop-blur-md">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-brand" />
                <span>Incident Details Intake</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Document what occurred so law enforcement authorities have clear actionable evidence.
              </p>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Incident Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  >
                    {FRAUD_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">App Name / Caller / Offender Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.targetName}
                    onChange={(e) => setFormData({ ...formData, targetName: e.target.value })}
                    placeholder="e.g. 'CashFast App' or 'Caller claiming to be RBI officer'"
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Offender Phone / UPI</label>
                    <input
                      type="text"
                      value={formData.targetPhone}
                      onChange={(e) => setFormData({ ...formData, targetPhone: e.target.value })}
                      placeholder="+91 9876543210 or user@upi"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Financial Loss (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={formData.amountLost}
                      onChange={(e) => setFormData({ ...formData, amountLost: e.target.value })}
                      placeholder="0"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Website / Play Store Link (if applicable)</label>
                  <input
                    type="url"
                    value={formData.targetUrl}
                    onChange={(e) => setFormData({ ...formData, targetUrl: e.target.value })}
                    placeholder="https://... or Play Store URL"
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Transaction ID / UTR (if money transferred)</label>
                  <input
                    type="text"
                    value={formData.transactionRef}
                    onChange={(e) => setFormData({ ...formData, transactionRef: e.target.value })}
                    placeholder="e.g. UPI Ref: 312345678901"
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Detailed Incident Narrative *</label>
                  <textarea
                    rows={6}
                    required
                    value={formData.narrative}
                    onChange={(e) => setFormData({ ...formData, narrative: e.target.value })}
                    placeholder="Describe exactly what happened: dates, times, threats made to contact your family, demands for upfront processing fees, abusive calls received..."
                    className="w-full bg-muted/30 border border-border/60 rounded-xl p-3 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  variant="brand"
                  disabled={loading}
                  className="w-full rounded-xl py-2.5 font-semibold gap-2 shadow-[0_0_15px_rgba(74,222,128,0.25)]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Formatting Evidence Dossier...</span>
                    </>
                  ) : (
                    <>
                      <FileWarning className="h-4 w-4" />
                      <span>Generate Evidence Dossier</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Output Dossier */}
        <div className="lg:col-span-7">
          {result ? (
            <div className="space-y-6">
              {/* Dossier Header */}
              <div className="p-5 rounded-2xl border border-brand/40 bg-card/60 backdrop-blur-xl flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-muted-foreground">EVIDENCE DOSSIER PREPARED</span>
                    <Badge variant="outline" className="text-[10px] border-brand/40 text-brand">
                      {result.reportId}
                    </Badge>
                  </div>
                  <h3 className="text-lg font-bold text-foreground">{result.categoryLabel}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyDossier}
                    className="rounded-full text-xs gap-1 border-border/60 hover:border-brand/40"
                  >
                    {copied ? <Check className="h-3 w-3 text-brand" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? "Copied" : "Copy Text"}</span>
                  </Button>
                  <Button
                    variant="brand"
                    size="sm"
                    onClick={downloadDossier}
                    className="rounded-full text-xs gap-1"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download TXT</span>
                  </Button>
                </div>
              </div>

              {/* Dossier Terminal Block */}
              <div className="p-4 rounded-2xl bg-black/80 border border-border/60 font-mono text-xs text-foreground/90 whitespace-pre-wrap overflow-x-auto max-h-[360px] leading-relaxed">
                {result.dossierSummary}
              </div>

              {/* Official Portals Action Cards */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-foreground">Next Step: Submit To Official Portals</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {result.officialPortals.map((op: any, i: number) => (
                    <a
                      key={i}
                      href={op.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 rounded-xl border border-border/60 hover:border-brand/40 bg-background/50 hover:bg-brand/5 transition-all group flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs text-foreground group-hover:text-brand">{op.name}</span>
                          <ExternalLink className="h-3 w-3 text-muted-foreground group-hover:text-brand" />
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-snug">{op.note}</p>
                      </div>
                      <span className="text-[11px] text-brand font-medium mt-3">Open Official Portal →</span>
                    </a>
                  ))}
                </div>
              </div>

              <div className="text-[11px] text-muted-foreground/75 italic">
                {result.disclaimer}
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[400px] rounded-2xl border border-dashed border-border/60 flex flex-col items-center justify-center p-8 text-center bg-card/20">
              <FileWarning className="h-12 w-12 text-muted-foreground/40 mb-3" />
              <h3 className="font-bold text-base text-foreground mb-1">Awaiting Incident Input</h3>
              <p className="text-xs text-muted-foreground max-w-sm">
                Complete the incident form on the left to compile a structured legal evidence summary with verified police and RBI complaint portal links.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

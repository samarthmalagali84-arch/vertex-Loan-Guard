"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  FileText,
  Upload,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Info,
  Download,
  Trash2,
  Loader2,
  BookOpen,
  History,
  FileSearch,
  Lock,
} from "lucide-react";

interface AgreementClause {
  key: string;
  label: string;
  presenceStatus: string;
  valueDisplay: string;
  pageNumber?: number | null;
  clauseReference?: string | null;
  supportingText?: string | null;
}

interface AgreementFinding {
  id: string;
  category: string;
  title: string;
  severity: string;
  statusType: string;
  explanation: string;
  supportingText?: string | null;
  pageNumber?: number | null;
  clauseReference?: string | null;
  regulatoryReference?: string | null;
  confidence?: string;
  recommendedAction?: string;
}

interface AgreementAnalysis {
  id: string;
  documentId?: string | null;
  persisted: boolean;
  title: string;
  extractionMeta?: {
    pageCount: number;
    ocrUsed: boolean;
    extractionMethod: string;
    sha256?: string | null;
  };
  overallRiskScore: number;
  riskBand: string;
  plainEnglishSummary?: string;
  financialSummary: {
    lenderName?: string | null;
    lenderRegistryCheck?: { checked: boolean; matched: boolean; source?: string };
    borrowerName?: string | null;
    loanPurpose?: string | null;
    principalDisplay?: string;
    interestRateDisplay?: string;
    aprDisplay?: string;
    processingFeeDisplay?: string;
    penalChargesDisplay?: string;
    foreclosureDisplay?: string;
    repaymentScheduleDisplay?: string;
    coolingOffDisplay?: string;
    grievanceDisplay?: string;
  };
  clauses: AgreementClause[];
  findings: AgreementFinding[];
  regulatoryComparison: Array<{ requirement: string; status: string; evidence: string }>;
  uncertaintyNotes: string[];
  aiMeta?: { used: boolean; provider?: string | null; model?: string | null; statusNote?: string | null };
  disclaimer?: string;
  createdAt: string;
}

interface SavedAgreementItem {
  id: string;
  title: string;
  lender_name?: string | null;
  overall_risk_score: number;
  risk_band: string;
  created_at: string;
  document_id?: string | null;
}

export default function AgreementAnalyzerPage() {
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const [title, setTitle] = useState("");
  const [preferredModel, setPreferredModel] = useState<"auto" | "llama-3" | "gpt-4o-mini" | "gemini">("auto");
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AgreementAnalysis | null>(null);
  const [history, setHistory] = useState<SavedAgreementItem[]>([]);
  const [isAuthed, setIsAuthed] = useState(false);

  const loadHistory = useCallback(async () => {
    const token = getAuthToken();
    setIsAuthed(Boolean(token));
    if (!token) {
      setHistory([]);
      return;
    }
    try {
      const res = await fetch("/api/agreements?limit=15", { headers: { ...getAuthHeaders() } });
      if (res.ok) {
        const json = await res.json();
        setHistory(Array.isArray(json.data) ? json.data : []);
      }
    } catch {
      // keep silent
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      let res: Response;
      if (mode === "upload") {
        if (!selectedFile) {
          setErrorMsg("Please select a loan agreement PDF, scanned image (PNG/JPG), DOCX, or TXT file.");
          setLoading(false);
          return;
        }
        const fd = new FormData();
        fd.append("document", selectedFile);
        if (title.trim()) fd.append("title", title.trim());
        fd.append("preferredModel", preferredModel);
        res = await fetch("/api/agreements/analyze", {
          method: "POST",
          headers: { ...getAuthHeaders() },
          body: fd,
        });
      } else {
        if (rawText.trim().length < 30) {
          setErrorMsg("Please paste at least 30 characters of loan agreement or Key Fact Statement (KFS) text.");
          setLoading(false);
          return;
        }
        res = await fetch("/api/agreements/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({ title: title.trim() || undefined, rawText, preferredModel }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Agreement analysis failed.");
        return;
      }
      setResult(data);
      if (data.persisted) loadHistory();
    } catch {
      setErrorMsg("Network error while analyzing agreement. Ensure BorrowBeacon services are running.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSaved = async (id: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/agreements/${id}`, { headers: { ...getAuthHeaders() } });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || "Unable to load saved analysis.");
        return;
      }
      setResult(data);
    } catch {
      setErrorMsg("Failed to fetch saved agreement analysis.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadProtected = async (url: string, filename: string) => {
    try {
      const res = await fetch(url, { headers: { ...getAuthHeaders() } });
      if (!res.ok) {
        setErrorMsg("Sign in with the owning account to download protected PDF reports or files.");
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(objUrl);
    } catch {
      setErrorMsg("Download failed.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/agreements/${id}`, {
        method: "DELETE",
        headers: { ...getAuthHeaders() },
      });
      if (res.ok) {
        if (result?.id === id) setResult(null);
        loadHistory();
      }
    } catch {
      setErrorMsg("Unable to delete entry.");
    }
  };

  const sevVariant = (sev: string) => {
    if (sev === "CRITICAL" || sev === "HIGH") return "destructive";
    if (sev === "MEDIUM") return "gold";
    return "brand";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-6 sm:space-y-10">
      {/* Header */}
      <div className="text-center space-y-2.5 sm:space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-[11px] sm:text-xs">
          <FileSearch className="h-3.5 w-3.5 mr-1.5 text-amber-300 shrink-0" />
          INTELLIGENCE CENTER • RBI DIRECTIONS 2025
        </Badge>
        <h1 className="text-[26px] sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          AI Loan Agreement <span className="bb-purple-text">Analyzer</span>
        </h1>
        <p className="text-[13px] sm:text-base text-purple-100/75 max-w-2xl mx-auto leading-relaxed">
          Inspect loan agreements and Key Fact Statements (KFS) for APR omissions, hidden charges, cooling-off terms, and data-consent clauses with page citations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Analyzer Workspace */}
        <div className="lg:col-span-8 space-y-5">
          <form onSubmit={handleAnalyze} className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[#0e081d] border border-purple-500/30 p-1">
                <button
                  type="button"
                  onClick={() => setMode("upload")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    mode === "upload" ? "bb-purple-cta text-white" : "text-purple-200/75 hover:text-white"
                  }`}
                >
                  Upload PDF / Scan / DOCX
                </button>
                <button
                  type="button"
                  onClick={() => setMode("paste")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    mode === "paste" ? "bb-purple-cta text-white" : "text-purple-200/75 hover:text-white"
                  }`}
                >
                  Paste Agreement Text
                </button>
              </div>
              <span className="text-[11px] text-purple-200/65 flex items-center gap-1">
                <Lock className="h-3.5 w-3.5 text-amber-300" /> Private isolated vault storage
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-purple-200/75">
                  Agreement / Lender Label (Optional)
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. XYZ Finance KFS & Sanction Letter"
                  className="bg-[#0b0618]/90 border-purple-500/35 text-white h-11"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-purple-200/75">
                  Generative NLP Clause Engine
                </label>
                <select
                  aria-label="Generative NLP Clause Engine"
                  value={preferredModel}
                  onChange={(e) => setPreferredModel(e.target.value as any)}
                  className="w-full h-11 rounded-xl bg-[#0b0618]/90 border border-purple-500/35 px-3 text-xs text-white focus:outline-none focus:border-purple-400"
                >
                  <option value="auto">Auto (Groq GPT-OSS-120B / Gemini)</option>
                  <option value="llama-3">Groq Generative NLP (GPT-OSS-120B / Llama-3)</option>
                  <option value="gpt-4o-mini">GPT-4o-mini (OpenAI Compatible)</option>
                  <option value="gemini">Google Gemini Flash</option>
                </select>
              </div>
            </div>

            {mode === "upload" ? (
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-purple-200/75">
                  Upload Agreement Document (PDF, Scanned Image PNG/JPG, DOCX, TXT — max 12 MB)
                </label>
                <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-purple-500/40 bg-[#0b0618]/75 p-6 text-center cursor-pointer hover:border-purple-400/70 transition">
                  <Upload className="h-7 w-7 text-purple-300 mb-2" />
                  <span className="text-sm font-medium text-white">
                    {selectedFile ? selectedFile.name : "Choose loan agreement PDF or scanned page"}
                  </span>
                  <span className="text-xs text-purple-200/65 mt-1">
                    {selectedFile
                      ? `${(selectedFile.size / 1024).toFixed(1)} KB • Ready for digital + OCR extraction`
                      : "Digital PDFs and scanned PDFs/images supported with automatic offline OCR"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-purple-200/75">
                  Paste Loan Agreement / KFS Clauses *
                </label>
                <Textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={7}
                  placeholder="Paste principal, interest rate, APR, processing fees, penalty, cooling-off, consent, or recovery terms..."
                  className="bg-[#0b0618]/90 border-purple-500/35 text-white text-sm"
                />
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2.5 text-xs sm:text-sm text-rose-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <Button type="submit" disabled={loading} size="lg" className="w-full h-11 sm:h-12 rounded-xl gap-2">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Extracting Pages, OCR &amp; Checking RBI 2025 Rules...</span>
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  <span>Analyze Loan Agreement</span>
                </>
              )}
            </Button>
          </form>

          {/* Empty State */}
          {!result && !loading && (
            <div className="bb-glass rounded-2xl p-6 border border-purple-500/20 text-center space-y-2">
              <BookOpen className="h-7 w-7 text-purple-300 mx-auto" />
              <h2 className="text-base font-bold text-white">No Agreement Analyzed Yet</h2>
              <p className="text-xs sm:text-sm text-purple-200/70 max-w-lg mx-auto">
                Upload a sanction letter, KFS, or loan agreement above to extract financial terms, verify missing RBI disclosures, and review page-cited risks.
              </p>
            </div>
          )}

          {/* Report View */}
          {result && (
            <div className="space-y-5">
              {/* Risk Summary Header */}
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/35 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={result.riskBand === "HIGH_RISK" ? "destructive" : result.riskBand === "MEDIUM_RISK" ? "gold" : "brand"}>
                        {result.riskBand.replace("_", " ")}
                      </Badge>
                      {result.extractionMeta?.ocrUsed && (
                        <Badge variant="gold">OCR Applied ({result.extractionMeta.pageCount} page{result.extractionMeta.pageCount > 1 ? "s" : ""})</Badge>
                      )}
                      {result.extractionMeta && !result.extractionMeta.ocrUsed && (
                        <Badge variant="secondary">{result.extractionMeta.extractionMethod}</Badge>
                      )}
                    </div>
                    <h2 className="text-lg sm:text-2xl font-bold text-white break-words">{result.title}</h2>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[11px] uppercase tracking-wider text-purple-200/65">Agreement Risk Score</div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-white">
                      {result.overallRiskScore}<span className="text-sm font-normal text-purple-200/60">/100</span>
                    </div>
                  </div>
                </div>

                {result.plainEnglishSummary && (
                  <p className="text-xs sm:text-sm text-purple-100/85 leading-relaxed bg-[#0c071b]/80 rounded-xl p-3.5 border border-purple-500/20">
                    {result.plainEnglishSummary}
                  </p>
                )}

                {result.persisted && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="cyber"
                      size="sm"
                      onClick={() => handleDownloadProtected(`/api/agreements/${result.id}/report.pdf`, `BorrowBeacon-${result.id}.pdf`)}
                      className="gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" /> Download PDF Report
                    </Button>
                    {result.documentId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadProtected(`/api/agreements/${result.id}/document`, result.title)}
                        className="gap-1.5"
                      >
                        <Download className="h-3.5 w-3.5" /> Original Private File
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await fetch("/api/evidence/item", {
                          method: "POST",
                          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                          body: JSON.stringify({
                            title: `Agreement Review: ${result.title}`,
                            category: "AGREEMENT_OR_POLICY",
                            evidenceType: "LOAN_AGREEMENT",
                            sourceModule: "AGREEMENT_ANALYZER",
                            linkedScanId: result.id,
                            textContent: result.plainEnglishSummary || `Risk Score ${result.overallRiskScore}/100`
                          })
                        });
                        alert("Saved to your Evidence Vault!");
                      }}
                      className="gap-1.5 border-amber-400/40 text-amber-200"
                    >
                      <Lock className="h-3.5 w-3.5" /> Save to Evidence Vault
                    </Button>
                    <Link href="/threat-history">
                      <Button type="button" variant="outline" size="sm" className="gap-1.5">
                        <History className="h-3.5 w-3.5" /> Threat History
                      </Button>
                    </Link>
                  </div>
                )}

                {!result.persisted && (
                  <p className="text-[11px] text-amber-200/85 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2">
                    Stateless session mode: no file or record was saved on server.{" "}
                    <Link href="/login" className="underline font-semibold text-amber-200">
                      Sign in
                    </Link>{" "}
                    to persist analyses in your private vault and export PDF reports.
                  </p>
                )}
              </div>

              {/* Extracted Financial & KFS Grid */}
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                  Extracted Terms &amp; KFS Disclosures
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {[
                    ["Lender / RE", result.financialSummary.lenderName || "Not disclosed"],
                    ["Borrower", result.financialSummary.borrowerName || "Not disclosed"],
                    ["Principal Amount", result.financialSummary.principalDisplay || "Not disclosed"],
                    ["Nominal Interest", result.financialSummary.interestRateDisplay || "Not disclosed"],
                    ["Annual Percentage Rate (APR)", result.financialSummary.aprDisplay || "Missing"],
                    ["Processing Fees", result.financialSummary.processingFeeDisplay || "Not disclosed"],
                    ["Penal / Late Charges", result.financialSummary.penalChargesDisplay || "Not disclosed"],
                    ["Foreclosure / Prepayment", result.financialSummary.foreclosureDisplay || "Not disclosed"],
                    ["Cooling-Off Period", result.financialSummary.coolingOffDisplay || "Missing"],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-[#0c071b]/80 border border-purple-500/20 p-3">
                      <div className="text-[10.5px] uppercase tracking-wider text-purple-200/60">{k}</div>
                      <div className="text-xs sm:text-sm font-semibold text-white mt-0.5 break-words">{v}</div>
                    </div>
                  ))}
                </div>
                {result.financialSummary.lenderRegistryCheck?.checked && (
                  <div className="text-xs text-purple-100/80 flex items-center gap-1.5 pt-1">
                    {result.financialSummary.lenderRegistryCheck.matched ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Info className="h-4 w-4 text-amber-300 shrink-0" />
                    )}
                    <span>
                      {result.financialSummary.lenderRegistryCheck.matched
                        ? `Extracted lender matched local ${result.financialSummary.lenderRegistryCheck.source}. Always confirm KFS & official portal details independently.`
                        : "Extracted lender name did not match local cached RBI DLA entries cleanly—verify registration on RBI Sachet / official lender site."}
                    </span>
                  </div>
                )}
              </div>

              {/* Findings with Evidence Citations */}
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                  Evidence-Cited Findings ({result.findings.length})
                </h3>
                {result.findings.length === 0 ? (
                  <p className="text-xs sm:text-sm text-purple-200/75">
                    No high-risk disclosure gaps detected in extracted text. Review extracted clauses below.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {result.findings.map((f) => (
                      <div key={f.id} className="rounded-xl bg-[#0c071b]/85 border border-purple-500/25 p-3.5 sm:p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={sevVariant(f.severity)}>{f.severity}</Badge>
                            <Badge variant="outline">{f.statusType.replace(/_/g, " ")}</Badge>
                            {f.confidence && <Badge variant="secondary">Confidence: {f.confidence}</Badge>}
                          </div>
                          {(f.pageNumber || f.clauseReference) && (
                            <span className="text-[11px] font-semibold text-amber-300">
                              {f.pageNumber ? `Page ${f.pageNumber}` : ""}
                              {f.pageNumber && f.clauseReference ? " • " : ""}
                              {f.clauseReference || ""}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm sm:text-base font-bold text-white">{f.title}</h4>
                        <p className="text-xs sm:text-sm text-purple-100/80 leading-relaxed">{f.explanation}</p>
                        {f.supportingText && (
                          <blockquote className="text-[11.5px] sm:text-xs text-purple-200/90 bg-purple-950/50 border-l-2 border-purple-400 px-3 py-2 rounded-r-lg italic break-words">
                            &ldquo;{f.supportingText}&rdquo;
                          </blockquote>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-200/70 pt-1">
                          <span>{f.regulatoryReference || "RBI Digital Lending Standards"}</span>
                          {f.recommendedAction && <span className="text-emerald-300/90 font-medium">Next: {f.recommendedAction}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Clause Checklist */}
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                  Clause Presence Matrix
                </h3>
                <div className="space-y-2">
                  {result.clauses.map((c) => (
                    <div key={c.key} className="rounded-xl bg-[#0b0618]/75 border border-purple-500/20 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-white">{c.label}</div>
                        <div className="text-[11.5px] text-purple-200/75 break-words">{c.valueDisplay}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {c.pageNumber && <span className="text-[11px] text-amber-300">Page {c.pageNumber}</span>}
                        <Badge variant={c.presenceStatus === "EXPLICITLY_ABSENT" ? "destructive" : c.presenceStatus === "AMBIGUOUS" ? "gold" : "brand"}>
                          {c.presenceStatus.replace(/_/g, " ")}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Disclaimer & Uncertainty */}
              <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 space-y-1.5 text-xs text-amber-100/90">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-amber-300 shrink-0" />
                  <span>Important Verification &amp; Non-Legal-Advice Notice</span>
                </div>
                {result.uncertaintyNotes.map((n, i) => (
                  <p key={i} className="leading-relaxed">• {n}</p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Saved Vault History */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bb-glass rounded-2xl p-4 sm:p-5 border border-purple-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <History className="h-4 w-4 text-purple-300" /> Saved Agreements
              </h2>
              {isAuthed && <Badge variant="brand">Private Account</Badge>}
            </div>

            {!isAuthed ? (
              <div className="text-xs text-purple-200/75 space-y-2.5">
                <p>Sign in to store encrypted-path documents privately, view past agreement audits, and download PDF reports.</p>
                <Link href="/login" className="inline-flex items-center justify-center w-full h-9 rounded-xl bb-purple-cta text-white text-xs font-semibold">
                  Sign In to Private Vault
                </Link>
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-purple-200/65">No saved agreements yet. Analyze a PDF or KFS to save it privately here.</p>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <div key={item.id} className="rounded-xl bg-[#0c071b]/80 border border-purple-500/20 p-3 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenSaved(item.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-purple-200/65">
                        Score {item.overall_risk_score}/100 • {item.risk_band}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete saved analysis"
                      onClick={() => handleDelete(item.id)}
                      className="text-purple-200/55 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

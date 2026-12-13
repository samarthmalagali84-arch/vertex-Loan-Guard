"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  ShieldCheck,
  Globe,
  Upload,
  FileText,
  AlertTriangle,
  Info,
  Download,
  Trash2,
  Loader2,
  History,
  Lock,
} from "lucide-react";

interface PrivacyFinding {
  id: string;
  title: string;
  severity: string;
  supportingText?: string | null;
  pageNumber?: number | null;
  sectionReference?: string | null;
  relevantPermission?: string | null;
  explanation: string;
  confidence?: string;
  recommendedAction?: string;
}

interface PrivacyAnalysis {
  id: string;
  documentId?: string | null;
  persisted: boolean;
  sourceType: string;
  sourceUrl?: string | null;
  appName?: string | null;
  packageName?: string | null;
  title: string;
  overallRiskScore: number;
  riskBand: string;
  plainEnglishSummary?: string;
  disclosures: {
    personalDataStatus?: string;
    devicePermissionsStatus?: string;
    thirdPartySharingStatus?: string;
    retentionDeletionStatus?: string;
    consentWithdrawalStatus?: string;
  };
  permissionsComparison: Array<{
    permission: string;
    source: string;
    policyClaimStatus: string;
    discrepancyDetected: boolean;
    note: string;
  }>;
  findings: PrivacyFinding[];
  uncertaintyNotes: string[];
  aiMeta?: { used: boolean; provider?: string | null; model?: string | null; statusNote?: string | null };
  createdAt: string;
}

interface SavedPrivacyItem {
  id: string;
  title: string;
  source_type: string;
  overall_risk_score: number;
  risk_band: string;
  created_at: string;
}

export default function PrivacyDetectivePage() {
  const [inputMode, setInputMode] = useState<"url" | "paste" | "upload">("url");
  const [policyUrl, setPolicyUrl] = useState("");
  const [policyText, setPolicyText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [appName, setAppName] = useState("");
  const [packageName, setPackageName] = useState("");
  const [declaredPermissions, setDeclaredPermissions] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PrivacyAnalysis | null>(null);
  const [history, setHistory] = useState<SavedPrivacyItem[]>([]);
  const [isAuthed, setIsAuthed] = useState(false);

  const loadHistory = useCallback(async () => {
    const token = getAuthToken();
    setIsAuthed(Boolean(token));
    if (!token) {
      setHistory([]);
      return;
    }
    try {
      const res = await fetch("/api/privacy?limit=15", { headers: { ...getAuthHeaders() } });
      if (res.ok) {
        const json = await res.json();
        setHistory(Array.isArray(json.data) ? json.data : []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const permsArr = declaredPermissions
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      let res: Response;
      if (inputMode === "upload") {
        if (!selectedFile) {
          setErrorMsg("Please choose a privacy policy PDF, DOCX, TXT, or scanned image file.");
          setLoading(false);
          return;
        }
        const fd = new FormData();
        fd.append("document", selectedFile);
        if (appName.trim()) fd.append("appName", appName.trim());
        if (packageName.trim()) fd.append("packageName", packageName.trim());
        if (permsArr.length > 0) fd.append("declaredPermissions", JSON.stringify(permsArr));
        res = await fetch("/api/privacy/analyze", {
          method: "POST",
          headers: { ...getAuthHeaders() },
          body: fd,
        });
      } else {
        if (inputMode === "url" && !policyUrl.trim()) {
          setErrorMsg("Please enter a public https:// privacy policy URL.");
          setLoading(false);
          return;
        }
        if (inputMode === "paste" && policyText.trim().length < 30) {
          setErrorMsg("Please paste at least 30 characters of privacy policy text.");
          setLoading(false);
          return;
        }
        res = await fetch("/api/privacy/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({
            policyUrl: inputMode === "url" ? policyUrl.trim() : undefined,
            policyText: inputMode === "paste" ? policyText.trim() : undefined,
            appName: appName.trim() || undefined,
            packageName: packageName.trim() || undefined,
            declaredPermissions: permsArr,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || data.error || "Privacy analysis failed.");
        return;
      }
      setResult(data);
      if (data.persisted) loadHistory();
    } catch {
      setErrorMsg("Unable to complete privacy audit right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSaved = async (id: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/privacy/${id}`, { headers: { ...getAuthHeaders() } });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || "Unable to load saved privacy audit.");
        return;
      }
      setResult(data);
    } catch {
      setErrorMsg("Failed to load privacy audit.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async (id: string) => {
    try {
      const res = await fetch(`/api/privacy/${id}/report.pdf`, { headers: { ...getAuthHeaders() } });
      if (!res.ok) {
        setErrorMsg("Sign in with the owning account to download this PDF report.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BorrowBeacon-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg("PDF download failed.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/privacy/${id}`, {
        method: "DELETE",
        headers: { ...getAuthHeaders() },
      });
      if (res.ok) {
        if (result?.id === id) setResult(null);
        loadHistory();
      }
    } catch {}
  };

  const sevVariant = (sev: string) => {
    if (sev === "CRITICAL" || sev === "HIGH") return "destructive";
    if (sev === "MEDIUM") return "gold";
    return "brand";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-6 sm:space-y-10">
      <div className="text-center space-y-2.5 sm:space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-[11px] sm:text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-amber-300 shrink-0" />
          INTELLIGENCE CENTER • RBI PARA 12–14 DATA PRIVACY
        </Badge>
        <h1 className="text-[26px] sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          AI Privacy <span className="bb-purple-text">Detective</span>
        </h1>
        <p className="text-[13px] sm:text-base text-purple-100/75 max-w-2xl mx-auto leading-relaxed">
          Inspect privacy policy URLs, PDFs, or pasted disclosures for contact/SMS access, third-party data sharing, retention rules, and consent withdrawal gaps.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <form onSubmit={handleAnalyze} className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[#0e081d] border border-purple-500/30 p-1">
                <button
                  type="button"
                  onClick={() => setInputMode("url")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                    inputMode === "url" ? "bb-purple-cta text-white" : "text-purple-200/75 hover:text-white"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" /> Policy URL
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("paste")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                    inputMode === "paste" ? "bb-purple-cta text-white" : "text-purple-200/75 hover:text-white"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" /> Paste Text
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode("upload")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                    inputMode === "upload" ? "bb-purple-cta text-white" : "text-purple-200/75 hover:text-white"
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" /> Upload PDF/Doc
                </button>
              </div>
              <span className="text-[11px] text-purple-200/65 flex items-center gap-1">
                <Lock className="h-3.5 w-3.5 text-amber-300" /> SSRF-protected fetcher
              </span>
            </div>

            {inputMode === "url" && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-purple-200/75">
                  Public Privacy Policy URL (https://) *
                </label>
                <Input
                  value={policyUrl}
                  onChange={(e) => setPolicyUrl(e.target.value)}
                  placeholder="https://example-lender.in/privacy-policy"
                  className="bg-[#0b0618]/90 border-purple-500/35 text-white h-11"
                />
              </div>
            )}

            {inputMode === "paste" && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-purple-200/75">
                  Paste Privacy Policy Text *
                </label>
                <Textarea
                  value={policyText}
                  onChange={(e) => setPolicyText(e.target.value)}
                  rows={6}
                  placeholder="Paste sections describing data collection, phone contacts, SMS, third-party sharing, retention, and deletion..."
                  className="bg-[#0b0618]/90 border-purple-500/35 text-white text-sm"
                />
              </div>
            )}

            {inputMode === "upload" && (
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-purple-500/40 bg-[#0b0618]/75 p-6 text-center cursor-pointer hover:border-purple-400/70 transition">
                <Upload className="h-7 w-7 text-purple-300 mb-2" />
                <span className="text-sm font-medium text-white">
                  {selectedFile ? selectedFile.name : "Choose privacy policy PDF, DOCX, TXT, or scanned image"}
                </span>
                <span className="text-xs text-purple-200/65 mt-1">Max 12 MB • Stored privately for signed-in accounts</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </label>
            )}

            {/* Optional App / Permission Comparison Context */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="block text-[11px] uppercase tracking-wider text-purple-200/70">
                  App Name (Optional)
                </label>
                <Input
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="e.g. KreditBee"
                  className="bg-[#0b0618]/90 border-purple-500/30 text-white h-10"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] uppercase tracking-wider text-purple-200/70">
                  Package ID (Optional)
                </label>
                <Input
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="e.g. com.kreditbee.android"
                  className="bg-[#0b0618]/90 border-purple-500/30 text-white h-10"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] uppercase tracking-wider text-purple-200/70">
                Declared App Permissions to Cross-Check (Optional, comma-separated)
              </label>
              <Input
                value={declaredPermissions}
                onChange={(e) => setDeclaredPermissions(e.target.value)}
                placeholder="e.g. READ_CONTACTS, READ_SMS, CAMERA, ACCESS_FINE_LOCATION"
                className="bg-[#0b0618]/90 border-purple-500/30 text-white h-10"
              />
            </div>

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
                  <span>Inspecting Disclosures &amp; Permissions...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Run Privacy Detective Audit</span>
                </>
              )}
            </Button>
          </form>

          {!result && !loading && (
            <div className="bb-glass rounded-2xl p-6 border border-purple-500/20 text-center space-y-2">
              <ShieldCheck className="h-7 w-7 text-purple-300 mx-auto" />
              <h2 className="text-base font-bold text-white">No Privacy Policy Audited Yet</h2>
              <p className="text-xs sm:text-sm text-purple-200/70 max-w-lg mx-auto">
                Enter a policy URL, upload a policy PDF, or paste policy wording above to inspect data collection, third-party sharing, retention, and permission discrepancies.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-5">
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/35 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={result.riskBand === "HIGH_RISK" ? "destructive" : result.riskBand === "MEDIUM_RISK" ? "gold" : "brand"}>
                        {result.riskBand.replace("_", " ")}
                      </Badge>
                      <Badge variant="secondary">Source: {result.sourceType}</Badge>
                    </div>
                    <h2 className="text-lg sm:text-2xl font-bold text-white break-words">{result.title}</h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] uppercase tracking-wider text-purple-200/65">Privacy Risk Score</div>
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
                      onClick={() => handleDownloadPdf(result.id)}
                      className="gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Privacy Report (PDF)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await fetch("/api/evidence/item", {
                          method: "POST",
                          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                          body: JSON.stringify({
                            title: `Privacy Audit: ${result.title}`,
                            category: "AGREEMENT_OR_POLICY",
                            evidenceType: "PRIVACY_POLICY",
                            sourceModule: "PRIVACY_DETECTIVE",
                            linkedScanId: result.id,
                            url: result.sourceUrl || undefined,
                            textContent: result.plainEnglishSummary || `Privacy Risk Score ${result.overallRiskScore}/100`
                          })
                        });
                        alert("Saved to your Evidence Vault!");
                      }}
                      className="gap-1.5 border-amber-400/40 text-amber-200"
                    >
                      <Lock className="h-3.5 w-3.5" /> Save to Evidence Vault
                    </Button>
                    <Link href="/relationship-graph">
                      <Button type="button" variant="outline" size="sm" className="gap-1.5">
                        View Relationship Graph
                      </Button>
                    </Link>
                  </div>
                )}
              </div>

              {/* Disclosure Breakdown */}
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                  Policy Disclosure Summary
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    ["Personal Data Collection", result.disclosures.personalDataStatus],
                    ["Sensitive Device Resources", result.disclosures.devicePermissionsStatus],
                    ["Third-Party Data Sharing", result.disclosures.thirdPartySharingStatus],
                    ["Retention & Deletion", result.disclosures.retentionDeletionStatus],
                    ["Consent Withdrawal", result.disclosures.consentWithdrawalStatus],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-[#0c071b]/80 border border-purple-500/20 p-3">
                      <div className="text-[10.5px] uppercase tracking-wider text-purple-200/60">{k}</div>
                      <div className="text-xs sm:text-sm font-semibold text-white mt-0.5">{v || "Not specified"}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Permission vs Policy Comparison */}
              {result.permissionsComparison.length > 0 && (
                <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-3">
                  <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                    Declared Permissions vs Policy Claims
                  </h3>
                  <div className="space-y-2">
                    {result.permissionsComparison.map((p) => (
                      <div key={p.permission} className="rounded-xl bg-[#0b0618]/80 border border-purple-500/20 p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-bold text-white">{p.permission}</span>
                          <Badge variant={p.discrepancyDetected ? "destructive" : "secondary"}>
                            {p.policyClaimStatus.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <p className="text-xs text-purple-200/75">{p.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Evidence-Backed Findings */}
              <div className="bb-glass rounded-2xl p-4 sm:p-6 border border-purple-500/30 space-y-3">
                <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                  Privacy Risk Findings ({result.findings.length})
                </h3>
                <div className="space-y-3">
                  {result.findings.map((f) => (
                    <div key={f.id} className="rounded-xl bg-[#0c071b]/85 border border-purple-500/25 p-3.5 sm:p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={sevVariant(f.severity)}>{f.severity}</Badge>
                          {f.relevantPermission && <Badge variant="gold">{f.relevantPermission}</Badge>}
                          {f.confidence && <Badge variant="secondary">Confidence: {f.confidence}</Badge>}
                        </div>
                        <span className="text-[11px] font-semibold text-amber-300">
                          {f.sectionReference || (f.pageNumber ? `Page ${f.pageNumber}` : "Section Citation")}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-white">{f.title}</h4>
                      <p className="text-xs sm:text-sm text-purple-100/80 leading-relaxed">{f.explanation}</p>
                      {f.supportingText && (
                        <blockquote className="text-[11.5px] sm:text-xs text-purple-200/90 bg-purple-950/50 border-l-2 border-purple-400 px-3 py-2 rounded-r-lg italic break-words">
                          &ldquo;{f.supportingText}&rdquo;
                        </blockquote>
                      )}
                      {f.recommendedAction && (
                        <div className="text-[11px] text-emerald-300/90 font-medium">Next: {f.recommendedAction}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Disclaimer / Declared vs Observed */}
              <div className="rounded-2xl border border-purple-400/30 bg-purple-950/40 p-4 space-y-1.5 text-xs text-purple-100/85">
                <div className="font-bold flex items-center gap-1.5 text-amber-200">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>Declared Disclosures vs Observed Runtime Behaviour</span>
                </div>
                {result.uncertaintyNotes.map((u, i) => (
                  <p key={i} className="leading-relaxed">• {u}</p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Saved Privacy Reports Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bb-glass rounded-2xl p-4 sm:p-5 border border-purple-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <History className="h-4 w-4 text-purple-300" /> Saved Privacy Reports
              </h2>
              {isAuthed && <Badge variant="brand">Private Account</Badge>}
            </div>

            {!isAuthed ? (
              <div className="text-xs text-purple-200/75 space-y-2.5">
                <p>Sign in to store private privacy reports, export PDF audits, and delete reports cleanly.</p>
                <Link href="/login" className="inline-flex items-center justify-center w-full h-9 rounded-xl bb-purple-cta text-white text-xs font-semibold">
                  Sign In to Private Vault
                </Link>
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-purple-200/65">No saved privacy audits yet.</p>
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
                        {item.source_type} • {item.overall_risk_score}/100 ({item.risk_band})
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete privacy report"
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

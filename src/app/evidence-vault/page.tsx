"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  Lock,
  Upload,
  ShieldCheck,
  AlertTriangle,
  Search,
  FileText,
  Download,
  Trash2,
  CheckCircle2,
  Loader2,
  Plus,
  Siren,
  Network,
} from "lucide-react";

interface EvidenceItem {
  id: string;
  title: string;
  category: string;
  evidenceType: string;
  sourceModule?: string;
  sha256Hash: string;
  isDuplicateOf?: string | null;
  integrityStatus: string;
  lastVerifiedAt?: string;
  originalFilename?: string | null;
  mimeType?: string;
  fileSize?: number;
  contentExcerpt?: string | null;
  userNotes?: string | null;
  tags: string[];
  hasBinaryFile: boolean;
  createdAt: string;
}

const CATEGORIES = [
  "ALL",
  "HARASSMENT",
  "BLACKMAIL_THREAT",
  "SUSPICIOUS_APP",
  "SCAM_MESSAGE",
  "CALL_EVIDENCE",
  "AGREEMENT_OR_POLICY",
  "PAYMENT_FRAUD",
  "OTHER",
];

export default function EvidenceVaultPage() {
  const [hasToken, setHasToken] = useState(false);
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [duplicatesCount, setDuplicatesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [mode, setMode] = useState<"FILE" | "NOTE">("FILE");

  const [fileObj, setFileObj] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("HARASSMENT");
  const [tagsText, setTagsText] = useState("");
  const [notes, setNotes] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [suspectedPhone, setSuspectedPhone] = useState("");
  const [suspectedUrl, setSuspectedUrl] = useState("");

  const fetchVault = useCallback(async () => {
    const token = getAuthToken();
    setHasToken(Boolean(token));
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (categoryFilter !== "ALL") qs.set("category", categoryFilter);
      if (searchQuery.trim()) qs.set("search", searchQuery.trim());
      const res = await fetch(`/api/evidence?${qs.toString()}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Unable to load Evidence Vault.");
      }
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
      setDuplicatesCount(data.duplicatesDetected || 0);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load Evidence Vault.");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, searchQuery]);

  useEffect(() => {
    fetchVault();
  }, [fetchVault]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      if (mode === "FILE") {
        if (!fileObj) throw new Error("Choose a screenshot, PDF, audio clip, TXT, or APK file first.");
        const form = new FormData();
        form.append("file", fileObj);
        if (title.trim()) form.append("title", title.trim());
        form.append("category", category);
        if (tagsText.trim()) form.append("tags", tagsText.trim());
        if (notes.trim()) form.append("notes", notes.trim());
        if (suspectedPhone.trim()) form.append("phone", suspectedPhone.trim());
        if (suspectedUrl.trim()) form.append("url", suspectedUrl.trim());

        const res = await fetch("/api/evidence/upload", {
          method: "POST",
          headers: getAuthHeaders(),
          body: form,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Upload failed.");
        setStatusMsg(`Evidence stored safely (${data.item?.id}) with SHA-256 checksum verified.`);
        setFileObj(null);
      } else {
        const res = await fetch("/api/evidence/item", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({
            title: title.trim() || "Incident Evidence Note",
            category,
            textContent: noteContent.trim(),
            phone: suspectedPhone.trim() || undefined,
            url: suspectedUrl.trim() || undefined,
            tags: tagsText,
            notes: notes.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to save evidence entry.");
        setStatusMsg(`Evidence record ${data.item?.id} saved with SHA-256 fingerprint.`);
        setNoteContent("");
      }
      setTitle("");
      setNotes("");
      setTagsText("");
      setSuspectedPhone("");
      setSuspectedUrl("");
      fetchVault();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save evidence.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyHash = async (id: string) => {
    setVerifyingId(id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/evidence/${id}/verify`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Verification failed.");
      setStatusMsg(
        `Integrity check for ${id}: ${data.verification?.integrityStatus} (SHA-256 match: ${
          data.verification?.matched ? "YES" : "NO"
        })`
      );
      fetchVault();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Hash verification error.");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDownloadBinary = async (item: EvidenceItem) => {
    try {
      const res = await fetch(`/api/evidence/${item.id}/file?download=1`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Unable to download private file.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = item.originalFilename || `evidence-${item.id}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Download failed.");
    }
  };

  const handleExportPdf = async () => {
    try {
      const res = await fetch("/api/evidence/export/pdf", { headers: getAuthHeaders() });
      if (!res.ok) throw new Error("Failed to generate Evidence Vault PDF.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BorrowBeacon-Evidence-Vault.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Export failed.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Remove this evidence item permanently from your private vault?")) return;
    try {
      const res = await fetch(`/api/evidence/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Delete failed.");
      setStatusMsg(`Evidence ${id} deleted and audit logged.`);
      fetchVault();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete item.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="brand" className="px-3 py-1 text-xs">
            <Lock className="h-3.5 w-3.5 mr-1.5 text-sky-600" />
            MY SECURITY • PRIVATE ACCOUNT VAULT
          </Badge>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Cybercrime <span className="bb-blue-text">Evidence Vault</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 max-w-2xl leading-relaxed">
            Store screenshots, threatening messages, loan PDFs, suspicious URLs, caller logs, or lawful call audio inside private account-isolated storage with SHA-256 verification.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/emergency">
            <Button variant="outline" size="sm" className="border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100">
              <Siren className="h-4 w-4 mr-1.5" /> Emergency Assistant
            </Button>
          </Link>
          <Link href="/relationship-graph">
            <Button variant="outline" size="sm" className="border-slate-200 bg-slate-100 text-slate-700">
              <Network className="h-4 w-4 mr-1.5" /> Graph Links
            </Button>
          </Link>
          {hasToken && (
            <Button onClick={handleExportPdf} size="sm" className="bb-blue-cta text-white">
              <Download className="h-4 w-4 mr-1.5" /> Export PDF Manifest
            </Button>
          )}
        </div>
      </div>

      {!hasToken ? (
        <div className="bb-glass rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-4">
          <Lock className="h-10 w-10 text-sky-600 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900">Sign In Required for Private Evidence Storage</h2>
          <p className="text-sm text-slate-700 max-w-xl mx-auto">
            Evidence Vault files and SHA-256 manifests are strictly isolated per account and never stored publicly. Sign in to upload, verify, or export your case evidence.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login"><Button className="bb-blue-cta text-white">Sign In</Button></Link>
            <Link href="/signup"><Button variant="outline" className="border-slate-200 text-slate-700">Create Account</Button></Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Add / Upload Form */}
          <form onSubmit={handleUploadSubmit} className="lg:col-span-5 bb-glass rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-sky-700" /> Add New Evidence
              </h2>
              <div className="flex rounded-lg bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setMode("FILE")}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    mode === "FILE" ? "bg-sky-50 text-slate-900" : "text-slate-600"
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setMode("NOTE")}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    mode === "NOTE" ? "bg-sky-50 text-slate-900" : "text-slate-600"
                  }`}
                >
                  Text / URL / Log
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}
            {statusMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{statusMsg}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Evidence Title</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., WhatsApp extortion chat from 98xxx"
                className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs"
                >
                  {CATEGORIES.filter((c) => c !== "ALL").map((c) => (
                    <option key={c} value={c}>{c.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Tags (comma separated)</label>
                <Input
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="whatsapp, blackmail, urgent"
                  className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />
              </div>
            </div>

            {mode === "FILE" ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">
                  File (Screenshot PNG/JPG, PDF, DOCX, TXT, Call Audio MP3/WAV/M4A, or APK — max 12 MB)
                </label>
                <label className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-slate-200 bg-slate-100 cursor-pointer hover:border-slate-200 transition text-center gap-1.5">
                  <Upload className="h-5 w-5 text-sky-700" />
                  <span className="text-xs text-slate-700 font-medium break-all">
                    {fileObj ? `${fileObj.name} (${(fileObj.size / 1024).toFixed(1)} KB)` : "Tap to select private evidence file"}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md,.mp3,.wav,.m4a,.ogg,.apk"
                    onChange={(e) => setFileObj(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Message Transcript / Details *</label>
                <Textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  rows={4}
                  placeholder="Paste SMS/WhatsApp message text, payment reference UTR, or call summary..."
                  className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Caller Phone (Optional)</label>
                <Input
                  value={suspectedPhone}
                  onChange={(e) => setSuspectedPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">Suspicious URL (Optional)</label>
                <Input
                  value={suspectedUrl}
                  onChange={(e) => setSuspectedUrl(e.target.value)}
                  placeholder="https://..."
                  className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Personal Context Notes</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Date/time received or relevant incident context"
                className="bg-slate-50 border-slate-200 text-slate-900 text-sm"
              />
            </div>

            <Button type="submit" disabled={submitting} className="w-full bb-blue-cta text-white font-semibold h-11">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Lock className="h-4 w-4 mr-2" />}
              Preserve in Private Vault
            </Button>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Note: BorrowBeacon records upload timestamps and SHA-256 hashes cleanly to support cybercrime reporting (1930 / cybercrime.gov.in). It does not replace formal Section 63 BSA / Section 65B certificates.
            </p>
          </form>

          {/* Right: Stored Items List */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bb-glass rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-sky-700 absolute left-3 top-3" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search evidence titles, notes, tags..."
                  className="pl-9 bg-slate-50 border-slate-200 text-slate-900 text-sm"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c === "ALL" ? "All Categories" : c.replace(/_/g, " ")}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bb-glass rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] text-slate-600">Total Vault Items</p>
                <p className="text-xl font-bold text-slate-900">{total}</p>
              </div>
              <div className="bb-glass rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] text-slate-600">Duplicate Hashes Flagged</p>
                <p className="text-xl font-bold text-sky-600">{duplicatesCount}</p>
              </div>
              <div className="col-span-2 sm:col-span-1 bb-glass rounded-xl border border-emerald-200 p-3">
                <p className="text-[11px] text-slate-600">Account Isolation</p>
                <p className="text-sm font-bold text-emerald-700 mt-1">Owner-Only SHA-256</p>
              </div>
            </div>

            {loading ? (
              <div className="bb-glass rounded-2xl border border-slate-200 p-10 text-center text-slate-600 text-sm">
                <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-sky-700" /> Loading your vault...
              </div>
            ) : items.length === 0 ? (
              <div className="bb-glass rounded-2xl border border-slate-200 p-8 text-center space-y-2">
                <FileText className="h-8 w-8 text-sky-700 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">No saved evidence items match your filters yet.</p>
                <p className="text-xs text-slate-600">Upload screenshots, threatening chats, loan PDFs, or notes using the form.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="bb-glass rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sky-50 text-slate-600 border border-slate-200">
                            {item.id}
                          </span>
                          <Badge className="text-[10px] bg-sky-50 text-slate-700 border-slate-200">
                            {item.category.replace(/_/g, " ")}
                          </Badge>
                          <Badge className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                            {item.integrityStatus}
                          </Badge>
                          {item.isDuplicateOf && (
                            <Badge className="text-[10px] bg-amber-50 text-sky-600 border-amber-200">
                              Duplicate of {item.isDuplicateOf}
                            </Badge>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 break-words">{item.title}</h3>
                      </div>

                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={verifyingId === item.id}
                          onClick={() => handleVerifyHash(item.id)}
                          className="h-8 text-xs border-emerald-200 text-emerald-800 bg-emerald-50"
                        >
                          {verifyingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5 mr-1" />}
                          Verify Hash
                        </Button>
                        {item.hasBinaryFile && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadBinary(item)}
                            className="h-8 text-xs border-slate-200 text-slate-700 bg-slate-100"
                          >
                            <Download className="h-3.5 w-3.5 mr-1" /> File
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(item.id)}
                          className="h-8 text-xs border-rose-200 text-rose-700 bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {item.contentExcerpt && (
                      <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-200 break-words">
                        {item.contentExcerpt}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="font-mono break-all">SHA-256: {item.sha256Hash}</span>
                      <span>Recorded: {new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAuthHeaders, getAuthToken } from "@/lib/auth-client";
import {
  Activity,
  Lock,
  Download,
  Search,
  AlertTriangle,
  Loader2,
  BookOpen,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";

interface ThreatEvent {
  id: string;
  itemType: string;
  category: string;
  origin: string;
  title: string;
  summary: string;
  riskScore: number | null;
  severity: string;
  status: string;
  relatedUrl: string;
  timestamp: string;
  entities?: {
    appName?: string | null;
    packageName?: string | null;
    url?: string | null;
    phone?: string | null;
  };
}

interface ThreatHistoryData {
  totalEvents: number;
  filteredCount: number;
  severityDistribution: Record<string, number>;
  repeatedEntities: {
    phones: Array<{ value: string; count: number; sources: string[] }>;
    urls: Array<{ value: string; count: number; sources: string[] }>;
    packages: Array<{ value: string; count: number; sources: string[] }>;
  };
  recommendations: Array<{ title: string; action: string; href: string }>;
  events: ThreatEvent[];
}

export default function ThreatHistoryPage() {
  const [hasToken, setHasToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ThreatHistoryData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const token = getAuthToken();
    setHasToken(Boolean(token));
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (typeFilter !== "ALL") qs.set("type", typeFilter);
      if (severityFilter !== "ALL") qs.set("severity", severityFilter);
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/threat-history?${qs.toString()}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Unable to load Personal Threat History.");
      setData(await res.json());
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load history.");
    } finally {
      setLoading(false);
    }
  }, [typeFilter, severityFilter, statusFilter, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleStatusChange = async (ev: ThreatEvent, nextStatus: string) => {
    const key = `${ev.itemType}:${ev.id}`;
    setUpdatingKey(key);
    try {
      const res = await fetch("/api/threat-history/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ itemId: ev.id, itemType: ev.itemType, status: nextStatus }),
      });
      if (!res.ok) throw new Error("Status update failed.");
      await loadHistory();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleExportPdf = async () => {
    try {
      const res = await fetch("/api/threat-history/export/pdf", { headers: getAuthHeaders() });
      if (!res.ok) throw new Error("Export PDF failed.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "BorrowBeacon-Personal-Threat-History.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "PDF export error.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="brand" className="px-3 py-1 text-xs">
            <Activity className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
            MY SECURITY • UNIFIED TIMELINE
          </Badge>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Personal <span className="bb-purple-text">Threat History</span>
          </h1>
          <p className="text-xs sm:text-sm text-purple-100/75 max-w-2xl">
            Every loan app scan, WhatsApp/SMS/call check, APK inspection, agreement review, privacy audit, vault upload, and emergency report stored strictly for your account.
          </p>
        </div>
        {hasToken && (
          <Button onClick={handleExportPdf} size="sm" className="bb-purple-cta text-white w-fit">
            <Download className="h-4 w-4 mr-1.5" /> Export Threat History PDF
          </Button>
        )}
      </div>

      {!hasToken ? (
        <div className="bb-glass rounded-2xl border border-purple-500/30 p-8 text-center space-y-4">
          <Lock className="h-10 w-10 text-amber-300 mx-auto" />
          <h2 className="text-xl font-bold text-white">Sign In Required to View Your Threat Timeline</h2>
          <p className="text-sm text-purple-100/75 max-w-xl mx-auto">
            BorrowBeacon enforces strict account isolation—personal scan and incident histories are only visible to the authenticated owner.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login"><Button className="bb-purple-cta text-white">Sign In</Button></Link>
            <Link href="/signup"><Button variant="outline" className="border-purple-500/40 text-purple-100">Create Account</Button></Link>
          </div>
        </div>
      ) : (
        <>
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" /> <span>{errorMsg}</span>
            </div>
          )}

          {/* Severity Distribution */}
          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const).map((lvl) => (
                <div key={lvl} className="bb-glass rounded-xl border border-purple-500/25 p-3">
                  <p className="text-[11px] font-semibold text-purple-200/70">{lvl}</p>
                  <p className="text-2xl font-extrabold text-white mt-0.5">
                    {data.severityDistribution?.[lvl] || 0}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Filters */}
          <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-purple-300/60 absolute left-3 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search app, phone, domain..."
                className="pl-9 bg-[#0d071b]/80 border-purple-500/30 text-white text-sm"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
            >
              <option value="ALL">All Modules</option>
              <option value="APP_SCAN">App Scans</option>
              <option value="MESSAGE_SCAN">WhatsApp & SMS Scans</option>
              <option value="CALL_SCAN">Call Checks</option>
              <option value="APK_SCAN">APK Scans</option>
              <option value="AGREEMENT">Agreement Reviews</option>
              <option value="PRIVACY">Privacy Audits</option>
              <option value="EVIDENCE">Evidence Vault</option>
              <option value="USER_REPORT">User Reports</option>
              <option value="EMERGENCY">Emergency Cases</option>
            </select>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
              <option value="INFO">Informational</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#0d071b]/90 border border-purple-500/30 text-white text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="INVESTIGATING">Investigating</option>
              <option value="RESOLVED">Resolved</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Timeline */}
            <div className="lg:col-span-8 space-y-3">
              {loading ? (
                <div className="bb-glass rounded-2xl border border-purple-500/25 p-10 text-center text-sm text-purple-200/80">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" /> Loading account timeline...
                </div>
              ) : !data || data.events.length === 0 ? (
                <div className="bb-glass rounded-2xl border border-purple-500/25 p-8 text-center text-sm text-purple-200/75">
                  No recorded events match these filters yet.
                </div>
              ) : (
                data.events.map((ev) => (
                  <div key={`${ev.itemType}-${ev.id}`} className="bb-glass rounded-2xl border border-purple-500/25 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="text-[10px] bg-purple-600/25 text-purple-100 border-purple-400/35">
                          {ev.severity}
                        </Badge>
                        <Badge className="text-[10px] bg-[#140d28] text-amber-200 border-amber-400/30">
                          {ev.origin.replace(/_/g, " ")}
                        </Badge>
                        {ev.riskScore !== null && (
                          <span className="text-[11px] font-bold text-purple-200">
                            Score {ev.riskScore}/100
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          disabled={updatingKey === `${ev.itemType}:${ev.id}`}
                          value={ev.status}
                          onChange={(e) => handleStatusChange(ev, e.target.value)}
                          className="h-7 px-2 rounded bg-[#0d071b] border border-purple-500/35 text-[11px] text-white"
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="INVESTIGATING">INVESTIGATING</option>
                          <option value="RESOLVED">RESOLVED</option>
                          <option value="DISMISSED">DISMISSED</option>
                        </select>
                        <Link href={ev.relatedUrl} className="text-xs text-purple-300 hover:text-white inline-flex items-center gap-1">
                          Open <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-white break-words">{ev.title}</h3>
                    <p className="text-xs text-purple-100/75 break-words">{ev.summary}</p>
                    <p className="text-[11px] text-purple-200/55">
                      {ev.timestamp ? new Date(ev.timestamp).toLocaleString() : ""} • ID: {ev.id}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Repeated Entities & Recommendations */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 space-y-3">
                <h2 className="text-sm font-bold text-white">Repeated Entities Detected</h2>
                {data && (data.repeatedEntities.phones.length > 0 || data.repeatedEntities.urls.length > 0 || data.repeatedEntities.packages.length > 0) ? (
                  <div className="space-y-2.5 text-xs">
                    {data.repeatedEntities.phones.slice(0, 4).map((p) => (
                      <div key={p.value} className="flex justify-between items-center p-2 rounded-lg bg-[#0d071b]/75 border border-purple-500/20">
                        <span className="font-mono text-purple-100">{p.value}</span>
                        <Badge className="text-[10px] bg-purple-700/40 text-white">{p.count}x Phone</Badge>
                      </div>
                    ))}
                    {data.repeatedEntities.urls.slice(0, 4).map((u) => (
                      <div key={u.value} className="flex justify-between items-center p-2 rounded-lg bg-[#0d071b]/75 border border-purple-500/20 gap-2">
                        <span className="truncate text-purple-100">{u.value}</span>
                        <Badge className="text-[10px] bg-amber-900/50 text-amber-200 shrink-0">{u.count}x URL</Badge>
                      </div>
                    ))}
                    {data.repeatedEntities.packages.slice(0, 4).map((pkg) => (
                      <div key={pkg.value} className="flex justify-between items-center p-2 rounded-lg bg-[#0d071b]/75 border border-purple-500/20 gap-2">
                        <span className="truncate font-mono text-purple-100">{pkg.value}</span>
                        <Badge className="text-[10px] bg-emerald-900/50 text-emerald-200 shrink-0">{pkg.count}x APK</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-purple-200/70">No repeated entities across multiple scans yet.</p>
                )}
              </div>

              <div className="bb-glass rounded-2xl border border-purple-500/30 p-4 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Safety Recommendations
                </h2>
                <div className="space-y-2.5">
                  {(data?.recommendations || []).map((rec, i) => (
                    <Link key={i} href={rec.href} className="block p-3 rounded-xl bg-[#0e081d]/80 border border-purple-500/25 hover:border-purple-400/55 transition space-y-1">
                      <p className="text-xs font-bold text-white">{rec.title}</p>
                      <p className="text-[11px] text-purple-100/75">{rec.action}</p>
                    </Link>
                  ))}
                  <Link href="/awareness-training" className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-semibold pt-1">
                    <BookOpen className="h-3.5 w-3.5" /> Open Scam Awareness Training →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

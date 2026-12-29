"use client";

import React, { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from "lucide-react";

interface CimsStatusData {
  portalName: string;
  totalDlaRecords: number;
  uniquePackageAnchors: number;
  regulatedEntitiesCount: number;
  lastCheckedAt: string;
  lastSyncReport?: {
    status: string;
    syncedAt: string;
    liveTableRowsParsed?: number;
    honestyNotice?: string;
    endpointsChecked?: Array<{
      id: string;
      name: string;
      url: string;
      reachable: boolean;
      httpStatus?: number | null;
      error?: string;
    }>;
  } | null;
}

interface CimsVerifyResult {
  listedOnCimsRegister: boolean;
  packageAnchorVerified: boolean;
  packageImpersonationRisk: boolean;
  matchMethod: string;
  officialExpectedPackage?: string | null;
  appName?: string | null;
  nbfcLicenseAnchors: string[];
  nbfcRegistrations: Array<{
    lenderName: string;
    entityType?: string;
    rbiStatus?: string;
    registrationNumber?: string;
  }>;
  grievanceEmail?: string | null;
  regulatoryDirective: string;
  portalUrl: string;
}

export function RbiCimsPanel() {
  const [status, setStatus] = useState<CimsStatusData | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [query, setQuery] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<CimsVerifyResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/rbi-cims/status");
      if (res.ok) {
        setStatus(await res.json());
      }
    } catch {}
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/rbi-cims/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "CIMS sync failed");
      await fetchStatus();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/rbi-cims/verify?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Verification failed");
      setVerifyResult(data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Verification error");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 border border-slate-200 shadow-sm space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <Badge variant="brand" className="text-[11px] px-2.5 py-0.5">
            <Building2 className="h-3 w-3 mr-1 text-sky-600" />
            RBI CIMS PORTAL WHITELIST AUDIT
          </Badge>
          <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900">
            RBI CIMS DLA Register &amp; NBFC License Anchor Check
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
            Verify any Android package ID (`com.example.loan`) or lending app against official RBI CIMS Digital Lending App disclosures ({status?.totalDlaRecords?.toLocaleString() || "2,930"} DLA rows, {status?.uniquePackageAnchors || "423"} package anchors).
          </p>
        </div>

        <Button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          variant="outline"
          className="rounded-xl gap-2 shrink-0 min-h-[42px]"
        >
          {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 text-sky-600" />}
          <span>{syncing ? "Probing RBI CIMS..." : "Sync RBI CIMS Portal"}</span>
        </Button>
      </div>

      {/* Registry Telemetry */}
      {status && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 text-[10px] uppercase font-bold">RBI DLA Rows</p>
            <p className="text-base sm:text-lg font-extrabold text-slate-900">{status.totalDlaRecords.toLocaleString()}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 text-[10px] uppercase font-bold">Package Anchors</p>
            <p className="text-base sm:text-lg font-extrabold text-sky-700">{status.uniquePackageAnchors}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 text-[10px] uppercase font-bold">Regulated Lenders</p>
            <p className="text-base sm:text-lg font-extrabold text-emerald-700">{status.regulatedEntitiesCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-slate-500 text-[10px] uppercase font-bold">CIMS Portal</p>
            <a
              href="https://cims.rbi.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 mt-1"
            >
              <span>cims.rbi.org.in</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {status?.lastSyncReport && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-700 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sky-900">
              Live Sync Status: {status.lastSyncReport.status}
            </span>
            <span className="text-[11px] text-slate-500">
              {new Date(status.lastSyncReport.syncedAt).toLocaleString()}
            </span>
          </div>
          {status.lastSyncReport.honestyNotice && (
            <p className="text-[11px] text-slate-600">{status.lastSyncReport.honestyNotice}</p>
          )}
        </div>
      )}

      {/* Package / App Verification Form */}
      <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-sky-600 absolute left-3.5 top-3.5 pointer-events-none" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter package ID (e.g. com.kreditbee.android) or app name (e.g. Navi)..."
            className="pl-10 h-11 rounded-xl bg-slate-50 border-slate-200 text-slate-900 focus:bg-white"
          />
        </div>
        <Button type="submit" disabled={verifying || !query.trim()} className="h-11 px-5 rounded-xl gap-2">
          {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          <span>Verify CIMS Anchor</span>
        </Button>
      </form>

      {errorMsg && (
        <p className="text-xs text-rose-700 flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </p>
      )}

      {verifyResult && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2 ${
            verifyResult.packageImpersonationRisk
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : verifyResult.listedOnCimsRegister
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : "bg-amber-50 border-amber-200 text-amber-950"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              {verifyResult.listedOnCimsRegister && !verifyResult.packageImpersonationRisk ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              )}
              <span>
                {verifyResult.packageImpersonationRisk
                  ? "WARNING: Package ID Mismatch vs RBI CIMS Expected Package"
                  : verifyResult.listedOnCimsRegister
                  ? `Listed on RBI CIMS DLA Register (${verifyResult.matchMethod})`
                  : "Not Found on RBI CIMS DLA Whitelist Register"}
              </span>
            </div>
            {verifyResult.officialExpectedPackage && (
              <code className="px-2 py-0.5 rounded bg-white border border-slate-200 text-sky-800 font-semibold">{verifyResult.officialExpectedPackage}</code>
            )}
          </div>

          {verifyResult.nbfcLicenseAnchors.length > 0 && (
            <p className="text-slate-700">
              <strong className="text-slate-900">NBFC / Bank License Anchor(s):</strong> {verifyResult.nbfcLicenseAnchors.join(", ")}
              {verifyResult.nbfcRegistrations?.[0]?.registrationNumber
                ? ` (CoR: ${verifyResult.nbfcRegistrations[0].registrationNumber})`
                : ""}
            </p>
          )}
          {verifyResult.grievanceEmail && (
            <p className="text-slate-600">
              <strong className="text-slate-900">Grievance Contact:</strong> {verifyResult.grievanceEmail}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

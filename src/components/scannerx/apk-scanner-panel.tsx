"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAuthHeaders } from "@/lib/auth-client";
import {
  FileCode2,
  UploadCloud,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
} from "lucide-react";

const PERMISSION_OPTIONS = [
  { id: "android.permission.READ_CONTACTS", name: "Read Contacts (Phonebook)", risk: "CRITICAL" },
  { id: "android.permission.READ_SMS", name: "Read SMS Messages", risk: "CRITICAL" },
  { id: "android.permission.READ_CALL_LOG", name: "Read Call Logs", risk: "CRITICAL" },
  { id: "android.permission.READ_EXTERNAL_STORAGE", name: "Access Photos & Storage", risk: "CRITICAL" },
  { id: "android.permission.SYSTEM_ALERT_WINDOW", name: "Draw Over Other Apps", risk: "CRITICAL" },
  { id: "android.permission.ACCESS_FINE_LOCATION", name: "Precise GPS Location", risk: "HIGH" },
  { id: "android.permission.CAMERA", name: "Access Camera", risk: "HIGH" },
  { id: "android.permission.RECORD_AUDIO", name: "Record Microphone Audio", risk: "HIGH" },
];

async function inspectApkFileInBrowser(file: File): Promise<{
  fileName: string;
  fileSizeKb: number;
  sha256: string;
  detectedPermissions: string[];
  hasAndroidManifest: boolean;
  signingFiles: string[];
  inferredAppName: string;
}> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const sha256 = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Inspect readable UTF-8 / UTF-16LE fragments across binary buffer cleanly (limit scan if huge)
  const sampleSlice = new Uint8Array(buffer.slice(0, Math.min(buffer.byteLength, 2 * 1024 * 1024)));
  const utf8Text = new TextDecoder("latin1").decode(sampleSlice);
  const strippedNulls = utf8Text.replace(/\u0000/g, "");

  const knownPerms = [
    "android.permission.READ_CONTACTS",
    "android.permission.WRITE_CONTACTS",
    "android.permission.READ_CALL_LOG",
    "android.permission.READ_SMS",
    "android.permission.RECEIVE_SMS",
    "android.permission.SEND_SMS",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.CAMERA",
    "android.permission.RECORD_AUDIO",
    "android.permission.READ_EXTERNAL_STORAGE",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.MANAGE_EXTERNAL_STORAGE",
    "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.REQUEST_INSTALL_PACKAGES",
  ];

  const detectedPermissions = knownPerms.filter(
    (perm) => utf8Text.includes(perm) || strippedNulls.includes(perm)
  );

  const hasAndroidManifest = utf8Text.includes("AndroidManifest.xml");
  const signingFiles: string[] = [];
  const certMatches = utf8Text.match(/META-INF\/[A-Z0-9_.-]+\.(?:RSA|DSA|EC|SF)/g) || [];
  for (const m of certMatches.slice(0, 4)) {
    if (!signingFiles.includes(m)) signingFiles.push(m);
  }

  const baseName = file.name.replace(/\.apk$/i, "").replace(/[_-]+/g, " ").trim();

  return {
    fileName: file.name,
    fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
    sha256,
    detectedPermissions,
    hasAndroidManifest,
    signingFiles,
    inferredAppName: baseName || "Uploaded Loan App APK",
  };
}

export function ApkScannerPanel() {
  const [appName, setAppName] = useState("");
  const [packageName, setPackageName] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    "android.permission.READ_CONTACTS",
    "android.permission.READ_SMS",
  ]);
  const [uploadedInfo, setUploadedInfo] = useState<{
    fileName: string;
    fileSizeKb: number;
    sha256: string;
    detectedPermissions: string[];
    hasAndroidManifest: boolean;
    signingFiles: string[];
  } | null>(null);
  const [selectedApkFile, setSelectedApkFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    try {
      setSelectedApkFile(file);
      const info = await inspectApkFileInBrowser(file);
      setUploadedInfo(info);
      if (!appName.trim()) {
        setAppName(info.inferredAppName);
      }
      if (info.detectedPermissions.length > 0) {
        setSelectedPermissions(info.detectedPermissions);
      }
    } catch {
      setError("Could not inspect the selected APK file. Ensure it is a valid .apk archive.");
    }
  };

  const togglePermission = (perm: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() && !packageName.trim() && !uploadedInfo) {
      setError("Upload an APK file or provide an application name / package ID to scan.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      let res: Response;
      // Upload raw .apk binary to /api/apk/upload for Androguard / Binary AXML manifest extraction when under serverless payload limit
      if (selectedApkFile && selectedApkFile.size <= 4 * 1024 * 1024) {
        const form = new FormData();
        form.append("file", selectedApkFile, selectedApkFile.name);
        if (appName.trim()) form.append("appName", appName.trim());
        if (packageName.trim()) form.append("packageName", packageName.trim());
        form.append("permissions", JSON.stringify(selectedPermissions));
        res = await fetch("/api/apk/upload", {
          method: "POST",
          headers: { ...getAuthHeaders() },
          body: form,
        });
      } else {
        res = await fetch("/api/apk/scan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify({
            appName: appName.trim() || uploadedInfo?.fileName || "Android Application",
            packageName: packageName.trim() || undefined,
            permissions: selectedPermissions,
            fileName: uploadedInfo?.fileName,
            fileSizeKb: uploadedInfo?.fileSizeKb,
            sha256: uploadedInfo?.sha256,
          }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `APK scan failed (HTTP ${res.status})`);
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to run APK safety inspection.");
    } finally {
      setLoading(false);
    }
  };

  const threat = result?.threatIntelligence;
  const hasThreatFlag = Boolean(
    threat && (threat.exactMatch || threat.packageMatch || threat.hashMatch)
  );
  const dangerList: any[] = result?.dangerPermissions || result?.dangerousPermissions || [];
  const findings: string[] = Array.isArray(result?.keyFindings) ? result.keyFindings : [];
  const recs: string[] = Array.isArray(result?.recommendations) ? result.recommendations : [];

  return (
    <div className="bb-glass rounded-2xl p-3.5 sm:p-8 space-y-4 sm:space-y-6">
      <div className="flex items-center gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-purple-500/20">
        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-purple-600/20 border border-purple-400/35 flex items-center justify-center text-purple-300 shrink-0">
          <FileCode2 className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-[16px] sm:text-xl font-bold text-white leading-snug">APK Scanner</h2>
          <p className="text-[11.5px] sm:text-xs text-purple-200/70 leading-snug">
            Upload an APK file or specify an app &amp; permissions to inspect privacy risks before installing.
          </p>
        </div>
      </div>

      <form onSubmit={handleScan} className="space-y-3.5 sm:space-y-5">
        {/* Upload APK dropzone */}
        <label className="block cursor-pointer rounded-xl sm:rounded-2xl border border-dashed border-purple-400/45 bg-[#0b0618]/75 hover:border-purple-300/75 p-3.5 sm:p-6 text-center space-y-1.5 sm:space-y-2 transition-colors">
          <input
            type="file"
            accept=".apk,application/vnd.android.package-archive"
            onChange={handleFileChange}
            className="hidden"
          />
          <UploadCloud className="h-7 w-7 sm:h-8 sm:w-8 text-purple-300 mx-auto" />
          <p className="text-[13px] sm:text-sm font-semibold text-white">
            {uploadedInfo ? `Selected: ${uploadedInfo.fileName}` : "Upload Android APK File (.apk)"}
          </p>
          <p className="text-[11.5px] sm:text-xs text-purple-200/70">
            {uploadedInfo
              ? `Size: ${uploadedInfo.fileSizeKb.toLocaleString()} KB • SHA-256 verified locally • ${
                  uploadedInfo.detectedPermissions.length > 0
                    ? `${uploadedInfo.detectedPermissions.length} permissions extracted`
                    : uploadedInfo.hasAndroidManifest
                    ? "Manifest present; confirm permissions below"
                    : "Review permissions below"
                }`
              : "Click to choose an .apk file on your device—inspected safely without executing."}
          </p>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
              Application Name
            </label>
            <Input
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="e.g. FastRupee Cash"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
              Package ID (Optional)
            </label>
            <Input
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              placeholder="e.g. com.example.loanapp"
            />
          </div>
        </div>

        {/* Declared Permissions Selection */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-purple-300">
            Requested Permissions to Evaluate
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
            {PERMISSION_OPTIONS.map((perm) => {
              const checked = selectedPermissions.includes(perm.id);
              return (
                <button
                  key={perm.id}
                  type="button"
                  onClick={() => togglePermission(perm.id)}
                  className={`p-2.5 sm:p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                    checked
                      ? "bg-purple-600/20 border-purple-400/55 text-white"
                      : "bg-[#0a0616]/70 border-purple-500/20 text-purple-200/70 hover:border-purple-400/40"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate sm:whitespace-normal">{perm.name}</p>
                    <p className="text-[10px] text-purple-200/60 break-all">{perm.id}</p>
                  </div>
                  <Badge variant={perm.risk === "CRITICAL" ? "destructive" : "secondary"} className="text-[10px] shrink-0">
                    {perm.risk}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-purple-200/70 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-purple-300 shrink-0" />
            <span>Static permission check only—APKs are never executed.</span>
          </p>

          <Button type="submit" disabled={loading} size="lg" className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scanning APK...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>Scan APK Security</span>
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
        <div className="pt-6 border-t border-purple-500/20 space-y-5">
          {/* App Header + Score */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#0a0616]/85 border border-purple-500/25">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-purple-300 uppercase tracking-wider">
                {result.appName} ({result.packageName})
              </p>
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                {result.riskScore >= 60 ? (
                  <ShieldAlert className="h-5 w-5 text-rose-400 shrink-0" />
                ) : result.riskScore >= 30 ? (
                  <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                )}
                <span>{result.safetyVerdict}</span>
              </h3>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-[11px] text-purple-200/70 block">Risk Score</span>
                <span
                  className={`text-2xl font-extrabold ${
                    result.riskScore >= 60
                      ? "text-rose-400"
                      : result.riskScore >= 30
                      ? "text-amber-300"
                      : "text-emerald-400"
                  }`}
                >
                  {result.riskScore}/100
                </span>
              </div>
              <Badge variant={result.riskScore >= 60 ? "destructive" : result.riskScore >= 30 ? "gold" : "brand"}>
                {result.riskBand}
              </Badge>
            </div>
          </div>

          {uploadedInfo && (
            <div className="p-3.5 rounded-xl bg-[#0a0616]/75 border border-purple-500/20 text-xs text-purple-100/80 space-y-1">
              <p>
                <strong className="text-white">File:</strong> {uploadedInfo.fileName} ({uploadedInfo.fileSizeKb.toLocaleString()} KB)
              </p>
              <p className="break-all">
                <strong className="text-white">SHA-256:</strong> {uploadedInfo.sha256}
              </p>
              {uploadedInfo.signingFiles.length > 0 && (
                <p>
                  <strong className="text-white">Signature Entries:</strong> {uploadedInfo.signingFiles.join(", ")}
                </p>
              )}
            </div>
          )}

          {result.staticAnalysis?.evaluated && (
            <div className="p-4 rounded-xl bg-purple-950/35 border border-purple-500/35 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold uppercase tracking-wider text-purple-200">
                  Static Binary &amp; RBI Privacy Audit ({result.staticAnalysis.engineUsed})
                </span>
                {result.cimsComplianceAudit && (
                  <Badge variant={result.cimsComplianceAudit.listedOnCimsRegister ? "brand" : "gold"} className="text-[10px]">
                    {result.cimsComplianceAudit.listedOnCimsRegister
                      ? "RBI CIMS Listed"
                      : "Unlisted on RBI CIMS"}
                  </Badge>
                )}
              </div>
              {result.staticAnalysis.certificateSha256 && (
                <p className="text-purple-100/80 break-all">
                  <strong className="text-white">APK Signing Certificate SHA-256:</strong> {result.staticAnalysis.certificateSha256}
                </p>
              )}
              {Array.isArray(result.staticAnalysis.rbiPrivacyViolations) && result.staticAnalysis.rbiPrivacyViolations.length > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="font-semibold text-rose-300">
                    RBI Digital Lending Privacy Directive Violations ({result.staticAnalysis.rbiPrivacyViolations.length}):
                  </p>
                  {result.staticAnalysis.rbiPrivacyViolations.map((v: any, idx: number) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-500/25">
                      <p className="font-bold text-rose-200">{v.directive}</p>
                      <p className="text-purple-100/80">{v.violationNote}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasThreatFlag && (
            <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-100 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-rose-300">
                Known Public Risk Alert Match
              </p>
              <ul className="space-y-1">
                {(threat.evidence || []).map((ev: string, i: number) => (
                  <li key={i}>• {ev}</li>
                ))}
              </ul>
            </div>
          )}

          {dangerList.length > 0 && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-rose-300">
                Permission Risk Analysis ({dangerList.length} sensitive permissions flagged)
              </p>
              <div className="space-y-2">
                {dangerList.map((perm, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#0a0616]/80 border border-rose-500/20"
                  >
                    <p className="font-bold text-white">{perm.permission}</p>
                    <p className="text-purple-100/75 mt-0.5">{perm.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {findings.length > 0 && (
            <div className="p-4 rounded-xl bg-[#0a0616]/75 border border-purple-500/20 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-purple-300">Key Findings</p>
              <ul className="space-y-1 text-purple-100/85">
                {findings.map((f, idx) => (
                  <li key={idx}>• {f}</li>
                ))}
              </ul>
            </div>
          )}

          {recs.length > 0 && (
            <div className="p-4 rounded-xl bg-purple-950/35 border border-purple-500/25 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-purple-200">
                Safety Recommendations
              </p>
              <ul className="space-y-1 text-purple-100/80">
                {recs.map((r, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-purple-300 shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.disclaimer && (
            <p className="text-xs text-purple-200/65">{result.disclaimer}</p>
          )}
        </div>
      )}
    </div>
  );
}

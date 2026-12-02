"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  FileCode2,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  ArrowRight
} from "lucide-react";
import Link from "next/link";

const PERMISSION_OPTIONS = [
  { id: "android.permission.READ_CONTACTS", name: "Read Contacts (Phonebook)", risk: "CRITICAL" },
  { id: "android.permission.READ_SMS", name: "Read SMS Messages", risk: "CRITICAL" },
  { id: "android.permission.ACCESS_FINE_LOCATION", name: "Precise GPS Location", risk: "HIGH" },
  { id: "android.permission.READ_EXTERNAL_STORAGE", name: "Access Photos & Storage", risk: "CRITICAL" },
  { id: "android.permission.CAMERA", name: "Access Camera", risk: "HIGH" },
  { id: "android.permission.RECORD_AUDIO", name: "Record Microphone Audio", risk: "HIGH" },
  { id: "android.permission.SYSTEM_ALERT_WINDOW", name: "Draw Over Other Apps", risk: "CRITICAL" },
  { id: "android.permission.READ_CALL_LOG", name: "Access Call Logs", risk: "CRITICAL" },
];

export default function ApkScannerPage() {
  const [appName, setAppName] = useState("");
  const [packageName, setPackageName] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    "android.permission.READ_CONTACTS",
    "android.permission.READ_SMS",
    "android.permission.ACCESS_FINE_LOCATION"
  ]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const togglePermission = (perm: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() && !packageName.trim()) {
      setError("Please provide an application name or package ID (e.g. com.example.loan).");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/apk/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appName,
          packageName,
          permissions: selectedPermissions
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Scanner returned status ${res.status}`);
      }
      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to analyze APK.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <FileCode2 className="h-3.5 w-3.5 mr-1" />
          STATIC APK & PERMISSION AUDIT
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          APK Security & <span className="text-brand">Permission Scanner</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Audit Android application binaries, dangerous permissions, contacts harvesting, and illicit background spyware indicators.
        </p>

        {/* Scanner Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
          <Link
            href="/scan"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            Loan Application Scanner
          </Link>
          <Link
            href="/scan-messages"
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted/40 hover:bg-muted/70 text-muted-foreground border border-border/60 transition-all"
          >
            WhatsApp & SMS Scanner
          </Link>
          <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-brand text-black shadow-sm">
            APK Security Scanner
          </span>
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
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <FileCode2 className="h-5 w-5 text-brand" />
            Static Binary & Permission Assessment
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <form onSubmit={handleScan} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2">
                  Application Name
                </label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="e.g. Instant Fast Cash"
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-2">
                  Android Package Identifier (Optional)
                </label>
                <input
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="e.g. com.fastcash.loan.pro"
                  className="w-full rounded-xl bg-background/60 border border-border/70 px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </div>
            </div>

            {/* Permission Selector */}
            <div className="space-y-3">
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Declared App Permissions to Audit
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PERMISSION_OPTIONS.map((perm) => {
                  const isChecked = selectedPermissions.includes(perm.id);
                  return (
                    <button
                      key={perm.id}
                      type="button"
                      onClick={() => togglePermission(perm.id)}
                      className={`p-3 rounded-xl border text-left flex items-start justify-between gap-2 transition-all ${
                        isChecked
                          ? "bg-brand/10 border-brand/50 text-foreground"
                          : "bg-background/40 border-border/40 text-muted-foreground hover:bg-background/80"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold">{perm.name}</p>
                        <p className="text-[10px] font-mono text-muted-foreground">{perm.id}</p>
                      </div>
                      <Badge
                        variant={perm.risk === "CRITICAL" ? "destructive" : "secondary"}
                        className="text-[9px] px-1.5 py-0 uppercase shrink-0"
                      >
                        {perm.risk}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-brand" />
                <span>Isolated static inspection. Executables are never run on the host environment.</span>
              </p>
              <Button
                type="submit"
                disabled={loading}
                variant="brand"
                className="rounded-xl px-6 font-semibold shadow-md shadow-brand/20 gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>{loading ? "Auditing Permissions..." : "Run Security Audit"}</span>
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
                    Security Verdict
                  </span>
                  <h3 className="text-xl font-bold text-foreground mt-0.5 flex items-center gap-2">
                    {result.riskScore > 50 ? (
                      <ShieldAlert className="h-5 w-5 text-red-500" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-brand" />
                    )}
                    <span>{result.safetyVerdict || (result.riskScore > 50 ? "PREDATORY PERMISSION PROFILE" : "ACCEPTABLE PERMISSION PROFILE")}</span>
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

              {/* Threat Intelligence & Registry Section */}
              {result.threatIntelligence && (
                <div className={`p-4 rounded-xl border space-y-2 ${
                  result.threatIntelligence.isKnownThreat
                    ? "bg-red-500/10 border-red-500/30 text-red-300"
                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                }`}>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-mono uppercase tracking-wider font-semibold flex items-center gap-1.5">
                      {result.threatIntelligence.isKnownThreat ? (
                        <>
                          <ShieldAlert className="h-4 w-4 text-red-400" />
                          <span>Threat Intelligence Alert: {result.threatIntelligence.matchType || "Known Predatory IoC Match"}</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4 text-emerald-400" />
                          <span>Threat Intelligence & Syndicate Cross-Check: Clean</span>
                        </>
                      )}
                    </p>
                    <Badge variant={result.threatIntelligence.isKnownThreat ? "destructive" : "brand"} className="text-[10px] font-mono">
                      {result.threatIntelligence.isKnownThreat ? "ACTIVE THREAT DETECTED" : "NO KNOWN IOC RECORD"}
                    </Badge>
                  </div>
                  {result.threatIntelligence.findings && result.threatIntelligence.findings.length > 0 && (
                    <ul className="space-y-1 text-xs pt-1">
                      {result.threatIntelligence.findings.map((f: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="font-bold">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {result.threatIntelligence.sources && result.threatIntelligence.sources.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] text-muted-foreground">
                      <span className="font-mono">Authoritative Sources Queried:</span>
                      {result.threatIntelligence.sources.map((s: string, idx: number) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-background/50 border border-border/40 text-foreground font-mono text-[10px]">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Dangerous Permissions Identified */}
              {result.dangerPermissions && result.dangerPermissions.length > 0 && (
                <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-wider text-destructive font-semibold">
                    Dangerous / Intrusive Permissions Flagged:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.dangerPermissions.map((perm: string, i: number) => (
                      <Badge key={i} variant="destructive" className="text-xs py-0.5 px-2 font-mono">
                        ⚠️ {perm}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground pt-1">
                    RBI Digital Lending Directions strictly prohibit digital lending apps from accessing mobile phonebooks, SMS, and photo storage.
                  </p>
                </div>
              )}

              {/* Key Findings */}
              {result.keyFindings && result.keyFindings.length > 0 && (
                <div className="p-4 rounded-xl bg-card border border-border/60 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-semibold">
                    Security Findings:
                  </p>
                  <ul className="space-y-1.5 text-xs text-foreground">
                    {result.keyFindings.map((finding: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-brand font-bold">•</span>
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Regulatory Disclaimer */}
              <div className="p-3.5 rounded-xl bg-background/40 border border-border/40 text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">Notice:</span> {result.staticAnalysisDisclaimer || "Static analysis inspects declared manifest attributes and bytecode signatures. It does not replace live device sandbox instrumentation."}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

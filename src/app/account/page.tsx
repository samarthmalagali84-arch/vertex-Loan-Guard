"use client";

import React, { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  User,
  ShieldCheck,
  History,
  FileText,
  Trash2,
  Download,
  AlertTriangle,
  Lock,
  MessageSquareWarning,
  FileCode2,
  GraduationCap,
  Wallet,
  Loader2,
  CheckCircle2
} from "lucide-react";
import Link from "next/link";

export default function AccountPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAccountData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/account/summary");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load account activity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccountData();
  }, []);

  const handleDeleteAll = async () => {
    if (!confirm("Are you sure you want to permanently erase all your stored security scans, fraud reports, and loan applications? This cannot be undone.")) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account/data", { method: "DELETE" });
      if (res.ok) {
        setDeleteSuccess(true);
        fetchAccountData();
        setTimeout(() => setDeleteSuccess(false), 3000);
      }
    } catch {
      alert("Failed to delete user data.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
        <div>
          <Badge variant="brand" className="mb-2 px-3 py-1 text-xs">
            <Lock className="h-3.5 w-3.5 mr-1" />
            LOCAL SOVEREIGN STORAGE & AUDIT
          </Badge>
          <h1
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground"
            style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
          >
            My Account & <span className="text-brand">Security Records</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            Review previous security assessments, fraud dossiers, and loan enquiries saved locally in your sandboxed SQLite database.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDeleteAll}
            disabled={deleting || !data?.stats?.totalActivities}
            className="rounded-full text-xs gap-1.5 font-semibold"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{deleting ? "Purging..." : "Purge My Stored Records"}</span>
          </Button>
        </div>
      </div>

      {deleteSuccess && (
        <div className="p-4 rounded-xl bg-brand/10 border border-brand/30 text-xs text-brand flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>All your local scans, reports, and applications have been permanently wiped from the database.</span>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
          <span className="text-xs text-muted-foreground">Loading activity history from local database...</span>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "App Scans", count: data?.stats?.totalScans || 0, icon: ShieldCheck },
              { label: "Message Scans", count: data?.stats?.totalMessageScans || 0, icon: MessageSquareWarning },
              { label: "APK Audits", count: data?.stats?.totalApkScans || 0, icon: FileCode2 },
              { label: "Call Checks", count: data?.stats?.totalCallChecks || 0, icon: History },
              { label: "Fraud Dossiers", count: data?.stats?.totalReports || 0, icon: FileText },
              { label: "Loan Enquiries", count: data?.stats?.totalApplications || 0, icon: Wallet }
            ].map((stat, i) => {
              const Icon = stat.icon;
              return (
                <Card key={i} className="border-border/60 bg-card/60 backdrop-blur-md">
                  <CardContent className="p-4 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between text-muted-foreground mb-2">
                      <span className="text-[11px] font-semibold">{stat.label}</span>
                      <Icon className="h-4 w-4 text-brand" />
                    </div>
                    <span className="text-2xl font-bold text-foreground">{stat.count}</span>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Activity Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Scans Column */}
            <Card className="border-border/60 bg-card/60 backdrop-blur-md">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-brand" />
                    <span>Recent Loan App Scans</span>
                  </span>
                  <Link href="/scan" className="text-xs text-brand hover:underline font-normal">
                    New Scan →
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                {data?.recentActivity?.scans?.length > 0 ? (
                  <div className="space-y-2">
                    {data.recentActivity.scans.map((s: any) => (
                      <div key={s.id} className="p-3 rounded-xl bg-background/50 border border-border/50 text-xs flex items-center justify-between">
                        <div>
                          <span className="font-bold text-foreground block">{s.app_name}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {new Date(s.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-right">
                          <Badge variant={s.risk_score > 60 ? "destructive" : "brand"} className="text-[10px]">
                            SCORE {s.risk_score}/100
                          </Badge>
                          <span className="text-[10px] text-muted-foreground block mt-0.5">{s.verification_status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No loan applications scanned yet.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Loan Applications Column */}
            <Card className="border-border/60 bg-card/60 backdrop-blur-md">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-brand" />
                    <span>Saved Loan Applications & Enquiries</span>
                  </span>
                  <Link href="/students" className="text-xs text-brand hover:underline font-normal">
                    Apply →
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                {data?.recentActivity?.applications?.length > 0 ? (
                  <div className="space-y-2">
                    {data.recentActivity.applications.map((app: any) => (
                      <div key={app.application_id} className="p-3 rounded-xl bg-background/50 border border-border/50 text-xs flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-foreground">{app.applicant_name}</span>
                            <Badge variant="outline" className="text-[9px] text-brand border-brand/40">
                              {app.loan_type}
                            </Badge>
                          </div>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            ID: {app.application_id} • {new Date(app.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-foreground block">
                            ₹{Number(app.requested_amount).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-brand">{app.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No saved loan applications on record.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Fraud Reports Column */}
            <Card className="border-border/60 bg-card/60 backdrop-blur-md">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-brand" />
                    <span>Prepared Fraud & Harassment Dossiers</span>
                  </span>
                  <Link href="/report" className="text-xs text-brand hover:underline font-normal">
                    Report Incident →
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                {data?.recentActivity?.reports?.length > 0 ? (
                  <div className="space-y-2">
                    {data.recentActivity.reports.map((rep: any) => (
                      <div key={rep.id} className="p-3 rounded-xl bg-background/50 border border-border/50 text-xs flex items-center justify-between">
                        <div>
                          <span className="font-bold text-foreground block">{rep.target_name}</span>
                          <span className="text-[10px] text-muted-foreground">Category: {rep.category}</span>
                        </div>
                        <div className="text-right">
                          <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-300">
                            {rep.id}
                          </Badge>
                          <span className="text-[10px] text-brand block mt-0.5">{rep.official_portal}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No fraud dossiers compiled yet.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Message & APK Scans Column */}
            <Card className="border-border/60 bg-card/60 backdrop-blur-md">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <MessageSquareWarning className="h-4 w-4 text-brand" />
                    <span>Recent Threat & Message Audits</span>
                  </span>
                  <Link href="/scan" className="text-xs text-brand hover:underline font-normal">
                    Audit Text →
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                {data?.recentActivity?.messages?.length > 0 ? (
                  <div className="space-y-2">
                    {data.recentActivity.messages.map((m: any) => (
                      <div key={m.id} className="p-3 rounded-xl bg-background/50 border border-border/50 text-xs flex items-center justify-between">
                        <div>
                          <span className="font-bold text-foreground block">{m.classification}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            Channel: {m.channel} • {new Date(m.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <Badge variant={m.risk_score > 60 ? "destructive" : "brand"} className="text-[10px]">
                          SCORE {m.risk_score}/100
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No message threats audited yet.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Privacy Box */}
          <div className="p-4 rounded-2xl border border-border/60 bg-muted/20 text-xs text-muted-foreground space-y-2">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-brand" /> Privacy & Local Data Sovereignty
            </span>
            <p className="leading-relaxed">
              {data?.privacyNotice || "VERTEX stores all enquiries and scans locally on your computer in an isolated SQLite database. No private data is sold, monetized, or shared with third-party advertisers."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  GraduationCap,
  Wallet,
  ShieldCheck,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  Loader2,
  FileText,
  User,
  LogOut,
  AlertCircle
} from "lucide-react";

interface StudentApp {
  applicationId: string;
  applicantName: string;
  requestedAmount: number;
  college: string;
  courseName: string;
  semester?: string;
  purpose?: string;
  partnerName?: string;
  actualLender?: string;
  eligibilityScore?: number;
  status: string;
  createdAt: string;
}

interface PersonalApp {
  applicationId: string;
  applicantName: string;
  requestedAmount: number;
  monthlyIncome: number;
  tenureMonths: number;
  purpose?: string;
  partnerName?: string;
  actualLender?: string;
  debtToIncomeRatio?: number;
  affordabilityBand?: string;
  status: string;
  createdAt: string;
}

export default function MyApplicationsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [studentApps, setStudentApps] = useState<StudentApp[]>([]);
  const [personalApps, setPersonalApps] = useState<PersonalApp[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("vertex_auth_token");
    if (!token) {
      router.push("/login");
      return;
    }

    const fetchApplications = async () => {
      try {
        const res = await fetch("/api/loans/my-applications", {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        if (res.status === 401) {
          localStorage.removeItem("vertex_auth_token");
          localStorage.removeItem("vertex_user");
          router.push("/login");
          return;
        }

        if (!res.ok) {
          throw new Error(`Failed to load applications (status: ${res.status})`);
        }

        const data = await res.json();
        setUser(data.user);
        setStudentApps(data.studentApplications || []);
        setPersonalApps(data.personalApplications || []);
      } catch (err: any) {
        setError(err.message || "Failed to load applications.");
      } finally {
        setLoading(false);
      }
    };

    fetchApplications();
  }, [router]);

  const handleLogout = async () => {
    const token = localStorage.getItem("vertex_auth_token");
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {}
    }
    localStorage.removeItem("vertex_auth_token");
    localStorage.removeItem("vertex_user");
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
        <p className="text-sm font-mono text-muted-foreground">Loading your submitted applications...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Top Banner with User Greeting & Logout */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-card/80 border border-border/70 backdrop-blur-xl shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-brand/10 border border-brand/30 flex items-center justify-center">
            <User className="h-6 w-6 text-brand" />
          </div>
          <div>
            <h1
              className="text-2xl font-bold text-foreground"
              style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
            >
              My Applications Dashboard
            </h1>
            <p className="text-xs text-muted-foreground">
              Logged in as <span className="font-semibold text-foreground">{user?.email}</span> ({user?.name || "Verified Borrower"})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/scan">
            <Button variant="outline" size="sm" className="rounded-xl text-xs gap-1.5 border-border/60">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" />
              <span>Scan New App</span>
            </Button>
          </Link>
          <Button
            onClick={handleLogout}
            variant="destructive"
            size="sm"
            className="rounded-xl text-xs gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SECTION 1: Student Loan Applications */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-brand" />
            <h2 className="text-xl font-bold text-foreground">
              Student Loan Applications
            </h2>
            <Badge variant="secondary" className="text-xs font-mono">
              {studentApps.length} Recorded
            </Badge>
          </div>
          <Link href="/students">
            <Button variant="ghost" size="sm" className="text-xs text-brand hover:underline gap-1">
              <span>Submit New Student Enquiry</span>
              <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </div>

        {studentApps.length === 0 ? (
          <Card className="border border-border/50 bg-card/40 rounded-2xl p-8 text-center space-y-3">
            <GraduationCap className="h-10 w-10 text-muted-foreground/60 mx-auto" />
            <p className="text-sm font-semibold text-foreground">No student loan enquiries submitted yet.</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Compare institutional education financing options with zero hidden fees and pre-vetted banking consortiums.
            </p>
            <Link href="/students" className="inline-block pt-2">
              <Button variant="brand" size="sm" className="rounded-xl font-semibold">
                Apply for Student Assistance
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {studentApps.map((app) => (
              <Card key={app.applicationId} className="border border-border/70 bg-card/80 rounded-2xl shadow-md p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-border/40 pb-3">
                  <div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">Reference ID</span>
                    <p className="font-mono text-xs font-bold text-foreground">{app.applicationId}</p>
                    <p className="text-sm font-bold text-foreground mt-1">{app.courseName}</p>
                    <p className="text-xs text-muted-foreground">{app.college}</p>
                  </div>
                  <Badge variant="brand" className="font-mono text-[11px] py-0.5 px-2.5">
                    {app.status || "Enquiry Submitted"}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">Requested Amount</span>
                    <p className="font-bold text-base text-foreground mt-0.5">
                      ₹{app.requestedAmount?.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">Submission Date</span>
                    <p className="text-foreground mt-0.5 flex items-center gap-1 text-[11px]">
                      <Calendar className="h-3 w-3 text-muted-foreground" />
                      {new Date(app.createdAt).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric"
                      })}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-background/50 border border-border/40 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground">Partner Option:</span>
                    <span className="font-semibold text-foreground">{app.partnerName || "Verified Consortium"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground">Regulated Balance-Sheet Lender:</span>
                    <span className="font-semibold text-brand text-[11px]">{app.actualLender || "Scheduled Commercial Bank"}</span>
                  </div>
                  {app.eligibilityScore ? (
                    <div className="flex items-center justify-between pt-1 border-t border-border/30">
                      <span className="text-[11px] text-muted-foreground">Eligibility Assessment:</span>
                      <span className="font-mono font-bold text-foreground">{app.eligibilityScore}/100</span>
                    </div>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: Personal Loan Applications */}
      <div className="space-y-4 pt-6 border-t border-border/40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-brand" />
            <h2 className="text-xl font-bold text-foreground">
              Personal Loan Applications
            </h2>
            <Badge variant="secondary" className="text-xs font-mono">
              {personalApps.length} Recorded
            </Badge>
          </div>
          <Link href="/personal-loans">
            <Button variant="ghost" size="sm" className="text-xs text-brand hover:underline gap-1">
              <span>Submit Personal Loan Enquiry</span>
              <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </div>

        {personalApps.length === 0 ? (
          <Card className="border border-border/50 bg-card/40 rounded-2xl p-8 text-center space-y-3">
            <Wallet className="h-10 w-10 text-muted-foreground/60 mx-auto" />
            <p className="text-sm font-semibold text-foreground">No personal loan enquiries submitted yet.</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Check repayment affordability (DTI analysis) and explore legitimate RBI-regulated loan partners.
            </p>
            <Link href="/personal-loans" className="inline-block pt-2">
              <Button variant="brand" size="sm" className="rounded-xl font-semibold">
                Explore Personal Loans
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {personalApps.map((app) => (
              <Card key={app.applicationId} className="border border-border/70 bg-card/80 rounded-2xl shadow-md p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-border/40 pb-3">
                  <div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">Reference ID</span>
                    <p className="font-mono text-xs font-bold text-foreground">{app.applicationId}</p>
                    <p className="text-sm font-bold text-foreground mt-1">Applicant: {app.applicantName}</p>
                    <p className="text-xs text-muted-foreground">Tenure: {app.tenureMonths} Months</p>
                  </div>
                  <Badge variant="brand" className="font-mono text-[11px] py-0.5 px-2.5">
                    {app.status || "Enquiry Submitted"}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">Requested Amount</span>
                    <p className="font-bold text-base text-foreground mt-0.5">
                      ₹{app.requestedAmount?.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">Submission Date</span>
                    <p className="text-foreground mt-0.5 flex items-center gap-1 text-[11px]">
                      <Calendar className="h-3 w-3 text-muted-foreground" />
                      {new Date(app.createdAt).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric"
                      })}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-background/50 border border-border/40 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground">Partner Platform:</span>
                    <span className="font-semibold text-foreground">{app.partnerName || "Verified NBFC"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-muted-foreground">Regulated Balance-Sheet Lender:</span>
                    <span className="font-semibold text-brand text-[11px]">{app.actualLender || "RBI Regulated NBFC"}</span>
                  </div>
                  {app.affordabilityBand ? (
                    <div className="flex items-center justify-between pt-1 border-t border-border/30">
                      <span className="text-[11px] text-muted-foreground">Affordability Status:</span>
                      <span className="font-semibold text-foreground text-[11px]">{app.affordabilityBand}</span>
                    </div>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

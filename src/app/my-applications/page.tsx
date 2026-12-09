"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAuthToken, getAuthHeaders, clearAuthSession } from "@/lib/auth-client";
import { GraduationCap, Wallet, Loader2, ArrowRight, AlertCircle } from "lucide-react";

export default function MyApplicationsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [studentApps, setStudentApps] = useState<any[]>([]);
  const [personalApps, setPersonalApps] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push("/login");
      return;
    }

    fetch("/api/loans/my-applications", { headers: getAuthHeaders() })
      .then(async (res) => {
        if (res.status === 401) {
          clearAuthSession();
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setStudentApps(data.studentApplications || []);
        setPersonalApps(data.personalApplications || []);
      })
      .catch((err) => setError(err.message || "Unable to fetch loan activity."))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-purple-400" />
      </div>
    );
  }

  const totalCount = studentApps.length + personalApps.length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-4 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <Badge variant="brand" className="mb-1.5 sm:mb-2">MY LOAN ACTIVITY</Badge>
          <h1 className="text-[24px] sm:text-4xl font-extrabold text-white leading-tight">
            Saved Loan <span className="bb-purple-text">Enquiries</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button asChild variant="outline" className="flex-1 sm:flex-none rounded-xl">
            <Link href="/account">Back to My Account</Link>
          </Button>
          <Button asChild className="flex-1 sm:flex-none rounded-xl">
            <Link href="/borrow-loans" className="gap-1.5">
              <span>Explore Loans</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 sm:p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {totalCount === 0 ? (
        <Card className="p-6 sm:p-10 text-center space-y-2.5 sm:space-y-3">
          <p className="text-sm sm:text-base font-semibold text-white">No loan activity yet.</p>
          <p className="text-xs text-purple-200/75">
            Run an indicative Student or Personal Loan check to see saved enquiries here.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <Card className="p-3.5 sm:p-6 space-y-3 sm:space-y-4">
            <h2 className="text-[16px] sm:text-lg font-bold text-white flex items-center gap-2">
              <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 text-purple-300 shrink-0" />
              <span>Student Loan Enquiries ({studentApps.length})</span>
            </h2>
            {studentApps.length === 0 ? (
              <p className="text-xs text-purple-200/70">No student loan enquiries saved yet.</p>
            ) : (
              studentApps.map((app) => (
                <div
                  key={app.applicationId}
                  className="p-3 sm:p-4 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{app.courseName}</p>
                    <p className="text-purple-200/75 truncate">{app.college}</p>
                    <p className="text-purple-300/70">{app.applicationId}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-white">
                      ₹{Number(app.requestedAmount || 0).toLocaleString("en-IN")}
                    </p>
                    <Badge variant="brand" className="mt-1 text-[10px]">
                      {app.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card className="p-3.5 sm:p-6 space-y-3 sm:space-y-4">
            <h2 className="text-[16px] sm:text-lg font-bold text-white flex items-center gap-2">
              <Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-purple-300 shrink-0" />
              <span>Personal Loan Enquiries ({personalApps.length})</span>
            </h2>
            {personalApps.length === 0 ? (
              <p className="text-xs text-purple-200/70">No personal loan enquiries saved yet.</p>
            ) : (
              personalApps.map((app) => (
                <div
                  key={app.applicationId}
                  className="p-3 sm:p-4 rounded-xl bg-[#0a0616]/80 border border-purple-500/20 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">
                      {app.purpose?.replace(/_/g, " ") || "Personal Loan"}
                    </p>
                    <p className="text-purple-200/75 truncate">
                      {app.actualLender || app.partnerName} • {app.tenureMonths} months
                    </p>
                    <p className="text-purple-300/70">{app.applicationId}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-white">
                      ₹{Number(app.requestedAmount || 0).toLocaleString("en-IN")}
                    </p>
                    <Badge variant="brand" className="mt-1 text-[10px]">
                      {app.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

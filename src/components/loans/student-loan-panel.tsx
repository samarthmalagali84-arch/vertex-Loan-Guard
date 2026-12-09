"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { getAuthHeaders, getStoredUser } from "@/lib/auth-client";
import {
  GraduationCap,
  ShieldCheck,
  Scale,
  Building,
  CheckCircle2,
  ExternalLink,
  Loader2,
  AlertCircle,
} from "lucide-react";

export function StudentLoanPanel() {
  const user = typeof window !== "undefined" ? getStoredUser() : null;

  const [formData, setFormData] = useState({
    applicantName: user?.fullName || "",
    age: user?.age ? String(user.age) : "20",
    collegeName: "",
    courseName: "",
    currentYear: "2",
    semester: "3",
    requestedAmount: "150000",
    purpose: "TUITION_FEES",
    existingObligations: "0",
    consent: true,
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.applicantName.trim() ||
      !formData.collegeName.trim() ||
      !formData.courseName.trim() ||
      !formData.requestedAmount
    ) {
      setError("Enter full name, college name, course name, and required loan amount.");
      return;
    }
    if (!formData.consent) {
      setError("Please confirm the privacy consent checkbox before continuing.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/loans/student-apply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(formData),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Service returned HTTP ${res.status}`);
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Unable to evaluate student loan options.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8">
      {/* Intake Form */}
      <div className="lg:col-span-5 space-y-3.5 sm:space-y-5 min-w-0">
        <Card className="p-3.5 sm:p-6">
          <CardHeader className="p-0 pb-3 sm:pb-4 border-b border-purple-500/20">
            <CardTitle className="text-[16px] sm:text-lg font-bold flex items-center gap-2 text-white">
              <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 text-purple-300 shrink-0" />
              <span>Student Loan Eligibility Check</span>
            </CardTitle>
            <p className="text-[11.5px] sm:text-xs text-purple-200/75 mt-1 leading-snug sm:leading-relaxed">
              Explore verified education loan options based on indicative criteria. Your details are kept private and never shared externally without consent.
            </p>
          </CardHeader>

          <CardContent className="p-0 pt-3.5 sm:pt-5">
            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <div className="col-span-2 space-y-1">
                  <label className="font-semibold text-purple-200">Full Name *</label>
                  <Input
                    required
                    value={formData.applicantName}
                    onChange={(e) =>
                      setFormData({ ...formData, applicantName: e.target.value })
                    }
                    placeholder="e.g. Rahul Sharma"
                  />
                </div>
                <div className="col-span-1 space-y-1">
                  <label className="font-semibold text-purple-200">Age</label>
                  <Input
                    type="number"
                    min={16}
                    max={60}
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-purple-200">College / University Name *</label>
                <Input
                  required
                  value={formData.collegeName}
                  onChange={(e) =>
                    setFormData({ ...formData, collegeName: e.target.value })
                  }
                  placeholder="e.g. National Institute of Technology"
                />
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Course *</label>
                  <Input
                    required
                    value={formData.courseName}
                    onChange={(e) =>
                      setFormData({ ...formData, courseName: e.target.value })
                    }
                    placeholder="e.g. B.Tech / MBA / MBBS"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Current Year / Semester</label>
                  <select
                    value={formData.currentYear}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        currentYear: e.target.value,
                        semester: String(Number(e.target.value) * 2 - 1 || 1),
                      })
                    }
                    className="flex h-11 w-full rounded-xl border border-purple-500/30 bg-[#0d081a]/90 px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="1">1st Year (Sem 1–2)</option>
                    <option value="2">2nd Year (Sem 3–4)</option>
                    <option value="3">3rd Year (Sem 5–6)</option>
                    <option value="4">4th Year (Sem 7–8)</option>
                    <option value="PG">Postgraduate Program</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Study Purpose</label>
                  <select
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                    className="flex h-11 w-full rounded-xl border border-purple-500/30 bg-[#0d081a]/90 px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="TUITION_FEES">College / Tuition Fees</option>
                    <option value="HIGHER_STUDIES">Higher Studies</option>
                    <option value="HOSTEL_LIVING">Living &amp; Hostel Expenses</option>
                    <option value="STUDY_EQUIPMENT">Equipment &amp; Books</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Required Amount (₹) *</label>
                  <Input
                    type="number"
                    min={5000}
                    required
                    value={formData.requestedAmount}
                    onChange={(e) =>
                      setFormData({ ...formData, requestedAmount: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-purple-200">
                  Existing Loan EMI / Balance (₹, Optional)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={formData.existingObligations}
                  onChange={(e) =>
                    setFormData({ ...formData, existingObligations: e.target.value })
                  }
                  placeholder="0 if none"
                />
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.consent}
                  onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
                  className="mt-0.5 rounded border-purple-400 bg-[#0d081a] text-purple-500"
                />
                <span className="text-[11px] text-purple-200/75 leading-relaxed">
                  Save this indicative check to my BorrowBeacon activity. My details will never be submitted to any external lender without my explicit action on their official portal.
                </span>
              </label>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200"
                >
                  {error}
                </div>
              )}

              <Button type="submit" disabled={loading} size="lg" className="w-full rounded-xl gap-2">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Checking Education Options...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>Check Indicative Eligibility</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="bb-glass rounded-2xl p-4 text-xs text-purple-100/80 space-y-2">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <Scale className="h-4 w-4" />
            <span>Important Student Borrowing Safeguard</span>
          </div>
          <p className="leading-relaxed">
            Eligibility shown here is indicative only—BorrowBeacon does not approve loans or guarantee rates. Final eligibility and interest rates are determined strictly by the regulated lender.
          </p>
        </div>
      </div>

      {/* Results Column */}
      <div className="lg:col-span-7">
        {result ? (
          <div className="space-y-5">
            <div className="bb-glass rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 border border-purple-400/40">
              <div>
                <Badge variant="brand" className="mb-2 text-[10px]">
                  INDICATIVE CHECK ONLY • NOT AN APPROVAL
                </Badge>
                <h3 className="text-xl font-bold text-white">
                  {result.applicantName} — {result.courseName}
                </h3>
                <p className="text-xs text-purple-200/75">{result.institutionName}</p>
              </div>
              <div className="text-right">
                <span className="text-[11px] uppercase text-purple-300 block">
                  Indicative Match Score
                </span>
                <span className="text-3xl font-extrabold bb-purple-text">
                  {result.eligibilityScore}/100
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Building className="h-4 w-4 text-purple-300" />
                <span>Verified Education Loan Providers</span>
              </h4>

              {(result.suitableLenders || []).map((lender: any) => (
                <Card key={lender.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-purple-500/20">
                    <div>
                      <h5 className="text-base font-bold text-white">{lender.partnerName}</h5>
                      <p className="text-xs text-purple-200/75">
                        Regulated Lender: <strong className="text-white">{lender.actualLender}</strong>
                      </p>
                    </div>
                    <Badge variant="brand">{lender.regulatoryStatus}</Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                      <span className="text-purple-300/75 block text-[10px]">Listed Range</span>
                      <span className="font-semibold text-white">{lender.amountRange}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                      <span className="text-purple-300/75 block text-[10px]">Indicative APR</span>
                      <span className="font-semibold text-purple-200">{lender.aprRange}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                      <span className="text-purple-300/75 block text-[10px]">Tenure</span>
                      <span className="font-semibold text-white">{lender.tenureRange}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                      <span className="text-purple-300/75 block text-[10px]">Fee Info</span>
                      <span className="font-semibold text-white">{lender.processingFee}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-purple-200/75 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Apply directly on the official portal—no data sent automatically.</span>
                    </div>
                    {lender.officialPortalUrl && (
                      <a
                        href={lender.officialPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bb-purple-cta text-white"
                      >
                        <span>Official Application Portal</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            {result.disclaimer && (
              <div className="p-4 rounded-xl bg-purple-950/35 border border-purple-500/25 text-xs text-purple-100/80 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{result.disclaimer}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="h-full min-h-[190px] sm:min-h-[380px] bb-glass rounded-2xl p-5 sm:p-8 flex flex-col items-center justify-center text-center space-y-2.5 sm:space-y-3 border-dashed">
            <GraduationCap className="h-9 w-9 sm:h-12 sm:w-12 text-purple-300/70" />
            <h3 className="text-[15px] sm:text-lg font-bold text-white">Student Eligibility Preview</h3>
            <p className="text-xs text-purple-200/75 max-w-md leading-relaxed">
              Fill out the student loan form to review indicative suitability and official regulated education loan portals.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

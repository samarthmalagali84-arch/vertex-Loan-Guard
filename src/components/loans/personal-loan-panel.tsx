"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { getAuthHeaders, getStoredUser } from "@/lib/auth-client";
import {
  Wallet,
  Calculator,
  Building,
  ExternalLink,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

export function PersonalLoanPanel() {
  const user = typeof window !== "undefined" ? getStoredUser() : null;

  const [formData, setFormData] = useState({
    applicantName: user?.fullName || "",
    age: user?.age ? String(user.age) : "28",
    employmentType: "SALARIED",
    monthlyIncome: "45000",
    purpose: "EMERGENCY_EXPENSE",
    requestedAmount: "150000",
    tenureMonths: "24",
    creditScore: "",
    consent: true,
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.applicantName.trim() || !formData.monthlyIncome || !formData.requestedAmount) {
      setError("Enter full name, monthly income, and required loan amount.");
      return;
    }
    if (!formData.consent) {
      setError("Please confirm privacy consent before running the check.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/loans/personal-apply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          ...formData,
          creditScore: formData.creditScore.trim() ? Number(formData.creditScore) : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Service returned HTTP ${res.status}`);
      }
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Unable to calculate personal loan affordability.");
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
              <Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-purple-300 shrink-0" />
              <span>Personal Loan Affordability &amp; Check</span>
            </CardTitle>
            <p className="text-[11.5px] sm:text-xs text-purple-200/75 mt-1 leading-snug sm:leading-relaxed">
              Review indicative EMI affordability and regulated lenders. Your personal details stay private and are never sent without consent.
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
                    placeholder="e.g. Priya Nair"
                  />
                </div>
                <div className="col-span-1 space-y-1">
                  <label className="font-semibold text-purple-200">Age</label>
                  <Input
                    type="number"
                    min={18}
                    max={75}
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Employment Status</label>
                  <select
                    value={formData.employmentType}
                    onChange={(e) =>
                      setFormData({ ...formData, employmentType: e.target.value })
                    }
                    className="flex h-11 w-full rounded-xl border border-purple-500/30 bg-[#0d081a]/90 px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="SALARIED">Salaried Employee</option>
                    <option value="SELF_EMPLOYED">Self-Employed / Freelancer</option>
                    <option value="BUSINESS_OWNER">Business Owner</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Monthly Income (₹) *</label>
                  <Input
                    type="number"
                    min={5000}
                    required
                    value={formData.monthlyIncome}
                    onChange={(e) =>
                      setFormData({ ...formData, monthlyIncome: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Loan Requirement</label>
                  <select
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                    className="flex h-11 w-full rounded-xl border border-purple-500/30 bg-[#0d081a]/90 px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="EMERGENCY_EXPENSE">Emergency Expenses</option>
                    <option value="MEDICAL_EMERGENCY">Medical Expenses</option>
                    <option value="PERSONAL_REQUIREMENT">Personal Requirements</option>
                    <option value="DEBT_CONSOLIDATION">Debt Consolidation</option>
                    <option value="OTHER">Other Eligible Need</option>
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

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 sm:gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">Preferred Tenure</label>
                  <select
                    value={formData.tenureMonths}
                    onChange={(e) =>
                      setFormData({ ...formData, tenureMonths: e.target.value })
                    }
                    className="flex h-11 w-full rounded-xl border border-purple-500/30 bg-[#0d081a]/90 px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="6">6 Months</option>
                    <option value="12">12 Months</option>
                    <option value="24">24 Months</option>
                    <option value="36">36 Months</option>
                    <option value="48">48 Months</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-purple-200">
                    Credit Score (Optional)
                  </label>
                  <Input
                    type="number"
                    min={300}
                    max={900}
                    value={formData.creditScore}
                    onChange={(e) =>
                      setFormData({ ...formData, creditScore: e.target.value })
                    }
                    placeholder="Optional (300–900)"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.consent}
                  onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
                  className="mt-0.5 rounded border-purple-400 bg-[#0d081a] text-purple-500"
                />
                <span className="text-[11px] text-purple-200/75 leading-relaxed">
                  I understand this calculation is indicative only and BorrowBeacon will never forward my personal details to third-party lenders without consent.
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
                    <span>Calculating Indicative Options...</span>
                  </>
                ) : (
                  <>
                    <Calculator className="h-4 w-4" />
                    <span>Check Affordability &amp; Lenders</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="bb-glass rounded-2xl p-4 text-xs text-purple-100/80 space-y-2">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            <span>Indicative Estimate Notice</span>
          </div>
          <p className="leading-relaxed">
            Loan approval is never guaranteed, and actual APRs depend strictly on the regulated lender&apos;s underwriting and your written Key Fact Statement (KFS).
          </p>
        </div>
      </div>

      {/* Results Column */}
      <div className="lg:col-span-7">
        {result ? (
          <div className="space-y-5">
            <div className="bb-glass rounded-2xl p-6 space-y-4 border border-purple-400/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-300">
                  Indicative Affordability Summary
                </span>
                <Badge
                  variant={
                    result.affordabilityBand === "HEALTHY"
                      ? "brand"
                      : result.affordabilityBand === "MODERATE"
                      ? "gold"
                      : "destructive"
                  }
                >
                  Debt-to-Income: {result.debtToIncomeRatioPct}% ({result.affordabilityBand})
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                  <span className="text-purple-300/75 block text-[10px]">Requested Amount</span>
                  <span className="text-base font-bold text-white">
                    ₹{result.requestedAmount.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                  <span className="text-purple-300/75 block text-[10px]">Est. Monthly EMI</span>
                  <span className="text-base font-bold text-purple-300">
                    ₹{result.estimatedMonthlyEmi.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                  <span className="text-purple-300/75 block text-[10px]">Tenure</span>
                  <span className="text-base font-bold text-white">
                    {result.tenureMonths} Months
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                  <span className="text-purple-300/75 block text-[10px]">Benchmark Interest</span>
                  <span className="text-base font-bold text-amber-300">
                    ₹{result.totalInterestPayable.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <p className="text-xs text-purple-100/90 leading-relaxed">
                {result.affordabilityMessage}
              </p>
            </div>

            <div className="space-y-4">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Building className="h-4 w-4 text-purple-300" />
                <span>Listed Regulated Personal Loan Providers</span>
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
                      <span className="text-purple-300/75 block text-[10px]">Listed Limits</span>
                      <span className="font-semibold text-white">{lender.amountRange}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0a0616]/80 border border-purple-500/20">
                      <span className="text-purple-300/75 block text-[10px]">Listed APR Range</span>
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

                  <div className="flex justify-end">
                    <a
                      href={`/lenders?q=${encodeURIComponent(lender.actualLender || lender.partnerName)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bb-glass hover:border-purple-400/60 text-purple-100 hover:text-white"
                    >
                      <span>View Lender Directory Details</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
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
            <Calculator className="h-9 w-9 sm:h-12 sm:w-12 text-purple-300/70" />
            <h3 className="text-[15px] sm:text-lg font-bold text-white">Personal Loan Affordability Preview</h3>
            <p className="text-xs text-purple-200/75 max-w-md leading-relaxed">
              Submit the form to review indicative EMI ratios and listed regulated lenders before deciding whether to apply.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Wallet,
  ShieldCheck,
  Calculator,
  Percent,
  AlertTriangle,
  Building,
  CheckCircle2,
  ExternalLink,
  Loader2,
  HelpCircle,
  Clock
} from "lucide-react";

export default function PersonalLoansPage() {
  const [formData, setFormData] = useState({
    applicantName: "",
    email: "",
    phone: "",
    monthlyIncome: "45000",
    employmentType: "SALARIED",
    existingObligations: "5000",
    requestedAmount: "150000",
    tenureMonths: "24",
    purpose: "MEDICAL_EMERGENCY"
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.applicantName || !formData.monthlyIncome || !formData.requestedAmount) {
      setError("Please fill in applicant name, monthly income, and requested amount.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/loans/personal-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });

      if (!res.ok) {
        throw new Error(`Service returned HTTP ${res.status}`);
      }

      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message || "Failed to calculate affordability and loan matches.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <Wallet className="h-3.5 w-3.5 mr-1" />
          VERIFIED BORROWER AFFORDABILITY DIRECTORY
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Personal Loan <span className="text-brand">Assistance & Affordability</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Calculate your Debt-to-Income (DTI) ratio, evaluate monthly EMI affordability, and discover transparent loan options from certified RBI-regulated NBFCs and banks.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Form: Income & Loan Requirement */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border/60 bg-card/60 backdrop-blur-md">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Calculator className="h-5 w-5 text-brand" />
                <span>Affordability Intake</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Enter your income and desired loan amount to estimate reducing-balance EMIs and affordability.
              </p>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Applicant Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.applicantName}
                    onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                    placeholder="e.g. Priya Nair"
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Monthly Net Income (₹) *</label>
                    <input
                      type="number"
                      required
                      min={5000}
                      value={formData.monthlyIncome}
                      onChange={(e) => setFormData({ ...formData, monthlyIncome: e.target.value })}
                      placeholder="45000"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Existing Monthly EMIs (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={formData.existingObligations}
                      onChange={(e) => setFormData({ ...formData, existingObligations: e.target.value })}
                      placeholder="5000"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Employment Type</label>
                    <select
                      value={formData.employmentType}
                      onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    >
                      <option value="SALARIED">Salaried (Private / Govt)</option>
                      <option value="SELF_EMPLOYED">Self-Employed Professional</option>
                      <option value="BUSINESS">Business Owner</option>
                      <option value="FREELANCER">Independent Contractor</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Repayment Tenure</label>
                    <select
                      value={formData.tenureMonths}
                      onChange={(e) => setFormData({ ...formData, tenureMonths: e.target.value })}
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    >
                      <option value="6">6 Months</option>
                      <option value="12">12 Months (1 Year)</option>
                      <option value="24">24 Months (2 Years)</option>
                      <option value="36">36 Months (3 Years)</option>
                      <option value="48">48 Months (4 Years)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Required Loan Amount (₹) *</label>
                  <select
                    value={formData.requestedAmount}
                    onChange={(e) => setFormData({ ...formData, requestedAmount: e.target.value })}
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  >
                    <option value="25000">₹25,000 (Small Emergency)</option>
                    <option value="50000">₹50,000</option>
                    <option value="100000">₹1,00,000</option>
                    <option value="200000">₹2,00,000</option>
                    <option value="500000">₹5,00,000</option>
                    <option value="1000000">₹10,00,000+</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Loan Purpose</label>
                  <select
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  >
                    <option value="MEDICAL_EMERGENCY">Medical / Healthcare Emergency</option>
                    <option value="HOME_RENOVATION">Home Improvement</option>
                    <option value="DEBT_CONSOLIDATION">Debt Consolidation (Replace high-interest loans)</option>
                    <option value="WEDDING_FAMILY">Family / Life Event</option>
                    <option value="OTHER">General Personal Use</option>
                  </select>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  variant="brand"
                  disabled={loading}
                  className="w-full rounded-xl py-2.5 font-semibold gap-2 shadow-[0_0_15px_rgba(74,222,128,0.25)]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Computing Affordability & Matching Lenders...</span>
                    </>
                  ) : (
                    <>
                      <Calculator className="h-4 w-4" />
                      <span>Assess Affordability & Compare Lenders</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Golden Rules of Borrowing */}
          <div className="p-4 rounded-xl border border-border/60 bg-muted/20 text-xs space-y-2">
            <span className="font-bold text-foreground block">🛡️ Consumer Safety Axiom</span>
            <p className="text-muted-foreground leading-relaxed">
              VERTEX never recommends a lender simply because it promises "instant approval in 2 minutes." Instant uncollateralized loans from unregulated apps often carry annual percentage rates exceeding 300% and deploy coercive recovery tactics.
            </p>
          </div>
        </div>

        {/* Right Column: Affordability Metrics & Matched Lenders */}
        <div className="lg:col-span-7">
          {result ? (
            <div className="space-y-6">
              {/* Affordability Metrics Banner */}
              <div className="p-5 rounded-2xl border border-border/60 bg-card/60 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold text-muted-foreground">AFFORDABILITY BREAKDOWN</span>
                  <Badge
                    className={
                      result.affordabilityBand === "HEALTHY"
                        ? "bg-brand text-black font-bold"
                        : result.affordabilityBand === "MODERATE"
                        ? "bg-amber-400 text-black font-bold"
                        : "bg-red-500 text-white font-bold"
                    }
                  >
                    DTI RATIO: {result.debtToIncomeRatioPct}% ({result.affordabilityBand})
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-4">
                  <div className="p-3 rounded-xl bg-background/50 border border-border/50">
                    <span className="text-muted-foreground block text-[10px]">Loan Principal</span>
                    <span className="text-base font-bold text-foreground">₹{result.requestedAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-background/50 border border-border/50">
                    <span className="text-muted-foreground block text-[10px]">Estimated Monthly EMI</span>
                    <span className="text-base font-bold text-brand">₹{result.estimatedMonthlyEmi.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-background/50 border border-border/50">
                    <span className="text-muted-foreground block text-[10px]">Tenure</span>
                    <span className="text-base font-bold text-foreground">{result.tenureMonths} Months</span>
                  </div>
                  <div className="p-3 rounded-xl bg-background/50 border border-border/50">
                    <span className="text-muted-foreground block text-[10px]">Total Interest</span>
                    <span className="text-base font-bold text-muted-foreground">₹{result.totalInterestPayable.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <p className="text-xs text-foreground/90 font-medium leading-relaxed">
                  {result.affordabilityMessage}
                </p>
              </div>

              {/* Matched Verified Lenders */}
              <div className="space-y-4">
                <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                  <Building className="h-4 w-4 text-brand" />
                  <span>Verified Regulated Personal Lenders</span>
                </h4>

                {result.suitableLenders.map((lender: any) => (
                  <Card key={lender.id} className="border-border/60 bg-card/60 backdrop-blur-md hover:border-brand/40 transition-all">
                    <CardHeader className="pb-3 border-b border-border/40">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-base font-bold">{lender.partnerName}</CardTitle>
                          <span className="text-xs text-muted-foreground">Actual Balance Sheet Lender: <strong>{lender.actualLender}</strong></span>
                        </div>
                        <Badge variant="brand" className="text-[10px] font-bold">
                          {lender.regulatoryStatus}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-3 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">Loan Limits</span>
                          <span className="font-bold text-foreground">{lender.amountRange}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">APR Range</span>
                          <span className="font-bold text-brand">{lender.aprRange}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">Tenure</span>
                          <span className="font-bold text-foreground">{lender.tenureRange}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">Processing Fee</span>
                          <span className="font-bold text-foreground text-[11px] truncate">{lender.processingFee}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                        <div>
                          <span className="font-bold text-brand block mb-1">Advantages:</span>
                          <ul className="text-muted-foreground space-y-0.5 list-disc pl-4 text-[11px]">
                            {lender.pros.map((p: string, i: number) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <span className="font-bold text-amber-400 block mb-1">Disclosures:</span>
                          <ul className="text-muted-foreground space-y-0.5 list-disc pl-4 text-[11px]">
                            {lender.cons.map((c: string, i: number) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between border-t border-border/40">
                        <span className="text-[11px] text-muted-foreground">
                          Direct digital application with regulated lender.
                        </span>
                        <a
                          href="https://sachet.rbi.org.in"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button variant="outline" size="sm" className="rounded-full text-xs gap-1 border-border/60 hover:border-brand/40">
                            <span>Verify Lender on RBI Registry</span>
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </a>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="text-[11px] text-muted-foreground/75 italic">
                {result.disclaimer}
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[400px] rounded-2xl border border-dashed border-border/60 flex flex-col items-center justify-center p-8 text-center bg-card/20">
              <Wallet className="h-12 w-12 text-muted-foreground/40 mb-3" />
              <h3 className="font-bold text-base text-foreground mb-1">Awaiting Income & Loan Calculation</h3>
              <p className="text-xs text-muted-foreground max-w-sm">
                Enter your monthly salary and requested borrowing on the left to calculate safe EMI thresholds and view vetted NBFC partners.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  GraduationCap,
  ShieldCheck,
  Scale,
  Building,
  CheckCircle2,
  ExternalLink,
  Loader2,
  AlertCircle,
  HelpCircle
} from "lucide-react";

export default function StudentLoanPage() {
  const [formData, setFormData] = useState({
    applicantName: "",
    email: "",
    phone: "",
    collegeName: "",
    university: "",
    courseName: "",
    currentYear: "2",
    educationLevel: "UNDERGRADUATE",
    requestedAmount: "150000",
    purpose: "TUITION_FEES",
    familyIncomeRange: "3_TO_6_LAKH",
    hasInternshipOrJob: false,
    consent: true
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.applicantName || !formData.collegeName || !formData.courseName || !formData.requestedAmount) {
      setError("Please fill in all mandatory fields (Name, College, Course, and Loan Amount).");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/loans/student-apply", {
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
      setError(err.message || "Failed to process student loan eligibility enquiry.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Page Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3 py-1 text-xs">
          <GraduationCap className="h-3.5 w-3.5 mr-1" />
          ETHICAL STUDENT FINANCING DIRECTORY
        </Badge>
        <h1
          className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Student Loan <span className="text-brand">Assistance Hub</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
          Compare verified education loan offers from scheduled banks and registered NBFCs. Safe, transparent financing without predatory traps or illegal contact scraping.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Form Column */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border/60 bg-card/60 backdrop-blur-md">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-brand" />
                <span>Student Eligibility Intake</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Enter your academic and financial criteria to check eligibility against verified lenders.
              </p>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.applicantName}
                    onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="student@univ.edu"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Mobile Phone</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">College / Institution *</label>
                  <input
                    type="text"
                    required
                    value={formData.collegeName}
                    onChange={(e) => setFormData({ ...formData, collegeName: e.target.value })}
                    placeholder="e.g. National Institute of Technology / Delhi University"
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Degree / Course *</label>
                    <input
                      type="text"
                      required
                      value={formData.courseName}
                      onChange={(e) => setFormData({ ...formData, courseName: e.target.value })}
                      placeholder="B.Tech Computer Science"
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">Current Year</label>
                    <select
                      value={formData.currentYear}
                      onChange={(e) => setFormData({ ...formData, currentYear: e.target.value })}
                      className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                    >
                      <option value="1">1st Year (Freshman)</option>
                      <option value="2">2nd Year (Sophomore)</option>
                      <option value="3">3rd Year (Junior)</option>
                      <option value="4">4th Year (Senior)</option>
                      <option value="PG">Postgraduate</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Requested Loan Amount (₹) *</label>
                  <select
                    value={formData.requestedAmount}
                    onChange={(e) => setFormData({ ...formData, requestedAmount: e.target.value })}
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  >
                    <option value="50000">₹50,000 (Semester Books & Supplies)</option>
                    <option value="150000">₹1,50,000 (Annual Tuition)</option>
                    <option value="400000">₹4,00,000 (Subsidized Priority Tier)</option>
                    <option value="750000">₹7,50,000 (No Collateral Threshold)</option>
                    <option value="1500000">₹15,00,000+ (Higher Professional Degree)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Annual Family Income Range</label>
                  <select
                    value={formData.familyIncomeRange}
                    onChange={(e) => setFormData({ ...formData, familyIncomeRange: e.target.value })}
                    className="w-full bg-muted/30 border border-border/60 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:border-brand/60"
                  >
                    <option value="BELOW_3_LAKH">Below ₹3 Lakhs (Eligible for Interest Subsidy)</option>
                    <option value="3_TO_6_LAKH">₹3 to ₹6 Lakhs</option>
                    <option value="6_TO_12_LAKH">₹6 to ₹12 Lakhs</option>
                    <option value="ABOVE_12_LAKH">Above ₹12 Lakhs</option>
                  </select>
                </div>

                <div className="flex items-start gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="stuConsent"
                    required
                    checked={formData.consent}
                    onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
                    className="mt-0.5 rounded border-border text-brand focus:ring-brand"
                  />
                  <label htmlFor="stuConsent" className="text-[11px] text-muted-foreground leading-snug cursor-pointer">
                    I consent to saving this eligibility check in my local VERTEX account. I understand VERTEX is not a lender and will never ask for my banking password or CIBIL credentials.
                  </label>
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
                      <span>Checking Verified Bank Registers...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Evaluate Student Eligibility</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Ethical Credit Advisory Card */}
          <div className="p-4 rounded-xl border border-brand/20 bg-brand/5 text-xs text-brand/90 space-y-2">
            <span className="font-bold flex items-center gap-1.5 text-brand">
              <Scale className="h-4 w-4" /> Ethical Credit Score Guidance
            </span>
            <p className="leading-relaxed">
              Legitimate student education loans up to ₹7.5 Lakhs in India do not demand a heavy credit score from the student because students are first-time borrowers. Beware of predatory apps demanding CIBIL passwords or asking for upfront loan guarantee fees.
            </p>
          </div>
        </div>

        {/* Right Results Column */}
        <div className="lg:col-span-7">
          {result ? (
            <div className="space-y-6">
              {/* Score Banner */}
              <div className="p-5 rounded-2xl border border-brand/40 bg-card/60 backdrop-blur-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-muted-foreground">ELIGIBILITY INDEX</span>
                    <Badge variant="outline" className="text-[10px] border-brand/40 text-brand">
                      {result.status}
                    </Badge>
                  </div>
                  <h3 className="text-xl font-bold text-foreground">
                    {result.applicantName} — {result.courseName}
                  </h3>
                  <span className="text-xs text-muted-foreground">{result.institutionName}</span>
                </div>
                <div className="text-right sm:text-right">
                  <div className="text-3xl font-black text-brand tracking-tight">
                    {result.eligibilityScore}<span className="text-xs text-muted-foreground">/100</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">High Approval Probability</span>
                </div>
              </div>

              {/* Matched Lenders List */}
              <div className="space-y-4">
                <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                  <Building className="h-4 w-4 text-brand" />
                  <span>Verified Regulated Education Lenders</span>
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
                          <span className="text-muted-foreground block text-[10px]">Amount Range</span>
                          <span className="font-bold text-foreground">{lender.amountRange}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">Indicative APR</span>
                          <span className="font-bold text-brand">{lender.aprRange}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">Max Tenure</span>
                          <span className="font-bold text-foreground">{lender.tenureRange}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background/50 border border-border/40">
                          <span className="text-muted-foreground block text-[10px]">Processing Fee</span>
                          <span className="font-bold text-foreground text-[11px] truncate">{lender.processingFee}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                        <div>
                          <span className="font-bold text-brand block mb-1">Key Advantages:</span>
                          <ul className="text-muted-foreground space-y-0.5 list-disc pl-4 text-[11px]">
                            {lender.pros.map((p: string, i: number) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <span className="font-bold text-amber-400 block mb-1">Things to Watch:</span>
                          <ul className="text-muted-foreground space-y-0.5 list-disc pl-4 text-[11px]">
                            {lender.cons.map((c: string, i: number) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between border-t border-border/40">
                        <span className="text-[11px] text-muted-foreground">
                          Application must be finalized directly with the official lender.
                        </span>
                        <a
                          href="https://www.vidyalakshmi.co.in"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button variant="outline" size="sm" className="rounded-full text-xs gap-1 border-border/60 hover:border-brand/40">
                            <span>Open PM Vidyalakshmi Portal</span>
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
              <GraduationCap className="h-12 w-12 text-muted-foreground/40 mb-3" />
              <h3 className="font-bold text-base text-foreground mb-1">Awaiting Academic & Loan Profile</h3>
              <p className="text-xs text-muted-foreground max-w-sm">
                Submit the form on the left to evaluate your eligibility across verified commercial banks and education NBFCs with transparent interest rates and repayment holidays.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

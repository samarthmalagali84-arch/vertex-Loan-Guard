"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Calculator, AlertTriangle, AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";

export interface LoanOfferAnalysis {
  extractedTerms?: {
    principal?: string | number;
    statedApr?: string;
    interestRate?: string;
    processingFee?: string;
    gst?: string;
    tenure?: string;
    tenureDays?: number | null;
    monthlyEmi?: string;
    totalRepayment?: string;
    effectiveLoanCost?: string;
    coolingOffPeriod?: string;
    latePaymentPenalty?: string;
    foreclosureCharges?: string;
  };
  transparencyRating?: string;
  flags?: Array<{
    severity: string;
    code: string;
    title: string;
    description: string;
  }>;
  hasCriticalFlags?: boolean;
}

interface LoanOfferCardProps {
  offer: LoanOfferAnalysis;
}

export function LoanOfferCard({ offer }: LoanOfferCardProps) {
  const terms = offer.extractedTerms || {};
  const flags = offer.flags || [];

  return (
    <div className="p-6 rounded-2xl bg-card/80 border border-border/70 backdrop-blur-md shadow-xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/40">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-brand" />
          <h3 className="font-heading text-lg font-bold text-foreground">
            Loan Offer & KFS Transparency Audit
          </h3>
        </div>

        <Badge
          variant={
            offer.hasCriticalFlags
              ? "destructive"
              : flags.length > 0
              ? "secondary"
              : "brand"
          }
          className="font-mono text-xs uppercase"
        >
          {offer.hasCriticalFlags
            ? "Predatory Terms Flagged"
            : flags.length > 0
            ? "Terms Need Clarification"
            : "Standard Terms Compliant"}
        </Badge>
      </div>

      {/* Financial Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Principal Amount</p>
          <p className="font-bold text-sm text-foreground mt-0.5">
            {typeof terms.principal === 'number' ? `₹${terms.principal.toLocaleString('en-IN')}` : (terms.principal || "Unspecified")}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Stated APR</p>
          <p className="font-bold text-sm text-brand mt-0.5">
            {terms.statedApr || "Unstated"}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Processing Fee + GST</p>
          <p className="font-bold text-sm text-foreground mt-0.5">
            {terms.processingFee} ({terms.gst})
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Tenure</p>
          <p className="font-bold text-sm text-foreground mt-0.5">
            {terms.tenure || "Unstated"}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Monthly EMI</p>
          <p className="font-bold text-sm text-foreground mt-0.5">
            {terms.monthlyEmi}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Total Repayment</p>
          <p className="font-bold text-sm text-foreground mt-0.5">
            {terms.totalRepayment}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Effective Cost</p>
          <p className="font-bold text-sm text-amber-700 dark:text-amber-400 mt-0.5">
            {terms.effectiveLoanCost}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-background/50 border border-border/40">
          <p className="text-muted-foreground font-mono text-[10px] uppercase">Cooling-Off Period</p>
          <p className="font-bold text-sm text-foreground mt-0.5">
            {terms.coolingOffPeriod}
          </p>
        </div>
      </div>

      {/* Warning Flags */}
      {flags.length > 0 ? (
        <div className="space-y-2 pt-2 border-t border-border/40">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground font-semibold">
            Identified Terms Discrepancies & Hidden Conditions:
          </p>
          <div className="space-y-2">
            {flags.map((flag, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl text-xs flex items-start gap-2.5 border ${
                  flag.severity === "CRITICAL"
                    ? "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300"
                    : "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300"
                }`}
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block mb-0.5">{flag.title}</span>
                  <span className="opacity-90 leading-relaxed">{flag.description}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-brand/5 border border-brand/20 text-xs text-brand/90 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>No hidden deductions or predatory tenure cycles detected in the parsed offer terms.</span>
        </div>
      )}
    </div>
  );
}

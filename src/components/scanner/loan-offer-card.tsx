"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Calculator, AlertTriangle, AlertCircle, CheckCircle2 } from "lucide-react";

export interface LoanOfferAnalysis {
  extractedTerms?: {
    principal?: string | number | null;
    statedApr?: string | null;
    interestRate?: string | null;
    processingFee?: string | null;
    gst?: string | null;
    tenure?: string | null;
    tenureDays?: number | null;
    monthlyEmi?: string | null;
    totalRepayment?: string | null;
    effectiveLoanCost?: string | null;
    coolingOffPeriod?: string | null;
    latePaymentPenalty?: string | null;
    foreclosureCharges?: string | null;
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
  offer?: LoanOfferAnalysis;
}

function displayValue(val?: string | number | null, fallback = "Not provided") {
  if (val === null || val === undefined) return fallback;
  const str = String(val).trim();
  if (!str || str === "undefined" || str === "null") return fallback;
  return str;
}

export function LoanOfferCard({ offer }: LoanOfferCardProps) {
  const terms = offer?.extractedTerms || {};
  const flags = offer?.flags || [];

  const processingSummary = terms.processingFee
    ? terms.gst
      ? `${terms.processingFee} (${terms.gst})`
      : String(terms.processingFee)
    : "Not provided";

  const otherCharges =
    terms.latePaymentPenalty || terms.foreclosureCharges
      ? [
          terms.latePaymentPenalty ? `Late fee: ${terms.latePaymentPenalty}` : null,
          terms.foreclosureCharges ? `Foreclosure: ${terms.foreclosureCharges}` : null,
        ]
          .filter(Boolean)
          .join(" • ")
      : "Not provided";

  return (
    <div className="p-4 sm:p-7 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 sm:h-5 sm:w-5 text-sky-600 shrink-0" />
          <div>
            <span className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-widest text-sky-700 block">
              D. Loan Details
            </span>
            <h3 className="text-[15px] sm:text-lg font-extrabold text-slate-900">
              Loan Terms &amp; Transparency Summary
            </h3>
          </div>
        </div>

        <Badge
          variant={
            offer?.hasCriticalFlags
              ? "destructive"
              : flags.length > 0
              ? "secondary"
              : "brand"
          }
          className="text-xs uppercase"
        >
          {offer?.hasCriticalFlags
            ? "Warning Terms Flagged"
            : flags.length > 0
            ? "Clarify Missing Terms"
            : offer?.extractedTerms
            ? "Terms Reviewed"
            : "Terms Not Disclosed"}
        </Badge>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3 text-xs">
        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-sky-700 uppercase text-[10px] font-bold">
            Interest Rate / APR
          </p>
          <p className="font-bold text-[13px] sm:text-sm text-slate-900 mt-1">
            {displayValue(terms.statedApr || terms.interestRate)}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-sky-700 uppercase text-[10px] font-bold">
            Processing Fees
          </p>
          <p className="font-bold text-[13px] sm:text-sm text-slate-900 mt-1">{processingSummary}</p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-sky-700 uppercase text-[10px] font-bold">
            Repayment Duration
          </p>
          <p className="font-bold text-[13px] sm:text-sm text-slate-900 mt-1">
            {displayValue(terms.tenure)}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-sky-700 uppercase text-[10px] font-bold">
            Other Charges
          </p>
          <p className="font-bold text-[13px] sm:text-sm text-amber-700 mt-1">{otherCharges}</p>
        </div>

        <div className="col-span-2 lg:col-span-1 p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-sky-700 uppercase text-[10px] font-bold">
            Cooling-Off Period
          </p>
          <p className="font-bold text-[13px] sm:text-sm text-slate-900 mt-1">
            {displayValue(terms.coolingOffPeriod)}
          </p>
        </div>
      </div>

      {(terms.principal || terms.monthlyEmi || terms.totalRepayment || terms.effectiveLoanCost) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200">
            <span className="text-slate-500 block">Principal</span>
            <span className="font-bold text-slate-900">
              {typeof terms.principal === "number"
                ? `₹${terms.principal.toLocaleString("en-IN")}`
                : displayValue(terms.principal)}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200">
            <span className="text-slate-500 block">Monthly EMI</span>
            <span className="font-bold text-slate-900">
              {displayValue(terms.monthlyEmi)}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200">
            <span className="text-slate-500 block">Total Repayment</span>
            <span className="font-bold text-slate-900">
              {displayValue(terms.totalRepayment)}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200">
            <span className="text-slate-500 block">Effective Loan Cost</span>
            <span className="font-bold text-amber-700">
              {displayValue(terms.effectiveLoanCost)}
            </span>
          </div>
        </div>
      )}

      {flags.length > 0 ? (
        <div className="space-y-2.5 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
            Offer &amp; KFS Findings
          </p>
          {flags.map((flag, idx) => (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                flag.severity === "CRITICAL" || flag.severity === "HIGH"
                  ? "bg-rose-50 border-rose-200 text-rose-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              {flag.severity === "CRITICAL" ? (
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold">{flag.title}</p>
                <p className="opacity-90 mt-0.5 leading-relaxed">{flag.description}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-sky-600 shrink-0" />
          <span>
            Always inspect the lender&apos;s written Key Fact Statement (KFS) for exact APR, processing fees, and cooling-off period before consenting.
          </span>
        </div>
      )}
    </div>
  );
}

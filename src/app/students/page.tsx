"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { StudentLoanPanel } from "@/components/loans/student-loan-panel";
import { GraduationCap, ArrowRight } from "lucide-react";

export default function StudentLoanPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3.5 py-1 text-xs">
          <GraduationCap className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          BORROWBEACON STUDENT LOANS
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Student Loan <span className="bb-purple-text">Eligibility &amp; Options</span>
        </h1>
        <p className="text-sm sm:text-base text-purple-100/75 max-w-2xl mx-auto">
          Check indicative student loan suitability and official regulated education loan portals without sharing private credentials.
        </p>
        <div className="pt-1">
          <Link
            href="/borrow-loans"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bb-glass text-purple-200 hover:text-white"
          >
            <span>Compare Student &amp; Personal Loans</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <StudentLoanPanel />
    </div>
  );
}

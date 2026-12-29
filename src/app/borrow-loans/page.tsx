"use client";

import React, { useState, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudentLoanPanel } from "@/components/loans/student-loan-panel";
import { PersonalLoanPanel } from "@/components/loans/personal-loan-panel";
import {
  GraduationCap,
  Wallet,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";

type ActiveLoanType = "student" | "personal" | null;

export default function BorrowLoansPage() {
  const [focusedSlide, setFocusedSlide] = useState<0 | 1>(0);
  const [activeInterface, setActiveInterface] = useState<ActiveLoanType>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const slideToCard = (index: 0 | 1) => {
    setFocusedSlide(index);
    const track = trackRef.current;
    if (track) {
      const targetLeft = index === 0 ? 0 : Math.max(0, track.scrollWidth - track.clientWidth);
      track.scrollTo({ left: targetLeft, behavior: "smooth" });
    }
  };

  const openInterface = (mode: "student" | "personal") => {
    setFocusedSlide(mode === "student" ? 0 : 1);
    setActiveInterface(mode);
    setTimeout(() => {
      document.getElementById("loan-eligibility-workspace")?.scrollIntoView({
        behavior: "smooth",
      });
    }, 80);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-5 sm:space-y-12">
      {/* Page Header */}
      <div className="text-center space-y-2 sm:space-y-3">
        <Badge variant="brand" className="px-2.5 sm:px-3.5 py-0.5 sm:py-1 text-[11px] sm:text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-sky-600 shrink-0" />
          INDICATIVE BORROWING &amp; LENDER COMPARISON
        </Badge>
        <h1 className="text-[24px] min-[375px]:text-[26px] sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
          Find the Right <span className="bb-blue-text">Loan for Your Needs.</span>
        </h1>
        <p className="text-[13px] sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Explore borrowing options with more clarity and confidence.
        </p>

        {/* Horizontal Slide Switcher Controls */}
        <div className="flex items-center justify-center gap-2 sm:gap-3 pt-1 sm:pt-2">
          <button
            type="button"
            onClick={() => slideToCard(0)}
            aria-label="Slide to Student Loans"
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full bg-white text-slate-700 hover:text-sky-700 border border-slate-200 shadow-2xs"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="inline-flex rounded-full bg-white border border-slate-200 p-1 gap-1 text-[11px] sm:text-xs shadow-2xs">
            <button
              type="button"
              onClick={() => slideToCard(0)}
              className={`px-3 sm:px-4 py-1.5 rounded-full font-semibold transition-all ${
                focusedSlide === 0
                  ? "bb-blue-cta text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Student Loans
            </button>
            <button
              type="button"
              onClick={() => slideToCard(1)}
              className={`px-3 sm:px-4 py-1.5 rounded-full font-semibold transition-all ${
                focusedSlide === 1
                  ? "bb-blue-cta text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Personal Loans
            </button>
          </div>

          <button
            type="button"
            onClick={() => slideToCard(1)}
            aria-label="Slide to Personal Loans"
            className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full bg-white text-slate-700 hover:text-sky-700 border border-slate-200 shadow-2xs"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Two Large Horizontally Sliding Glassmorphism Cards */}
      <div
        ref={trackRef}
        className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 sm:pb-4"
      >
        {/* CARD 1: STUDENT LOANS */}
        <div
          className={`min-w-full md:min-w-[54%] snap-center bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-9 flex flex-col justify-between space-y-4 sm:space-y-6 border transition-all ${
            focusedSlide === 0 || activeInterface === "student"
              ? "border-sky-500 ring-2 ring-sky-200 shadow-lg"
              : "border-slate-200 shadow-sm hover:border-sky-300"
          }`}
        >
          <div className="space-y-3 sm:space-y-5">
            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="h-10 w-10 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                <GraduationCap className="h-5 w-5 sm:h-7 sm:w-7" />
              </div>
              <Badge variant="gold">STUDENT LOANS</Badge>
            </div>

            <div>
              <h2 className="text-[19px] sm:text-3xl font-extrabold text-slate-900">
                Student Loans
              </h2>
              <p className="text-[12.5px] sm:text-sm text-slate-600 mt-1 sm:mt-2 leading-relaxed">
                Structured education financing checks connected to regulated bank and education loan portals.
              </p>
            </div>

            <ul className="grid grid-cols-2 gap-2 sm:gap-3 text-[11.5px] sm:text-sm text-slate-700 font-medium">
              {[
                "College education",
                "Higher studies",
                "Tuition fees",
                "Education expenses",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5 sm:gap-2 p-2 sm:p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-600 shrink-0" />
                  <span className="leading-tight">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => openInterface("student")}
            className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2"
          >
            <span>Explore Student Loans</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        {/* CARD 2: PERSONAL LOANS */}
        <div
          className={`min-w-full md:min-w-[54%] snap-center bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-9 flex flex-col justify-between space-y-4 sm:space-y-6 border transition-all ${
            focusedSlide === 1 || activeInterface === "personal"
              ? "border-sky-500 ring-2 ring-sky-200 shadow-lg"
              : "border-slate-200 shadow-sm hover:border-sky-300"
          }`}
        >
          <div className="space-y-3 sm:space-y-5">
            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="h-10 w-10 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                <Wallet className="h-5 w-5 sm:h-7 sm:w-7" />
              </div>
              <Badge variant="brand">PERSONAL LOANS</Badge>
            </div>

            <div>
              <h2 className="text-[19px] sm:text-3xl font-extrabold text-slate-900">
                Personal Loans
              </h2>
              <p className="text-[12.5px] sm:text-sm text-slate-600 mt-1 sm:mt-2 leading-relaxed">
                Evaluate monthly EMI comfort, debt-to-income health, and verified NBFC or bank options transparently.
              </p>
            </div>

            <ul className="grid grid-cols-2 gap-2 sm:gap-3 text-[11.5px] sm:text-sm text-slate-700 font-medium">
              {[
                "Emergency expenses",
                "Personal requirements",
                "Medical expenses",
                "Other eligible needs",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5 sm:gap-2 p-2 sm:p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-600 shrink-0" />
                  <span className="leading-tight">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => openInterface("personal")}
            className="w-full sm:w-auto min-h-[44px] rounded-xl gap-2"
          >
            <span>Explore Personal Loans</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Active Eligibility Workspace */}
      {activeInterface && (
        <div id="loan-eligibility-workspace" className="pt-2 sm:pt-4 scroll-mt-24 space-y-4 sm:space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-2.5 sm:pb-3 border-b border-slate-200">
            <h3 className="text-[17px] sm:text-2xl font-bold text-slate-900">
              {activeInterface === "student"
                ? "Student Loan Eligibility & Providers"
                : "Personal Loan Eligibility & Providers"}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                openInterface(activeInterface === "student" ? "personal" : "student")
              }
              className="rounded-xl text-xs"
            >
              Switch to {activeInterface === "student" ? "Personal Loans" : "Student Loans"}
            </Button>
          </div>

          {activeInterface === "student" ? <StudentLoanPanel /> : <PersonalLoanPanel />}
        </div>
      )}
    </div>
  );
}

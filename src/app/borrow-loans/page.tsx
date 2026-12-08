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
      const targetLeft = index === 0 ? 0 : track.scrollWidth / 2;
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Page Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3.5 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          INDICATIVE BORROWING &amp; LENDER COMPARISON
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Find the Right <span className="bb-purple-text">Loan for Your Needs.</span>
        </h1>
        <p className="text-sm sm:text-base text-purple-100/75 max-w-2xl mx-auto">
          Explore borrowing options with more clarity and confidence.
        </p>

        {/* Horizontal Slide Switcher Controls */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => slideToCard(0)}
            aria-label="Slide to Student Loans"
            className="p-2 rounded-full bb-glass text-purple-200 hover:text-white border border-purple-500/30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="inline-flex rounded-full bg-[#120b24] border border-purple-500/25 p-1 gap-1 text-xs">
            <button
              type="button"
              onClick={() => slideToCard(0)}
              className={`px-4 py-1.5 rounded-full font-semibold transition-all ${
                focusedSlide === 0
                  ? "bb-purple-cta text-white"
                  : "text-purple-200/75 hover:text-white"
              }`}
            >
              Student Loans
            </button>
            <button
              type="button"
              onClick={() => slideToCard(1)}
              className={`px-4 py-1.5 rounded-full font-semibold transition-all ${
                focusedSlide === 1
                  ? "bb-purple-cta text-white"
                  : "text-purple-200/75 hover:text-white"
              }`}
            >
              Personal Loans
            </button>
          </div>

          <button
            type="button"
            onClick={() => slideToCard(1)}
            aria-label="Slide to Personal Loans"
            className="p-2 rounded-full bb-glass text-purple-200 hover:text-white border border-purple-500/30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Two Large Horizontally Sliding Glassmorphism Cards */}
      <div
        ref={trackRef}
        className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4"
      >
        {/* CARD 1: STUDENT LOANS */}
        <div
          className={`min-w-[88%] md:min-w-[54%] snap-center bb-glass bb-glass-hover rounded-3xl p-7 sm:p-9 flex flex-col justify-between space-y-6 border ${
            focusedSlide === 0 || activeInterface === "student"
              ? "border-purple-400/65 shadow-[0_0_45px_-10px_rgba(168,85,247,0.6)]"
              : "border-purple-500/25"
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-14 w-14 rounded-2xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_24px_-4px_rgba(168,85,247,0.75)]">
                <GraduationCap className="h-7 w-7" />
              </div>
              <Badge variant="gold">STUDENT LOANS</Badge>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Student Loans
              </h2>
              <p className="text-sm text-purple-100/75 mt-2 leading-relaxed">
                Structured education financing checks connected to regulated bank and education loan portals.
              </p>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-purple-100/90">
              {[
                "College education",
                "Higher studies",
                "Tuition fees",
                "Education expenses",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#0b0618]/75 border border-purple-500/20"
                >
                  <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => openInterface("student")}
            className="w-full sm:w-auto rounded-xl gap-2"
          >
            <span>Explore Student Loans</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        {/* CARD 2: PERSONAL LOANS */}
        <div
          className={`min-w-[88%] md:min-w-[54%] snap-center bb-glass bb-glass-hover rounded-3xl p-7 sm:p-9 flex flex-col justify-between space-y-6 border ${
            focusedSlide === 1 || activeInterface === "personal"
              ? "border-purple-400/65 shadow-[0_0_45px_-10px_rgba(168,85,247,0.6)]"
              : "border-purple-500/25"
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="h-14 w-14 rounded-2xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_24px_-4px_rgba(168,85,247,0.75)]">
                <Wallet className="h-7 w-7" />
              </div>
              <Badge variant="brand">PERSONAL LOANS</Badge>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Personal Loans
              </h2>
              <p className="text-sm text-purple-100/75 mt-2 leading-relaxed">
                Evaluate monthly EMI comfort, debt-to-income health, and verified NBFC or bank options transparently.
              </p>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-purple-100/90">
              {[
                "Emergency expenses",
                "Personal requirements",
                "Medical expenses",
                "Other eligible needs",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#0b0618]/75 border border-purple-500/20"
                >
                  <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => openInterface("personal")}
            className="w-full sm:w-auto rounded-xl gap-2"
          >
            <span>Explore Personal Loans</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Active Eligibility Workspace */}
      {activeInterface && (
        <div id="loan-eligibility-workspace" className="pt-4 scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-purple-500/20">
            <h3 className="text-xl sm:text-2xl font-bold text-white">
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

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ScanLine,
  ShieldCheck,
  FileCheck2,
  ArrowRight,
  ArrowUpRight,
  AlertCircle,
  Sparkles,
  BadgeCheck,
  FileSearch2,
  MessageSquareText,
} from "lucide-react";

const QUICK_EXAMPLES = ["KreditBee", "Navi", "com.wonder.loan.cash"];

function MiniGauge({ score = 6 }: { score?: number }) {
  const totalLength = 235.6;
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 200 112"
        className="w-[125px] sm:w-[145px] h-auto overflow-visible"
        role="img"
        aria-label={`Sample risk score: ${score} out of 100`}
      >
        <path
          d="M22 96 A78 78 0 0 1 178 96"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <path
          d="M22 96 A78 78 0 0 1 178 96"
          fill="none"
          stroke="#16a34a"
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={totalLength * 0.78}
        />
        <motion.line
          x1="100"
          y1="96"
          x2="100"
          y2="46"
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={{ rotate: -90 }}
          animate={{ rotate: -90 + score * 1.8 }}
          transition={{ duration: 0.9, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: "100px 96px" }}
        />
        <circle cx="100" cy="96" r="4.5" fill="#0f172a" />
        <text
          x="104"
          y="63"
          textAnchor="middle"
          className="fill-slate-900 font-extrabold text-[24px]"
        >
          0{score}
        </text>
        <text
          x="104"
          y="78"
          textAnchor="middle"
          className="fill-slate-400 font-bold text-[10px]"
        >
          / 100
        </text>
      </svg>
      <span className="-mt-1 text-[10px] font-semibold text-slate-500">
        Risk level
      </span>
    </div>
  );
}

function LiveDashboardPreview() {
  const verifiedApps = [
    { name: "KreditBee", pkg: "com.kreditbee.android" },
    { name: "Fibe", pkg: "com.earlysalary.android" },
    { name: "Navi", pkg: "com.naviapp" },
  ];

  return (
    <div
      className="hero-visual"
      aria-label="Preview of the BorrowBeacon live loan safety report"
    >
      <div className="hero-wave" />
      <div className="wave-orbit" />

      <motion.div
        className="dashboard-float"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="live-dashboard">
          <aside className="dashboard-rail" aria-hidden="true">
            <div className="rail-beacon">
              <span />
            </div>
            <div className="rail-line rail-line-active">
              <ScanLine className="h-4 w-4" />
            </div>
            <div className="rail-line">
              <FileSearch2 className="h-4 w-4" />
            </div>
            <div className="rail-line">
              <MessageSquareText className="h-4 w-4" />
            </div>
          </aside>

          <div className="dashboard-content">
            <div className="dashboard-topline">
              <div>
                <span className="dashboard-kicker">LIVE APP CHECK</span>
                <strong>Loan Safety Report</strong>
              </div>
              <span className="live-dot">LIVE</span>
            </div>

            <div className="dashboard-risk-row">
              <div className="dashboard-gauge-wrap">
                <MiniGauge score={6} />
                <span className="dashboard-low-pill">
                  <span />
                  LOW RISK
                </span>
              </div>
              <div className="dashboard-risk-copy">
                <span>Overall risk</span>
                <strong>
                  06<span>/100</span>
                </strong>
                <small>Verified RBI signals</small>
              </div>
            </div>

            <div className="dashboard-safe-callout">
              <span className="safe-callout-icon">
                <BadgeCheck className="h-4 w-4" />
              </span>
              <div>
                <strong>App looks safe</strong>
                <span>RBI CIMS verified</span>
              </div>
              <ShieldCheck className="h-4 w-4 text-emerald-600 ml-auto shrink-0" />
            </div>

            <div className="dashboard-meta">
              <div>
                <span>RBI NBFC</span>
                <strong>Krazybee Services</strong>
              </div>
              <div>
                <span>Package</span>
                <strong>com.kreditbee.android</strong>
              </div>
            </div>

            <div className="dashboard-list-head">
              <span>Verified RBI DLAs</span>
              <span>CIMS Anchored</span>
            </div>
            <div className="dashboard-verified-list">
              {verifiedApps.map((app) => (
                <div className="dashboard-app-row" key={app.name}>
                  <span className="app-check">
                    <ShieldCheck className="h-3 w-3" />
                  </span>
                  <span className="truncate">{app.name}</span>
                  <span>Verified</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function HeroSection() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned || cleaned.length < 2) {
      setValidationError(
        "Enter an app name, Play Store link, website, or package ID to scan."
      );
      return;
    }
    setValidationError(null);
    router.push(`/scan?q=${encodeURIComponent(cleaned)}`);
  };

  return (
    <section
      id="hero"
      aria-label="BorrowBeacon Loan Safety Search"
      className="home-hero"
    >
      <div className="hero-mesh" />
      <div className="site-container hero-layout">
        <div className="hero-copy">
          <motion.div
            className="hero-badge"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              Autonomous Cyber-Threat Intelligence System for Predatory Digital Loan Detection with RBI CIMS Compliance Auditing
            </span>
          </motion.div>

          <motion.h1
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            Check Loan Apps,{" "}
            <span className="gradient-text">Stay Safe</span> Online.
          </motion.h1>

          <motion.p
            className="hero-description"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            Verify RBI-licensed NBFCs against official CIMS registers, scan raw APKs &amp; scam messages, audit loan agreements, and get regional safety guidance before sharing your KYC documents.
          </motion.p>

          <motion.form
            onSubmit={handleSubmit}
            className="space-y-2"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="hero-search-form">
              <label className="hero-search-box" htmlFor="hero-app-search">
                <ScanLine className="h-5 w-5" />
                <input
                  id="hero-app-search"
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Enter app name, Play Store link, or package ID..."
                />
              </label>
              <button type="submit" className="hero-search-button">
                <span>Scan Now</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {validationError && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600 pl-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{validationError}</span>
              </p>
            )}
          </motion.form>

          <motion.div
            className="hero-secondary-row"
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35 }}
          >
            <Link href="/scannerx" className="quiet-button">
              <span>Explore Tools</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <div className="quick-tests">
              <span>Try:</span>
              {QUICK_EXAMPLES.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => router.push(`/scan?q=${encodeURIComponent(name)}`)}
                >
                  {name}
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div
            className="hero-trust-row"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <span>
              <ShieldCheck className="h-4 w-4" />
              Verify RBI CIMS Apps
            </span>
            <span>
              <ScanLine className="h-4 w-4" />
              Scan APK, SMS &amp; Calls
            </span>
            <span>
              <FileCheck2 className="h-4 w-4" />
              Audit KFS &amp; Privacy
            </span>
          </motion.div>
        </div>

        <motion.div
          className="hero-art"
          initial={false}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
        >
          <LiveDashboardPreview />
        </motion.div>
      </div>
    </section>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { HeroSection } from "@/components/sections/hero-section";
import {
  ScanLine,
  ShieldCheck,
  MessageSquareText,
  WalletCards,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  FileCheck2,
  Ban,
  Clock3,
  HeartHandshake,
  PhoneCall,
  KeyRound,
} from "lucide-react";

const HOW_IT_WORKS = [
  {
    number: "01",
    title: "Enter App, Link or Document",
    note: "Start with a loan app name, Play Store link, APK file, message, or PDF agreement.",
  },
  {
    number: "02",
    title: "RBI CIMS & ML Threat Scan",
    note: "Cross-check official RBI CIMS registers and detect risky permissions, fees, or extortion signals.",
  },
  {
    number: "03",
    title: "Get a Calibrated Risk Report",
    note: "See verified NBFC backing, app logo, clear score breakdown, and what remains unknown.",
  },
  {
    number: "04",
    title: "Borrow Safely or Escalate",
    note: "Proceed safely with a verified lender checklist or escalate cyber-fraud via 1930.",
  },
];

const POWERFUL_FEATURES = [
  {
    icon: ScanLine,
    title: "Loan App Scanner",
    description:
      "Verify app identity, RBI CIMS NBFC backing, store permissions, and hidden fee flags.",
    href: "/scan",
    cta: "Scan an app",
  },
  {
    icon: ShieldCheck,
    title: "ScannerX+ Suite",
    description:
      "Inspect WhatsApp loan messages, SMS smishing links, raw APKs, and fake recovery callers.",
    href: "/scannerx",
    cta: "Open ScannerX+",
  },
  {
    icon: MessageSquareText,
    title: "BB-AI Assistant",
    description:
      "Get warm voice or text loan-safety guidance across 7 Indian languages including Kannada.",
    href: "/bb-ai",
    cta: "Ask BB-AI",
  },
  {
    icon: WalletCards,
    title: "Guided Borrow Loans",
    description:
      "Compare regulated student and personal loan options with transparent eligibility tools.",
    href: "/borrow-loans",
    cta: "Explore loans",
  },
];

const SAFEGUARDS = [
  {
    icon: FileCheck2,
    title: "Key Fact Statement (KFS)",
    note: "Review total APR, fees, and cooling-off window before loan acceptance.",
  },
  {
    icon: WalletCards,
    title: "Direct Bank Disbursement",
    note: "Loan funds must move directly between the regulated lender and borrower.",
  },
  {
    icon: Ban,
    title: "No Contact Harvesting",
    note: "Lending apps are barred from accessing your contacts, call logs, or photo gallery.",
  },
  {
    icon: Clock3,
    title: "Fair Recovery Hours",
    note: "Regulated recovery calls are restricted strictly to 08:00 AM – 07:00 PM.",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      <HeroSection />

      {/* 4-Step How It Works Strip */}
      <section className="home-steps-section">
        <div className="site-container">
          <div className="home-section-intro">
            <div className="space-y-2">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                <span>How It Works</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Simple Steps for a{" "}
                <span className="gradient-text">Safer Loan Journey</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
                Four transparent checks that turn confusing app store claims into clear borrowing evidence.
              </p>
            </div>
            <Link
              href="/rbi-info"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-sky-700 hover:text-blue-700 shrink-0"
            >
              <span>See how checks work</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="step-track">
            {HOW_IT_WORKS.map((step, idx) => (
              <motion.article
                key={step.number}
                className="step-card"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.36, delay: idx * 0.07 }}
              >
                <div className="step-card-top">
                  <span className="step-number">{step.number}</span>
                  {idx < HOW_IT_WORKS.length - 1 && (
                    <ChevronRight className="step-chevron h-5 w-5" />
                  )}
                </div>
                <h3>{step.title}</h3>
                <p>{step.note}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Powerful Protection Suite */}
      <section className="home-tools-section">
        <div className="site-container">
          <div className="home-section-intro">
            <div className="space-y-2">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                <span>Powerful Protection Suite</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Protection That Starts Before the Paperwork.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
                Verify the lender, scan risky files or messages, and audit loan agreements before sharing KYC.
              </p>
            </div>
            <Link
              href="/scan"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-sky-700 hover:text-blue-700 shrink-0"
            >
              <span>Browse all tools</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="protection-grid">
            {POWERFUL_FEATURES.map((tool, idx) => {
              const Icon = tool.icon;
              return (
                <motion.article
                  key={tool.title}
                  className="protection-card"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.36, delay: idx * 0.06 }}
                >
                  <Link href={tool.href} className="protection-card-link">
                    <span className="protection-icon">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3>{tool.title}</h3>
                    <p>{tool.description}</p>
                    <span className="protection-link-label">
                      <span>{tool.cta}</span>
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </Link>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* RBI Safeguards + Dark Navy Emergency Panel */}
      <section className="safeguards-section">
        <div className="site-container safeguards-layout">
          <div>
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              <span>Borrower Safeguards</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mt-3 mb-2">
              Know What a Fair Digital Loan Looks Like.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-xl">
              Use RBI Digital Lending Directions 2025 protections as a practical checklist before accepting credit.
            </p>

            <div className="safeguards-list">
              {SAFEGUARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div className="safeguard-item" key={item.title}>
                    <span className="safeguard-icon">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="space-y-0.5">
                      <strong className="text-sm font-bold text-slate-900 block">
                        {item.title}
                      </strong>
                      <span className="text-xs text-slate-600 leading-relaxed block">
                        {item.note}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <Link
              href="/rbi-info"
              className="inline-flex items-center gap-2 text-sm font-bold text-sky-700 hover:text-blue-700"
            >
              <span>Read RBI borrower guidance &amp; CIMS checker</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="emergency-panel space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="grid place-items-center w-9 h-9 rounded-xl border border-sky-400/35 bg-sky-500/15 text-sky-300">
                <HeartHandshake className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-extrabold tracking-widest text-slate-300 uppercase">
                If Something Feels Wrong
              </span>
            </div>

            <h3 className="text-2xl font-extrabold text-white leading-tight">
              Act Quickly. Get the Right Help.
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              If an app threatens your contacts, sends morphed photos, or demands upfront fees, preserve screenshots and escalate immediately via verified channels.
            </p>

            <div className="flex items-center justify-between gap-3 py-3 border-y border-slate-700">
              <span className="text-xs text-slate-300">Cyber Fraud Helpline</span>
              <a
                href="tel:1930"
                className="inline-flex items-center gap-2 text-xl font-extrabold text-sky-300 hover:text-sky-200"
              >
                <PhoneCall className="h-4 w-4" />
                <span>1930</span>
              </a>
            </div>

            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200 hover:text-white"
            >
              <span>cybercrime.gov.in</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>

            <Link
              href="/emergency"
              className="flex items-center justify-between px-4 py-3 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-xs font-bold text-white transition-colors"
            >
              <span>Open Emergency Assistant</span>
              <ArrowRight className="h-4 w-4 text-sky-300" />
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom Royal-Blue CTA Banner */}
      <section className="bottom-cta-section">
        <div className="site-container">
          <div className="bottom-cta">
            <div className="max-w-xl space-y-2 relative z-10">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-widest uppercase text-sky-200">
                <KeyRound className="h-3.5 w-3.5" />
                Your next step starts with a check
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
                Borrow Smart &amp; Safely.
              </h2>
              <p className="text-sm text-sky-100/90 leading-relaxed">
                Verify any digital lending app, inspect permissions and loan agreements, or ask BB-AI in your language before paying a single rupee.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-start gap-3 relative z-10 shrink-0">
              <Link
                href="/scan"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bb-blue-cta text-sm font-bold"
              >
                <span>Scan a Loan App Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/borrow-loans"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-100 hover:text-white px-2 py-1"
              >
                <span>Explore Borrow Loans</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

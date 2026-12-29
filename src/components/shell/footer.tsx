import React from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { ArrowDownRight, ShieldCheck, PhoneCall } from "lucide-react";

export function Footer() {
  const quickExplore = [
    ["Home", "/"],
    ["Scan Now", "/scan"],
    ["ScannerX+", "/scannerx"],
    ["BB-AI Assistant", "/bb-ai"],
    ["Borrow Loans", "/borrow-loans"],
    ["RBI Info", "/rbi-info"],
    ["My Account", "/account"],
  ];

  return (
    <footer className="site-footer z-10">
      <div className="footer-content">
        <div className="footer-main-grid">
          <div className="space-y-4">
            <Link href="/" className="inline-flex">
              <Logo size={38} />
            </Link>
            <p className="text-sm leading-relaxed text-slate-300 max-w-md">
              Autonomous Cyber-Threat Intelligence System for Predatory Digital Loan Detection with RBI CIMS Compliance Auditing. Check the lender before it reaches your wallet.
            </p>
            <div className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-700/80 bg-slate-900/80 text-xs text-slate-300 max-w-md">
              <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <strong className="text-white block">
                  Independent Consumer Safety Notice
                </strong>
                <span>
                  BorrowBeacon is an independent digital safety platform and is not endorsed by or affiliated with the Reserve Bank of India (RBI). Risk outputs reflect available public evidence and never replace reading your official KFS.
                </span>
              </div>
            </div>
          </div>

          <div className="footer-column">
            <h3>Quick Explore</h3>
            {quickExplore.map(([label, href]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </div>

          <div className="footer-column">
            <h3>Official Resources</h3>
            <a
              href="https://www.rbi.org.in"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Reserve Bank of India</span>
              <ArrowDownRight className="h-3.5 w-3.5 text-sky-400" />
            </a>
            <a
              href="https://sachet.rbi.org.in"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>RBI Sachet Portal</span>
              <ArrowDownRight className="h-3.5 w-3.5 text-sky-400" />
            </a>
            <a
              href="https://cms.rbi.org.in"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>RBI Ombudsman (CMS)</span>
              <ArrowDownRight className="h-3.5 w-3.5 text-sky-400" />
            </a>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>National Cyber Crime Portal</span>
              <ArrowDownRight className="h-3.5 w-3.5 text-sky-400" />
            </a>
            <a
              href="tel:1930"
              className="mt-2 pt-3 border-t border-slate-800 inline-flex items-center gap-2 text-sky-300 font-bold"
            >
              <PhoneCall className="h-4 w-4 text-sky-400" />
              <span>Cyber Fraud Helpline 1930</span>
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            &copy; {new Date().getFullYear()} BorrowBeacon — Autonomous Cyber-Threat Intelligence System.
          </span>
          <span className="inline-flex items-center gap-3">
            <Link href="/rbi-info" className="hover:text-sky-300">
              How we verify
            </Link>
            <span>&bull;</span>
            <Link href="/report" className="hover:text-sky-300">
              Report a concern
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}

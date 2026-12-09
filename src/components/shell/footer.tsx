import React from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { ExternalLink, Shield } from "lucide-react";

export function Footer() {
  return (
    <footer className="relative border-t border-purple-500/25 bg-[#060310]/65 backdrop-blur-xl py-7 md:py-16 text-purple-100/75 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-8 md:gap-12 mb-6 sm:mb-10">
          {/* Col 1: Brand & Notice */}
          <div className="space-y-3 sm:space-y-4 col-span-2">
            <Logo size={38} />
            <p className="text-[12.5px] sm:text-sm leading-relaxed text-purple-100/75 max-w-md">
              Scan loan apps, detect scam messages and fake recovery calls, verify regulated lenders, and make safer borrowing decisions with BorrowBeacon.
            </p>
            <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl border border-purple-500/25 bg-purple-950/30 text-[12px] sm:text-xs text-purple-100/80 leading-relaxed max-w-md">
              <span className="font-semibold text-amber-300 block mb-0.5">
                Independent Consumer Safety Notice:
              </span>
              BorrowBeacon is an independent borrower-safety tool and is not RBI-approved, endorsed, or partnered with the Reserve Bank of India. Risk assessments summarize available public evidence and do not guarantee loan terms or safety.
            </div>
          </div>

          {/* Col 2: Explore */}
          <div className="col-span-1">
            <h4 className="text-xs font-bold text-white uppercase tracking-widest mb-3 sm:mb-4">
              Explore
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-xs sm:text-sm">
              <li>
                <Link href="/" className="hover:text-purple-300 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/scan" className="hover:text-purple-300 transition-colors">
                  Scan Now
                </Link>
              </li>
              <li>
                <Link href="/scannerx" className="hover:text-purple-300 transition-colors">
                  ScannerX+
                </Link>
              </li>
              <li>
                <Link href="/bb-ai" className="hover:text-purple-300 transition-colors">
                  BB-AI Assistant
                </Link>
              </li>
              <li>
                <Link href="/borrow-loans" className="hover:text-purple-300 transition-colors">
                  Borrow Loans
                </Link>
              </li>
              <li>
                <Link href="/rbi-info" className="hover:text-purple-300 transition-colors">
                  RBI Info
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-purple-300 transition-colors">
                  My Account
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Official Help Portals */}
          <div>
            <h4 className="text-[11px] sm:text-xs font-bold text-white uppercase tracking-widest mb-2.5 sm:mb-4">
              Official Resources
            </h4>
            <ul className="space-y-2 sm:space-y-2.5 text-[12.5px] sm:text-sm">
              <li>
                <a
                  href="https://rbi.org.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-purple-300 transition-colors"
                >
                  <span>Reserve Bank of India</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a
                  href="https://sachet.rbi.org.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-purple-300 transition-colors"
                >
                  <span>RBI Sachet Portal</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a
                  href="https://cms.rbi.org.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-purple-300 transition-colors"
                >
                  <span>RBI Ombudsman (CMS)</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-purple-300 transition-colors"
                >
                  <span>Cybercrime Portal (1930)</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <Link href="/report" className="hover:text-purple-300 transition-colors">
                  Prepare Fraud Dossier
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-5 sm:pt-8 border-t border-purple-500/20 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 text-[11px] sm:text-xs text-purple-200/60">
          <div className="flex items-center gap-2">
            <Shield className="h-3.5 w-3.5 text-amber-400" />
            <span>© {new Date().getFullYear()} BorrowBeacon — Check Before You Borrow.</span>
          </div>
          <p className="text-center sm:text-right">
            Emergency Financial Cybercrime Helpline: <span className="font-semibold text-white">1930</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

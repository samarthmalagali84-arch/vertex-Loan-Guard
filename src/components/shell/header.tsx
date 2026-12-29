"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Logo } from "@/components/ui/logo";
import {
  UserRound,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ArrowRight,
  FileSearch,
  LockKeyhole,
  GraduationCap,
  Smartphone,
} from "lucide-react";
import { AUTH_CHANGE_EVENT, getAuthToken, getStoredUser, type AuthUser } from "@/lib/auth-client";

const CENTER_LINKS = [
  { label: "Home", href: "/", matchPaths: ["/"] },
  {
    label: "ScannerX+",
    href: "/scannerx",
    matchPaths: ["/scannerx", "/scan-messages", "/scan-apk", "/scan-calls"],
  },
  { label: "BB-AI", href: "/bb-ai", matchPaths: ["/bb-ai", "/assistant"] },
  {
    label: "Borrow Loans",
    href: "/borrow-loans",
    matchPaths: ["/borrow-loans", "/students", "/personal-loans"],
  },
  { label: "RBI Info", href: "/rbi-info", matchPaths: ["/rbi-info", "/trust"] },
];

const MORE_GROUPS = [
  {
    groupLabel: "Intelligence Center",
    icon: FileSearch,
    items: [
      { label: "AI Loan Agreement Analyzer", href: "/agreement-analyzer" },
      { label: "AI Privacy Detective", href: "/privacy-detective" },
      { label: "Scam Watch (Threat Radar)", href: "/scam-watch" },
      { label: "Relationship Graph", href: "/relationship-graph" },
      { label: "Scan Now (App Scanner)", href: "/scan" },
    ],
  },
  {
    groupLabel: "My Security",
    icon: LockKeyhole,
    items: [
      { label: "Cybercrime Evidence Vault", href: "/evidence-vault" },
      { label: "Personal Threat History", href: "/threat-history" },
      { label: "Emergency Assistant", href: "/emergency" },
    ],
  },
  {
    groupLabel: "Learn",
    icon: GraduationCap,
    items: [{ label: "Scam Awareness Training", href: "/awareness-training" }],
  },
  {
    groupLabel: "Loans & Reporting",
    icon: Smartphone,
    items: [
      { label: "Verified Lenders", href: "/lenders" },
      { label: "Report Scam", href: "/report" },
      { label: "My Loan Activity", href: "/my-applications" },
      { label: "Student Loans", href: "/students" },
      { label: "Personal Loans", href: "/personal-loans" },
    ],
  },
];

function MenuGroups({ onSelect }: { onSelect?: () => void }) {
  return (
    <div className="menu-groups">
      {MORE_GROUPS.map((group) => {
        const Icon = group.icon;
        return (
          <div key={group.groupLabel} className="menu-group">
            <div className="menu-group-heading">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{group.groupLabel}</span>
            </div>
            {group.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="menu-link"
                onClick={onSelect}
              >
                <span>{item.label}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncAuth = () => {
      const token = getAuthToken();
      setAuthUser(token ? getStoredUser() : null);
    };
    syncAuth();
    window.addEventListener(AUTH_CHANGE_EVENT, syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <motion.header
      className="site-header"
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="nav-shell">
        <div className="nav-pill">
          <Link href="/" className="nav-brand" aria-label="BorrowBeacon Home">
            <Logo responsiveHeader />
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            {CENTER_LINKS.map((item) => {
              const isActive = item.matchPaths.includes(pathname || "");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link ${isActive ? "nav-link-active" : ""}`}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="more-wrap" ref={moreRef}>
              <button
                type="button"
                className={`nav-link more-trigger ${moreOpen ? "nav-link-active" : ""}`}
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
              >
                <span>More</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    moreOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    className="mega-menu"
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                  >
                    <div className="mega-menu-top">
                      <div>
                        <span className="mega-menu-kicker">BORROWBEACON SUITE</span>
                        <strong>Every verification tool, one safer decision.</strong>
                      </div>
                      <CircleHelp className="h-5 w-5" />
                    </div>
                    <MenuGroups onSelect={() => setMoreOpen(false)} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          <div className="nav-actions">
            <Link href="/account" className="nav-account" aria-label="My Account">
              <UserRound className="h-4 w-4 text-sky-400" />
              <span>{authUser?.firstName || "Account"}</span>
            </Link>
            <Link href="/scan" className="nav-cta">
              <span>Scan Now</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            {!authUser && (
              <Link href="/login" className="nav-login">
                Login
              </Link>
            )}
          </div>

          <div className="mobile-nav-actions">
            <Link
              href="/account"
              className="mobile-profile"
              aria-label="My Account"
            >
              <UserRound className="h-4 w-4 text-sky-400" />
            </Link>
            <button
              type="button"
              className="mobile-menu-button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            className="mobile-drawer"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="grid grid-cols-2 gap-2 pb-4 border-b border-slate-800">
                {CENTER_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between min-h-[44px] px-3 rounded-xl border border-slate-800 bg-[#101a2a] text-slate-100 text-xs font-bold hover:border-sky-400/50"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-sky-400" />
                  </Link>
                ))}
              </div>

              <div className="text-[11px] font-extrabold tracking-widest uppercase text-sky-300">
                Explore All Tools
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {MORE_GROUPS.map((group) => {
                  const Icon = group.icon;
                  return (
                    <div key={group.groupLabel} className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-white pb-1">
                        <Icon className="h-4 w-4 text-sky-400" />
                        <span>{group.groupLabel}</span>
                      </div>
                      <div className="grid gap-1">
                        {group.items.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex items-center justify-between py-2 text-xs text-slate-300 hover:text-sky-300 border-b border-slate-800/70"
                          >
                            <span>{item.label}</span>
                            <ChevronRight className="h-3.5 w-3.5 text-sky-400" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-800">
                <Link
                  href={authUser ? "/account" : "/login"}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs font-bold text-slate-200 hover:text-white"
                >
                  {authUser ? `Signed in: ${authUser.firstName}` : "Log in / Sign up"}
                </Link>
                <Link
                  href="/scan"
                  onClick={() => setMobileMenuOpen(false)}
                  className="nav-cta"
                >
                  <span>Scan App Now</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

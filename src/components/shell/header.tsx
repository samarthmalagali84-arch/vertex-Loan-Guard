"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import {
  User,
  Menu,
  X,
  ChevronDown,
  Search,
  Building2,
  Flag,
  GraduationCap,
  Wallet,
  History,
  FileSearch,
  ShieldCheck,
  Lock,
  Activity,
  Radar,
  Network,
  Siren,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
    items: [
      { label: "AI Loan Agreement Analyzer", href: "/agreement-analyzer", icon: FileSearch },
      { label: "AI Privacy Detective", href: "/privacy-detective", icon: ShieldCheck },
      { label: "Scam Watch (Threat Radar)", href: "/scam-watch", icon: Radar },
      { label: "Relationship Graph", href: "/relationship-graph", icon: Network },
      { label: "Scan Now (App Scanner)", href: "/scan", icon: Search },
    ],
  },
  {
    groupLabel: "My Security",
    items: [
      { label: "Cybercrime Evidence Vault", href: "/evidence-vault", icon: Lock },
      { label: "Personal Threat History", href: "/threat-history", icon: Activity },
      { label: "Emergency Assistant", href: "/emergency", icon: Siren },
    ],
  },
  {
    groupLabel: "Learn",
    items: [
      { label: "Scam Awareness Training", href: "/awareness-training", icon: BookOpen },
    ],
  },
  {
    groupLabel: "Loans & Reporting",
    items: [
      { label: "Verified Lenders Directory", href: "/lenders", icon: Building2 },
      { label: "Report Scam or Harassment", href: "/report", icon: Flag },
      { label: "My Loan Activity", href: "/my-applications", icon: History },
      { label: "Student Loan Eligibility", href: "/students", icon: GraduationCap },
      { label: "Personal Loan Eligibility", href: "/personal-loans", icon: Wallet },
    ],
  },
];

const MORE_LINKS = MORE_GROUPS.flatMap((g) => g.items);

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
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
  }, [pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const isPathMatch = (matchPaths: string[]) =>
    matchPaths.some((p) => (p === "/" ? pathname === "/" : pathname.startsWith(p)));

  const isMoreActive = MORE_LINKS.some((m) =>
    pathname.startsWith(m.href)
  );

  return (
    <header
      className={cn(
        "sticky top-0 left-0 right-0 z-50 w-full transition-all duration-300 border-b",
        "bg-[#070412]/80 backdrop-blur-xl",
        scrolled
          ? "border-purple-500/35 shadow-[0_10px_35px_-12px_rgba(147,51,234,0.4)]"
          : "border-purple-500/20"
      )}
    >
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 h-14 sm:h-[70px] flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Transparent Gold BorrowBeacon Logo */}
        <Link href="/" className="shrink-0 focus:outline-none min-w-0">
          <Logo showText size={38} responsiveHeader />
        </Link>

        {/* Center Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-1 rounded-full bg-[#120b24]/70 border border-purple-500/25 px-2 py-1.5 backdrop-blur-md shadow-[0_0_24px_-10px_rgba(168,85,247,0.4)]"
        >
          {CENTER_LINKS.map((item) => {
            const active = isPathMatch(item.matchPaths);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200",
                  active
                    ? "bg-gradient-to-r from-purple-600/80 to-violet-600/80 text-white shadow-[0_0_18px_-3px_rgba(168,85,247,0.75)] border border-purple-400/50"
                    : "text-purple-100/75 hover:text-white hover:bg-purple-500/15"
                )}
              >
                {item.label}
              </Link>
            );
          })}

          {/* More Dropdown */}
          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 inline-flex items-center gap-1",
                isMoreActive || moreOpen
                  ? "bg-purple-600/40 text-white border border-purple-400/45"
                  : "text-purple-100/75 hover:text-white hover:bg-purple-500/15"
              )}
            >
              <span>More</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  moreOpen && "rotate-180"
                )}
              />
            </button>

            {moreOpen && (
              <div className="absolute right-0 mt-3 w-72 max-h-[75vh] overflow-y-auto rounded-2xl bb-glass border border-purple-500/35 p-2.5 shadow-2xl z-50 space-y-2.5">
                {MORE_GROUPS.map((group) => (
                  <div key={group.groupLabel} className="space-y-1">
                    <p className="px-3 pt-1 text-[10px] font-bold uppercase tracking-widest text-purple-300/70">
                      {group.groupLabel}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={cn(
                            "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors",
                            active
                              ? "bg-purple-600/30 text-white border border-purple-400/40"
                              : "text-purple-100/80 hover:bg-purple-500/15 hover:text-white"
                          )}
                        >
                          <Icon className="h-4 w-4 text-purple-300 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Right: My Account + Mobile Menu Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/account"
            aria-label={authUser?.firstName ? `${authUser.firstName} Account` : "My Account"}
            className={cn(
              "inline-flex items-center gap-2 px-2 sm:px-3.5 py-1.5 sm:py-2 min-h-[40px] sm:min-h-[38px] rounded-full text-xs font-semibold transition-all duration-200 border",
              pathname.startsWith("/account") || pathname.startsWith("/login") || pathname.startsWith("/signup")
                ? "bb-purple-cta text-white border-purple-300/60"
                : "bg-[#140d28]/80 border-purple-500/35 text-purple-100 hover:border-purple-400/65 hover:text-white shadow-[0_0_18px_-8px_rgba(168,85,247,0.5)]"
            )}
          >
            <span className="h-6 w-6 rounded-full bg-purple-500/25 border border-purple-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <User className="h-3.5 w-3.5" />
            </span>
            <span className="hidden sm:inline">
              {authUser?.firstName ? authUser.firstName : "My Account"}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center p-2 sm:p-2.5 min-w-[40px] min-h-[40px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl border border-purple-500/35 bg-[#120b24]/80 text-purple-100 hover:text-white hover:border-purple-400/60 transition-colors"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Smooth Scrollable Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-x-0 top-14 bottom-0 bg-black/75 backdrop-blur-sm z-40 lg:hidden"
            aria-hidden="true"
          />
          <div className="fixed inset-x-0 top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto z-50 lg:hidden border-t border-purple-500/30 bg-[#090514] px-4 py-3.5 space-y-3 shadow-[0_24px_50px_-10px_rgba(0,0,0,0.98)]">
            <div className="grid grid-cols-2 gap-2">
              {CENTER_LINKS.map((item) => {
                const active = isPathMatch(item.matchPaths);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "px-2.5 py-2.5 min-h-[42px] flex items-center justify-center rounded-xl text-[13px] font-semibold transition-all border text-center",
                      active
                        ? "bb-purple-cta text-white border-purple-300/60"
                        : "bg-[#140d29]/80 border-purple-500/25 text-purple-100/90 hover:text-white hover:border-purple-400/45"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/account"
                className={cn(
                  "px-2.5 py-2.5 min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold transition-all border text-center",
                  pathname.startsWith("/account")
                    ? "bb-purple-cta text-white border-purple-300/60"
                    : "bg-[#140d29]/80 border-amber-400/30 text-amber-200 hover:border-amber-400/60"
                )}
              >
                <User className="h-3.5 w-3.5 shrink-0" />
                <span>{authUser?.firstName ? `${authUser.firstName} (Account)` : "My Account"}</span>
              </Link>
            </div>

            {MORE_GROUPS.map((group) => (
              <div key={group.groupLabel} className="pt-2.5 border-t border-purple-500/20 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-purple-300/75 px-0.5">
                  {group.groupLabel}
                </p>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-center gap-2 px-3 py-2.5 min-h-[42px] rounded-xl bg-[#110a22]/70 border border-purple-500/20 text-[13px] font-medium text-purple-100/90 hover:text-white hover:border-purple-400/45"
                      >
                        <Icon className="h-4 w-4 text-purple-300 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </header>
  );
}

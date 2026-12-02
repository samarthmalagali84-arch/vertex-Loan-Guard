"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { Sun, Moon, ShieldCheck, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Loan Scanner", href: "/scan" },
  { label: "SMS/WhatsApp", href: "/scan-messages" },
  { label: "APK Audit", href: "/scan-apk" },
  { label: "Call Detector", href: "/scan-calls" },
  { label: "My Applications", href: "/my-applications" },
  { label: "Student Loans", href: "/students" },
  { label: "Personal Loans", href: "/personal-loans" },
];

export function Header() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setIsLoggedIn(
      typeof window !== "undefined" && !!localStorage.getItem("vertex_auth_token")
    );
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <header
      className={cn(
        "sticky top-0 left-0 right-0 z-50 w-full transition-all duration-200 border-b",
        "bg-white/95 dark:bg-slate-950/95 backdrop-blur-md text-slate-900 dark:text-slate-100",
        scrolled
          ? "border-slate-200 dark:border-white/10 shadow-sm"
          : "border-slate-200/80 dark:border-white/10"
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <Link href="/" className="shrink-0 focus:outline-none">
          <Logo showText size={34} />
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Primary Navigation"
          className="hidden xl:flex items-center gap-0.5 rounded-full bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 px-1.5 py-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-white dark:bg-slate-800 text-[#3B44E0] dark:text-indigo-300 shadow-xs font-semibold"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {mounted && (
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </button>
          )}

          {isLoggedIn ? (
            <Link href="/my-applications" className="hidden sm:inline-block">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-medium"
              >
                Dashboard
              </Button>
            </Link>
          ) : (
            <Link href="/login" className="hidden sm:inline-block">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-medium"
              >
                Sign In
              </Button>
            </Link>
          )}

          <Link href="/scan" className="hidden sm:inline-block">
            <Button
              size="sm"
              className="rounded-lg text-white font-semibold text-xs px-4 shadow-sm hover:opacity-95 transition-opacity"
              style={{
                background:
                  "linear-gradient(135deg, #3B44E0 0%, #4953F5 60%, #7B5CF0 100%)",
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
              Scan App
            </Button>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden p-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive Tablet & Mobile Nav */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-white/10 shadow-lg px-4 py-4 space-y-1.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "block px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-indigo-50 dark:bg-indigo-950/60 text-[#3B44E0] dark:text-indigo-300 font-semibold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="pt-2 flex flex-wrap gap-2 border-t border-slate-100 dark:border-white/10">
            <Link
              href={isLoggedIn ? "/my-applications" : "/login"}
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 min-w-[140px]"
            >
              <Button variant="outline" className="w-full text-xs">
                {isLoggedIn ? "Dashboard" : "Sign In"}
              </Button>
            </Link>
            <Link
              href="/scan"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 min-w-[140px]"
            >
              <Button
                className="w-full text-white text-xs font-semibold"
                style={{
                  background:
                    "linear-gradient(135deg, #3B44E0 0%, #4953F5 60%, #7B5CF0 100%)",
                }}
              >
                <ShieldCheck className="h-4 w-4 mr-1.5" />
                Launch Loan Scanner
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

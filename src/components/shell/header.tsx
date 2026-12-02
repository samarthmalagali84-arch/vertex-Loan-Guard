"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { Sun, Moon, ShieldCheck, Menu, X, ArrowUpRight } from "lucide-react";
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
    setIsLoggedIn(typeof window !== "undefined" && !!localStorage.getItem("vertex_auth_token"));
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        scrolled
          ? "bg-background/80 backdrop-blur-xl border-b border-border/40 py-3 shadow-lg shadow-black/5"
          : "bg-transparent py-5"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        {/* Brand Logo */}
        <Logo size={40} />

        {/* Desktop Nav - Major Options Only */}
        <nav className="hidden md:flex items-center space-x-1 lg:space-x-2 rounded-full border border-border/50 bg-background/50 backdrop-blur-md px-4 py-1.5 shadow-sm">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href) && !item.href.includes("#");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200",
                  isActive
                    ? "bg-brand/15 text-brand font-semibold shadow-[0_0_12px_rgba(74,222,128,0.25)]"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right CTA & Controls */}
        <div className="flex items-center space-x-3">
          {/* Light/Dark Toggle */}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 rounded-full border border-border/60 bg-background/50 text-muted-foreground hover:text-foreground hover:border-brand/50 transition-all active:scale-95"
            aria-label="Toggle theme"
            suppressHydrationWarning
          >
            {!mounted ? (
              <span className="block h-4 w-4" />
            ) : theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-brand" />
            )}
          </button>

          {/* Auth Link */}
          {isLoggedIn ? (
            <Link href="/my-applications" className="hidden sm:inline-block">
              <Button variant="outline" size="sm" className="rounded-full text-xs font-semibold border-border/60">
                Dashboard
              </Button>
            </Link>
          ) : (
            <Link href="/login" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm" className="rounded-full text-xs font-semibold text-muted-foreground hover:text-foreground">
                Log In
              </Button>
            </Link>
          )}

          {/* Primary Action Button */}
          <Link href="/scan" className="hidden sm:inline-block">
            <Button
              variant="brand"
              size="sm"
              className="gap-1.5 rounded-full shadow-[0_0_15px_rgba(74,222,128,0.3)] hover:shadow-[0_0_25px_rgba(74,222,128,0.5)] transition-all font-semibold"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Scan App</span>
            </Button>
          </Link>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg border border-border text-foreground hover:bg-muted"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-border bg-background/95 backdrop-blur-2xl px-6 py-6 space-y-4">
          <div className="flex flex-col space-y-2">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-foreground hover:bg-brand/10 hover:text-brand flex items-center justify-between transition-colors"
              >
                <span>{item.label}</span>
                <ArrowUpRight className="h-4 w-4 opacity-50" />
              </Link>
            ))}
          </div>

          <div className="pt-4 border-t border-border/50">
            <Link
              href="/#scan"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full block"
            >
              <Button variant="brand" className="w-full gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4" />
                Scan Loan Application Now
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

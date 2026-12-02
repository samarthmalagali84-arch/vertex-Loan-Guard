"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollDownIcon } from "@/components/shell/scroll-down-icon";
import { siteConfig } from "@/data/config";
import { ShieldCheck, ArrowRight, Database, Search } from "lucide-react";

export function HeroSection() {
  return (
    <section className="relative min-h-[90vh] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 pt-8 pb-16 overflow-hidden">
      {/* Background radial gradient glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-4xl mx-auto text-center z-10 flex flex-col items-center">
        {/* Status Badge */}
        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Badge
            variant="glow"
            className="mb-6 px-4 py-1.5 text-xs font-mono font-medium tracking-wide flex items-center gap-2"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-brand" />
            </span>
            <span>ScamScope Threat Telemetry v2.4 Live</span>
          </Badge>
        </motion.div>

        {/* Main Heading with Bookman Font */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="font-serif text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-foreground leading-[1.1] max-w-4xl"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Autonomous Borrower Defense & Threat Intelligence
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-6 text-base sm:text-lg lg:text-xl text-muted-foreground leading-relaxed max-w-2xl font-sans"
        >
          {siteConfig.description.long}
        </motion.p>

        {/* Primary Call to Action buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-4"
        >
          <Link href="/#scan">
            <Button
              variant="brand"
              size="lg"
              className="gap-2 rounded-xl text-base font-semibold shadow-[0_0_20px_rgba(74,222,128,0.35)] hover:shadow-[0_0_35px_rgba(74,222,128,0.6)]"
            >
              <ShieldCheck className="h-5 w-5" />
              <span>Launch App Scanner</span>
            </Button>
          </Link>

          <Link href="/lenders">
            <Button
              variant="outline"
              size="lg"
              className="gap-2 rounded-xl text-base backdrop-blur-md"
            >
              <Search className="h-5 w-5 text-muted-foreground" />
              <span>Verified Lenders</span>
            </Button>
          </Link>

          <Link href="/trust">
            <Button
              variant="ghost"
              size="lg"
              className="gap-2 rounded-xl text-base text-muted-foreground hover:text-foreground"
            >
              <Database className="h-5 w-5 text-brand" />
              <span>Threat Datasets</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </motion.div>

        {/* Quick Provenance Metrics Strip */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-3xl"
        >
          <div className="p-4 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md">
            <div className="font-mono text-2xl font-bold text-foreground">101,975</div>
            <div className="text-xs text-muted-foreground mt-0.5">MH-100K Samples</div>
          </div>
          <div className="p-4 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md">
            <div className="font-mono text-2xl font-bold text-brand">1,476</div>
            <div className="text-xs text-muted-foreground mt-0.5">Storefront Signals</div>
          </div>
          <div className="p-4 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md">
            <div className="font-mono text-2xl font-bold text-foreground">311</div>
            <div className="text-xs text-muted-foreground mt-0.5">FinDroid Benchmarks</div>
          </div>
          <div className="p-4 rounded-2xl border border-border/50 bg-card/40 backdrop-blur-md">
            <div className="font-mono text-2xl font-bold text-sky-400">100%</div>
            <div className="text-xs text-muted-foreground mt-0.5">Corroborated Analysis</div>
          </div>
        </motion.div>

        {/* Scroll indicator */}
        <div className="mt-16">
          <ScrollDownIcon />
        </div>
      </div>
    </section>
  );
}

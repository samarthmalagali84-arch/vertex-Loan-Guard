"use client";

import React, { useState, useEffect } from "react";
import { Header } from "./header";
import { Footer } from "./footer";
import { MotionToggle } from "./motion-toggle";
import { MotionPreferences } from "./motion-preferences";
import { MotionNudge } from "./motion-nudge";
import { DevtoolsDetection } from "@/components/easter-eggs/devtools-detection";
import { NyanCat } from "@/components/easter-eggs/nyan-cat";
import { siteConfig } from "@/data/config";
import { Star } from "lucide-react";

function GithubIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

interface SiteFrameProps {
  children: React.ReactNode;
}

export function SiteFrame({ children }: SiteFrameProps) {
  const [stars, setStars] = useState<number | null>(null);
  const [prefModalOpen, setPrefModalOpen] = useState(false);

  useEffect(() => {
    // Optionally fetch GitHub stars
    const fetchStars = async () => {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${siteConfig.githubUsername}/${siteConfig.githubRepo}`
        );
        if (res.ok) {
          const data = await res.json();
          if (typeof data.stargazers_count === "number") {
            setStars(data.stargazers_count);
          }
        }
      } catch {
        // Quiet fallback if offline or rate limited
      }
    };
    fetchStars();
  }, []);

  return (
    <div className="relative min-h-screen flex flex-col bg-background text-foreground selection:bg-brand selection:text-black">
      {/* Devtools detection and Nyan easter eggs */}
      <DevtoolsDetection />
      <NyanCat />

      {/* Navigation Header */}
      <Header />

      {/* Main Page Content */}
      <main className="flex-1 w-full pt-20">
        {children}
      </main>

      {/* Floating Bottom Left: GitHub Stars Badge */}
      <div className="fixed bottom-5 left-5 z-40 hidden sm:flex items-center gap-2">
        <a
          href={`https://github.com/${siteConfig.githubUsername}/${siteConfig.githubRepo}`}
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-2 rounded-full border border-border/80 bg-background/80 px-3.5 py-1.5 text-xs font-medium backdrop-blur-md shadow-lg transition-all hover:border-brand/60 hover:shadow-[0_0_15px_rgba(74,222,128,0.25)]"
        >
          <GithubIcon className="h-3.5 w-3.5 group-hover:text-brand transition-colors" />
          <span>Star on GitHub</span>
          <div className="flex items-center gap-1 rounded-full bg-muted/80 px-2 py-0.5 text-[11px] font-mono text-foreground">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span>{stars !== null ? stars : "★"}</span>
          </div>
        </a>

        {/* Motion Quick Toggle */}
        <MotionToggle onOpenPreferences={() => setPrefModalOpen(true)} />
      </div>

      {/* Motion Nudge & Preferences Modal */}
      <MotionNudge />
      <MotionPreferences
        isOpen={prefModalOpen}
        onClose={() => setPrefModalOpen(false)}
      />

      {/* Global Footer */}
      <Footer />
    </div>
  );
}

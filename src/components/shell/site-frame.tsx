"use client";

import React, { useState, useEffect } from "react";
import { Header } from "./header";
import { Footer } from "./footer";
import { MotionToggle } from "./motion-toggle";
import { MotionPreferences } from "./motion-preferences";
import { DevtoolsDetection } from "@/components/easter-eggs/devtools-detection";
import { NyanCat } from "@/components/easter-eggs/nyan-cat";

interface SiteFrameProps {
  children: React.ReactNode;
}

export function SiteFrame({ children }: SiteFrameProps) {
  const [prefModalOpen, setPrefModalOpen] = useState(false);
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null);

  useEffect(() => {
    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        setToast(customEvent.detail);
        setTimeout(() => setToast(null), 5000);
      }
    };
    window.addEventListener("app-theme-toast", handleToast);
    return () => window.removeEventListener("app-theme-toast", handleToast);
  }, []);

  return (
    <div className="relative min-h-screen flex flex-col bg-background text-foreground selection:bg-brand/20">
      {/* Easter Eggs */}
      <DevtoolsDetection />
      <NyanCat />

      {/* Crisp White Sticky Navigation Bar */}
      <Header />

      {/* Theme Toast Banner */}
      {toast && (
        <div className="fixed bottom-20 right-4 sm:right-6 z-50 max-w-sm rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 px-4 py-3 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold tracking-tight text-slate-900 dark:text-white">
                {toast.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {toast.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs text-slate-400 hover:text-slate-700"
              aria-label="Close notification"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Main Content — sits flush beneath sticky white Header with zero gap */}
      <main className="flex-1 w-full">
        {children}
      </main>

      {/* Motion Quick Toggle (bottom-left desktop convenience) */}
      <div className="fixed bottom-4 left-4 z-40 hidden md:flex items-center gap-2">
        <MotionToggle onOpenPreferences={() => setPrefModalOpen(true)} />
      </div>

      {/* Motion Preferences Modal */}
      <MotionPreferences
        isOpen={prefModalOpen}
        onClose={() => setPrefModalOpen(false)}
      />

      {/* Global Footer */}
      <Footer />
    </div>
  );
}

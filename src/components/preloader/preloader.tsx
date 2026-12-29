"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui/logo";

export function Preloader() {
  const [visible, setVisible] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const seen = sessionStorage.getItem("bb_welcome_intro_seen");
      if (seen) return;
      sessionStorage.setItem("bb_welcome_intro_seen", "1");
    } catch {
      return;
    }

    setVisible(true);
    const timer = window.setTimeout(
      () => setVisible(false),
      reducedMotion ? 450 : 1850
    );
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (!visible || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="welcome-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -18 }}
          transition={{ duration: reducedMotion ? 0.18 : 0.36, ease: "easeInOut" }}
          role="dialog"
          aria-label="BorrowBeacon Welcome Intro"
        >
          <div className="welcome-pulse" />
          <div className="welcome-pulse welcome-pulse-two" />

          <button
            type="button"
            className="welcome-skip"
            onClick={() => setVisible(false)}
          >
            <span>Skip intro</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <div className="welcome-content">
            <motion.div
              className="welcome-emblem"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                duration: reducedMotion ? 0.2 : 0.58,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Logo size={48} />
              <span className="welcome-emblem-halo" />
            </motion.div>

            <motion.p
              className="welcome-tagline"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: reducedMotion ? 0 : 0.25 }}
            >
              CHECK BEFORE YOU BORROW
            </motion.p>

            <motion.div
              className="welcome-status"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: reducedMotion ? 0 : 0.45 }}
            >
              <span className="welcome-status-dot" />
              <span>Initializing RBI CIMS &amp; AI Scam Shield...</span>
            </motion.div>

            <div className="welcome-progress">
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: reducedMotion ? 0.12 : 1.15,
                  delay: reducedMotion ? 0 : 0.25,
                  ease: "easeInOut",
                }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X } from "lucide-react";

export function MotionNudge() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem("vertex-motion-nudge-dismissed");
    if (!dismissed) {
      const timer = setTimeout(() => setVisible(true), 4000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    localStorage.setItem("vertex-motion-nudge-dismissed", "true");
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 15, scale: 0.95 }}
          className="fixed bottom-6 right-6 z-40 max-w-xs rounded-2xl border border-brand/40 bg-background/90 p-4 shadow-xl backdrop-blur-md"
        >
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-brand/10 p-2 text-brand">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex-1 text-xs">
              <p className="font-semibold text-foreground">Interactive 3D Keyboard</p>
              <p className="mt-0.5 text-muted-foreground leading-relaxed">
                Click or type any keyboard shortcut to explore threat signals & skills in real-time.
              </p>
            </div>
            <button
              onClick={handleDismiss}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export function Preloader() {
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => setLoading(false), 300);
          return 100;
        }
        const diff = Math.floor(Math.random() * 15) + 5;
        return Math.min(prev + diff, 100);
      });
    }, 40);

    return () => clearInterval(timer);
  }, []);

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          key="preloader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -20, transition: { duration: 0.6, ease: "easeInOut" } }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black"
        >
          <div className="flex flex-col items-center space-y-6">
            {/* Geometric K Symbol from Brand Logo */}
            <motion.div
              animate={{
                scale: [1, 1.05, 1],
                filter: [
                  "drop-shadow(0 0 10px rgba(74,222,128,0.4))",
                  "drop-shadow(0 0 25px rgba(74,222,128,0.8))",
                  "drop-shadow(0 0 10px rgba(74,222,128,0.4))",
                ],
              }}
              transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
              className="relative flex items-center justify-center"
            >
              <svg
                width="64"
                height="64"
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M15 15 H48 V48 L78 18 H95 L60 52 L95 85 H76 L48 57 V85 H15 Z"
                  fill="#78D800"
                />
                <path
                  d="M50 48 L75 30 L64 54 L75 75 Z"
                  fill="#000000"
                />
              </svg>
            </motion.div>

            {/* Brand Title */}
            <div className="text-center">
              <span className="font-heading text-2xl font-black tracking-widest text-white">
                VERTEX
              </span>
              <p className="mt-1 text-[11px] uppercase tracking-widest text-brand font-medium">
                Autonomous Security Intelligence
              </p>
            </div>

            {/* Progress bar */}
            <div className="w-56 overflow-hidden rounded-full bg-white/10 p-0.5">
              <motion.div
                className="h-1 rounded-full bg-brand shadow-[0_0_10px_#4ade80]"
                style={{ width: `${progress}%` }}
                transition={{ ease: "easeOut" }}
              />
            </div>

            <span className="font-mono text-xs text-muted-foreground">
              {progress}%
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

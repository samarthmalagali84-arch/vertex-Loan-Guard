"use client";

import React from "react";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";

export function ScrollDownIcon() {
  const handleScrollDown = () => {
    window.scrollTo({
      top: window.innerHeight * 0.9,
      behavior: "smooth",
    });
  };

  return (
    <motion.button
      onClick={handleScrollDown}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.5, duration: 0.8 }}
      className="group flex flex-col items-center gap-1.5 text-muted-foreground hover:text-brand transition-colors cursor-pointer select-none"
      aria-label="Scroll down to explore"
    >
      <span className="text-[10px] uppercase font-mono tracking-widest text-muted-foreground group-hover:text-brand transition-colors">
        Scroll To Explore
      </span>
      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
        className="flex items-center justify-center rounded-full border border-border/80 bg-background/50 p-1.5 shadow-sm group-hover:border-brand/50 group-hover:shadow-[0_0_12px_rgba(74,222,128,0.3)] transition-all"
      >
        <ChevronDown className="h-4 w-4" />
      </motion.div>
    </motion.button>
  );
}

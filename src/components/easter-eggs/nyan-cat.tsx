"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

export function NyanCat() {
  const [active, setActive] = useState(false);
  const buffer = React.useRef("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      buffer.current += e.key.toLowerCase();
      if (buffer.current.length > 4) {
        buffer.current = buffer.current.slice(-4);
      }
      if (buffer.current === "nyan") {
        setActive(true);
        setTimeout(() => setActive(false), 5000);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ x: "-100vw", y: "30vh" }}
          animate={{ x: "120vw", y: "30vh" }}
          exit={{ opacity: 0 }}
          transition={{ duration: 4.5, ease: "linear" }}
          className="pointer-events-none fixed z-[99999] flex items-center select-none"
        >
          {/* Rainbow trail */}
          <div className="h-8 w-48 bg-gradient-to-r from-red-500 via-yellow-400 via-green-400 via-blue-500 to-purple-500 rounded-l-full shadow-lg opacity-80" />
          {/* Pixel Cat Emoji / Icon */}
          <div className="text-3xl filter drop-shadow-[0_0_10px_rgba(255,255,255,0.8)]">
            🐱✨
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

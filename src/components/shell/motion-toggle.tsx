"use client";

import React, { useState, useEffect } from "react";
import { Sparkles, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

export function MotionToggle({
  onOpenPreferences,
}: {
  onOpenPreferences: () => void;
}) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const isReduced = document.documentElement.classList.contains("reduce-motion");
    setReducedMotion(isReduced);
  }, []);

  const toggleMotion = () => {
    const next = !reducedMotion;
    setReducedMotion(next);
    if (next) {
      document.documentElement.classList.add("reduce-motion");
      localStorage.setItem("vertex-reduced-motion", "true");
    } else {
      document.documentElement.classList.remove("reduce-motion");
      localStorage.setItem("vertex-reduced-motion", "false");
    }
  };

  return (
    <div className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 backdrop-blur-md p-1 shadow-sm">
      <button
        onClick={toggleMotion}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition-all",
          !reducedMotion
            ? "bg-brand/20 text-brand font-medium shadow-[0_0_8px_rgba(74,222,128,0.2)]"
            : "text-muted-foreground hover:text-foreground"
        )}
        title={reducedMotion ? "Enable full animations" : "Disable heavy animations"}
      >
        <Sparkles className="h-3 w-3" />
        <span className="hidden sm:inline">{reducedMotion ? "Motion: Off" : "Motion: On"}</span>
      </button>

      <button
        onClick={onOpenPreferences}
        className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
        title="Motion & Performance Settings"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

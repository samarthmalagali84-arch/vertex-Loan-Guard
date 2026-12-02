import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showText?: boolean;
  size?: number;
}

/**
 * Brand Logo component:
 * - Symbol: Stylized geometric lime green emblem (K-polygon) exactly matching reference
 * - Name: "VERTEX" in bold modern geometric font with tagline "DEALS WITH SCAMS"
 */
export function Logo({ className, showText = true, size = 38 }: LogoProps) {
  return (
    <Link
      href="/"
      className={cn(
        "group flex items-center gap-3 transition-transform duration-200 active:scale-95",
        className
      )}
      aria-label="VERTEX Home"
    >
      {/* Lime Green Geometric K Symbol Emblem */}
      <div
        className="relative flex items-center justify-center shrink-0 rounded-lg p-0.5"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 100 100"
          width="100%"
          height="100%"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_0_8px_rgba(132,204,22,0.4)] group-hover:drop-shadow-[0_0_12px_rgba(132,204,22,0.8)] transition-all duration-300"
        >
          {/* Main green geometric emblem */}
          <polygon
            points="12,12 50,12 50,44 76,14 96,14 62,50 96,86 76,86 50,56 50,88 12,88"
            fill="#84cc16"
          />
          {/* Inner negative cut */}
          <polygon
            points="50,44 76,14 62,50 76,86 50,56"
            fill="#09090b"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col">
          <span
            className="text-xl font-bold tracking-wider text-foreground uppercase group-hover:text-brand transition-colors leading-none"
            style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
          >
            VERTEX
          </span>
          <span className="text-[8.5px] font-bold tracking-[0.22em] text-lime-400 uppercase opacity-95 leading-tight mt-0.5">
            DEALS WITH SCAMS
          </span>
        </div>
      )}
    </Link>
  );
}

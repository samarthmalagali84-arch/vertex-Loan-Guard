"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showText?: boolean;
  size?: number;
  compact?: boolean;
}

export function Logo({ className, showText = true, size = 38, compact = false }: LogoProps) {
  const gradId = React.useId();

  return (
    <div className={cn("inline-flex items-center gap-3 select-none bg-transparent", className)}>
      {/* Transparent Gold BorrowBeacon Shield + Signal Emblem */}
      <div
        className="relative flex items-center justify-center shrink-0 bg-transparent"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_0_12px_rgba(245,158,11,0.42)]"
        >
          <defs>
            <linearGradient id={`${gradId}-gold`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="48%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={`${gradId}-shine`} x1="12" y1="8" x2="36" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="100%" stopColor="#FBBF24" />
            </linearGradient>
          </defs>

          {/* Outer Gold Shield Crest (transparent interior) */}
          <path
            d="M24 3L7 10.2V23.2C7 34.1 14.3 42.9 24 45.5C33.7 42.9 41 34.1 41 23.2V10.2L24 3Z"
            stroke={`url(#${gradId}-gold)`}
            strokeWidth="2.4"
            strokeLinejoin="round"
            fill="rgba(245, 158, 11, 0.06)"
          />

          {/* Inner Geometric Beacon Beam */}
          <path
            d="M24 11.5L32.5 19.5L24 37.5L15.5 19.5L24 11.5Z"
            stroke={`url(#${gradId}-shine)`}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />

          {/* Beacon Signal Core */}
          <circle cx="24" cy="20" r="2.7" fill={`url(#${gradId}-gold)`} />

          {/* Signal Waves */}
          <path
            d="M17.2 14.6C19.1 12.7 21.5 11.7 24 11.7C26.5 11.7 28.9 12.7 30.8 14.6"
            stroke="#FDE68A"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col leading-none bg-transparent">
          <span
            className={cn(
              "font-extrabold tracking-[0.06em] uppercase bb-gold-text",
              compact ? "text-sm" : "text-[16px] sm:text-[17px]"
            )}
          >
            BorrowBeacon
          </span>
          <span className="text-[9px] font-semibold tracking-[0.2em] uppercase text-amber-200/80 mt-0.5">
            Check Before You Borrow
          </span>
        </div>
      )}
    </div>
  );
}

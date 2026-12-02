"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showText?: boolean;
  size?: number;
}

export function Logo({ className, showText = true, size = 36 }: LogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className="relative flex items-center justify-center rounded-xl text-white shadow-sm shrink-0"
        style={{
          width: size,
          height: size,
          background: "linear-gradient(135deg, #3B44E0 0%, #5E66F7 55%, #7B5CF0 100%)",
        }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.56)}
          height={Math.round(size * 0.56)}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.5L4 6V11.8C4 16.95 7.41 21.74 12 23C16.59 21.74 20 16.95 20 11.8V6L12 2.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M9 10.5L12 15.5L15.5 9.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            VERTEX
          </span>
          <span className="text-[9px] font-semibold tracking-[0.16em] uppercase text-[#4953F5] dark:text-indigo-300 mt-0.5">
            Deals With Scams
          </span>
        </div>
      )}
    </div>
  );
}

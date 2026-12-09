"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showText?: boolean;
  size?: number;
  compact?: boolean;
  responsiveHeader?: boolean;
}

export function Logo({
  className,
  size = 38,
  compact = false,
  responsiveHeader = false,
}: LogoProps) {
  const heightPx = compact ? 30 : size;

  return (
    <div
      className={cn(
        "inline-flex items-center select-none bg-transparent shrink-0",
        className
      )}
    >
      <img
        src="/images/borrowbeacon-logo.png"
        alt="BorrowBeacon — Check Before You Borrow"
        width={774}
        height={250}
        className={cn(
          "w-auto object-contain bg-transparent",
          responsiveHeader &&
            "h-7 min-[375px]:h-8 sm:h-10"
        )}
        style={responsiveHeader ? undefined : { height: heightPx }}
      />
    </div>
  );
}

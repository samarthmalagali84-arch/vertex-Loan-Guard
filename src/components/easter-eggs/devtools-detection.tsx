"use client";

import { useEffect } from "react";
import { useDevtoolsOpen } from "@/hooks/use-devtools-open";

export function DevtoolsDetection() {
  const isOpen = useDevtoolsOpen();

  useEffect(() => {
    if (isOpen) {
      console.log(
        "%c⚡ VERTEX DEFENSE CORE ACCESSED ⚡\n%cScamScope Threat Telemetry Engine initialized.\nInterested in fintech defense or security research? Contact: contact@vertex-scams.org",
        "color: #4ade80; font-size: 16px; font-weight: bold; background: #000; padding: 8px 12px; border-radius: 6px;",
        "color: #94a3b8; font-size: 12px; line-height: 1.6;"
      );
    }
  }, [isOpen]);

  return null;
}

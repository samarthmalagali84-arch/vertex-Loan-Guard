"use client";

import { useState, useEffect } from "react";

export function useDevtoolsOpen(): boolean {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const threshold = 160;
    const check = () => {
      const widthThreshold = window.outerWidth - window.innerWidth > threshold;
      const heightThreshold = window.outerHeight - window.innerHeight > threshold;
      const devtoolsDetected = widthThreshold || heightThreshold;
      setIsOpen(devtoolsDetected);
    };

    window.addEventListener("resize", check);
    check();

    return () => window.removeEventListener("resize", check);
  }, []);

  return isOpen;
}

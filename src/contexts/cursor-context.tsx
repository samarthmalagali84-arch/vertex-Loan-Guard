"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { MousePosition } from "@/types";

interface CursorContextType {
  position: MousePosition;
  isHovered: boolean;
  hoverType: string | null;
  setHovered: (hovered: boolean, type?: string | null) => void;
}

const CursorContext = createContext<CursorContextType>({
  position: { x: 0, y: 0, normalizedX: 0, normalizedY: 0 },
  isHovered: false,
  hoverType: null,
  setHovered: () => {},
});

export function CursorProvider({ children }: { children: React.ReactNode }) {
  const [position, setPosition] = useState<MousePosition>({
    x: 0,
    y: 0,
    normalizedX: 0,
    normalizedY: 0,
  });
  const [isHovered, setIsHovered] = useState(false);
  const [hoverType, setHoverType] = useState<string | null>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const { clientX, clientY } = e;
      const normalizedX = (clientX / window.innerWidth) * 2 - 1;
      const normalizedY = -(clientY / window.innerHeight) * 2 + 1;
      setPosition({ x: clientX, y: clientY, normalizedX, normalizedY });
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const setHovered = (hovered: boolean, type: string | null = null) => {
    setIsHovered(hovered);
    setHoverType(type);
  };

  return (
    <CursorContext.Provider value={{ position, isHovered, hoverType, setHovered }}>
      {children}
    </CursorContext.Provider>
  );
}

export function useCursor() {
  return useContext(CursorContext);
}

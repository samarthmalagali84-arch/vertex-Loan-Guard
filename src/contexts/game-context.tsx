"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import type { KeyWearState } from "@/types";

interface GameContextType {
  wearMap: Record<string, KeyWearState>;
  wearState: Record<string, number>;
  activeKey: string | null;
  totalPresses: number;
  pressKey: (keyId: string) => void;
  releaseKey: (keyId: string) => void;
  registerKeypress: (keyId: string) => void;
  isKeyPressed: (shortcut: string) => boolean;
  resetWear: () => void;
}

const GameContext = createContext<GameContextType>({
  wearMap: {},
  wearState: {},
  activeKey: null,
  totalPresses: 0,
  pressKey: () => {},
  releaseKey: () => {},
  registerKeypress: () => {},
  isKeyPressed: () => false,
  resetWear: () => {},
});

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [wearMap, setWearMap] = useState<Record<string, KeyWearState>>({});
  const [wearState, setWearState] = useState<Record<string, number>>({});
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());
  const [totalPresses, setTotalPresses] = useState(0);

  // Load wear map from localStorage if available
  useEffect(() => {
    try {
      const saved = localStorage.getItem("vertex_keyboard_wear");
      if (saved) {
        const parsed = JSON.parse(saved);
        setWearMap(parsed);
        const stateMap: Record<string, number> = {};
        Object.entries(parsed).forEach(([k, v]) => {
          stateMap[k] = (v as KeyWearState).pressCount || 0;
        });
        setWearState(stateMap);
      }
    } catch {
      // Ignore
    }
  }, []);

  const pressKey = useCallback((keyId: string) => {
    setActiveKey(keyId);
    setTotalPresses((prev) => prev + 1);
    setWearState((prev) => ({
      ...prev,
      [keyId]: (prev[keyId] || 0) + 1,
    }));
    setWearMap((prev) => {
      const current = prev[keyId] || { pressCount: 0, lastPressed: 0, heat: 0 };
      const updated = {
        ...prev,
        [keyId]: {
          pressCount: current.pressCount + 1,
          lastPressed: Date.now(),
          heat: Math.min(1, current.heat + 0.25),
        },
      };
      try {
        localStorage.setItem("vertex_keyboard_wear", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const registerKeypress = useCallback((shortcut: string) => {
    pressKey(shortcut);
  }, [pressKey]);

  const releaseKey = useCallback((keyId: string) => {
    setActiveKey((current) => (current === keyId ? null : current));
  }, []);

  const isKeyPressed = useCallback((shortcut: string) => {
    return pressedKeys.has(shortcut) || activeKey === shortcut;
  }, [pressedKeys, activeKey]);

  const resetWear = useCallback(() => {
    setWearMap({});
    setWearState({});
    setTotalPresses(0);
    try {
      localStorage.removeItem("vertex_keyboard_wear");
    } catch {}
  }, []);

  // Listen to physical keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      setPressedKeys((prev) => new Set(prev).add(e.code));
      pressKey(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
      releaseKey(e.code);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [pressKey, releaseKey]);

  return (
    <GameContext.Provider
      value={{
        wearMap,
        wearState,
        activeKey,
        totalPresses,
        pressKey,
        releaseKey,
        registerKeypress,
        isKeyPressed,
        resetWear,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  return useContext(GameContext);
}

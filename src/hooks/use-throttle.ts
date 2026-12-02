"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/**
 * useThrottle hook: throttles a state value so it only updates at most once every intervalMs.
 */
export function useThrottle<T>(value: T, intervalMs = 200): T {
  const [throttledValue, setThrottledValue] = useState<T>(value);
  const lastRan = useRef<number>(Date.now());

  useEffect(() => {
    const handler = setTimeout(() => {
      if (Date.now() - lastRan.current >= intervalMs) {
        setThrottledValue(value);
        lastRan.current = Date.now();
      }
    }, intervalMs - (Date.now() - lastRan.current));

    return () => {
      clearTimeout(handler);
    };
  }, [value, intervalMs]);

  return throttledValue;
}

/**
 * useThrottledCallback: wraps a function with a leading/trailing throttle.
 */
export function useThrottledCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay = 200
): (...args: Args) => void {
  const lastRan = useRef<number>(0);
  const timer = useRef<NodeJS.Timeout | null>(null);

  return useCallback(
    (...args: Args) => {
      const now = Date.now();
      if (now - lastRan.current >= delay) {
        lastRan.current = now;
        callback(...args);
      } else {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          lastRan.current = Date.now();
          callback(...args);
        }, delay - (now - lastRan.current));
      }
    },
    [callback, delay]
  );
}

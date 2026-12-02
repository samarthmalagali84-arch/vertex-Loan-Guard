"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { themeDisclaimers } from "@/data/constants";

// Suppress the React 19 / Next.js 16 development false-positive warning for next-themes' inline script
if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    if (
      typeof args[0] === "string" &&
      args[0].includes("Encountered a script tag while rendering React component")
    ) {
      return;
    }
    originalConsoleError.apply(console, args);
  };
}

interface ThemeProviderProps {
  children: React.ReactNode;
}

function ThemeDisclaimerWatcher() {
  const { theme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const prevTheme = React.useRef<string | undefined>(undefined);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted || !theme) return;

    if (prevTheme.current !== undefined && prevTheme.current !== theme) {
      const disclaimer =
        theme === "dark" ? themeDisclaimers.dark : themeDisclaimers.light;
      
      // Dispatch a custom event or console notice for theme change
      if (typeof window !== "undefined") {
        const toastEvent = new CustomEvent("app-theme-toast", {
          detail: {
            title: disclaimer.title,
            description: disclaimer.description,
          },
        });
        window.dispatchEvent(toastEvent);
      }
    }
    prevTheme.current = theme;
  }, [theme, mounted]);

  return null;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <ThemeDisclaimerWatcher />
      {children}
    </NextThemesProvider>
  );
}

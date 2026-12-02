"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { themeDisclaimers } from "@/data/constants";

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>;

function ThemeListener() {
  const { theme } = useTheme();
  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const message =
      theme === "dark" ? themeDisclaimers.dark : themeDisclaimers.light;

    const toastEvent = new CustomEvent("app-theme-toast", {
      detail: {
        title: theme === "dark" ? "Dark Mode Activated" : "Light Mode Activated",
        description: message,
      },
    });
    window.dispatchEvent(toastEvent);
  }, [theme]);

  return null;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      <ThemeListener />
      {children}
    </NextThemesProvider>
  );
}

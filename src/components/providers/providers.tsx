"use client";

import React, { useEffect, useState } from "react";
import { ThemeProvider } from "./theme-provider";
import { SmoothScrollProvider } from "./smooth-scroll-provider";
import { CursorProvider } from "@/contexts/cursor-context";
import { GameProvider } from "@/contexts/game-context";
import { SocketProvider } from "@/contexts/socket-context";
import {
  ToastProvider,
  ToastViewport,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastClose,
} from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";

interface AppToastItem {
  id: string;
  title: string;
  description: string;
}

function GlobalToastContainer() {
  const [toasts, setToasts] = useState<AppToastItem[]>([]);

  useEffect(() => {
    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent<{ title: string; description: string }>;
      if (customEvent.detail) {
        const id = Math.random().toString(36).substring(2, 9);
        setToasts((prev) => [
          ...prev,
          {
            id,
            title: customEvent.detail.title,
            description: customEvent.detail.description,
          },
        ]);
      }
    };

    window.addEventListener("app-theme-toast", handleToast);
    return () => window.removeEventListener("app-theme-toast", handleToast);
  }, []);

  return (
    <>
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          variant="brand"
          onOpenChange={(open) => {
            if (!open) {
              setToasts((prev) => prev.filter((t) => t.id !== toast.id));
            }
          }}
        >
          <div className="grid gap-1">
            <ToastTitle>{toast.title}</ToastTitle>
            <ToastDescription>{toast.description}</ToastDescription>
          </div>
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={200}>
        <ToastProvider swipeDirection="right">
          <CursorProvider>
            <GameProvider>
              <SocketProvider>
                <SmoothScrollProvider>
                  {children}
                  <GlobalToastContainer />
                </SmoothScrollProvider>
              </SocketProvider>
            </GameProvider>
          </CursorProvider>
        </ToastProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}

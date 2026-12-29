"use client";

import React from "react";
import { Header } from "./header";
import { Footer } from "./footer";
import { Preloader } from "@/components/preloader/preloader";

interface SiteFrameProps {
  children: React.ReactNode;
}

export function SiteFrame({ children }: SiteFrameProps) {
  return (
    <div className="app-shell relative min-h-screen flex flex-col bg-[#f8fafc] text-slate-900">
      <Preloader />
      <Header />
      <main className="flex-1 w-full relative z-10">{children}</main>
      <Footer />
    </div>
  );
}

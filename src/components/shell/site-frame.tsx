"use client";

import React from "react";
import { Header } from "./header";
import { Footer } from "./footer";

interface SiteFrameProps {
  children: React.ReactNode;
}

export function SiteFrame({ children }: SiteFrameProps) {
  return (
    <div className="relative min-h-screen flex flex-col bg-[#05030a] text-white">
      <Header />
      <main className="flex-1 w-full relative">{children}</main>
      <Footer />
    </div>
  );
}

"use client";

import React from "react";
import { Header } from "./header";
import { Footer } from "./footer";
import { PurpleCubesHero } from "@/components/background/purple-cubes-hero";

interface SiteFrameProps {
  children: React.ReactNode;
}

export function SiteFrame({ children }: SiteFrameProps) {
  return (
    <div className="relative min-h-screen flex flex-col bg-transparent text-white">
      <PurpleCubesHero />
      <Header />
      <main className="flex-1 w-full relative z-10">{children}</main>
      <Footer />
    </div>
  );
}

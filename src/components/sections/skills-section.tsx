"use client";

import React from "react";
import { InteractiveKeyboard } from "@/components/keyboard/keyboard";
import { Badge } from "@/components/ui/badge";
import { Cpu, ShieldAlert, Sparkles, Layers } from "lucide-react";

export function SkillsSection() {
  return (
    <section id="skills" className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex flex-col items-center text-center mb-10">
        <Badge variant="brand" className="mb-3 px-3 py-1 font-mono text-xs">
          <Layers className="h-3 w-3 mr-1" />
          Technical Telemetry & Stack
        </Badge>

        <h2
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Interactive Chibi 3D Keyboard
        </h2>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed font-sans">
          Each tactile switch represents a technical pillar powering VERTEX and ScamScope. Tap or click keycaps to inspect deep telemetry capabilities.
        </p>
      </div>

      {/* The 3D Keyboard Canvas & Scene */}
      <InteractiveKeyboard />
    </section>
  );
}

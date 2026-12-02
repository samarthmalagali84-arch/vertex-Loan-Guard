"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { X, Sparkles, Cpu, Gauge, Zap } from "lucide-react";
import { usePerfProfile } from "@/hooks/use-perf-profile";

interface MotionPreferencesProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MotionPreferences({ isOpen, onClose }: MotionPreferencesProps) {
  const perf = usePerfProfile();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-0 duration-200">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl text-card-foreground">
        <div className="flex items-center justify-between pb-4 border-b border-border/60">
          <div className="flex items-center gap-2">
            <SlidersIcon className="h-5 w-5 text-brand" />
            <h3 className="font-heading text-lg font-bold">Motion & Graphics Tier</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="py-4 space-y-4 text-sm">
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40">
            <div className="flex items-center gap-2.5">
              <Cpu className="h-4 w-4 text-brand" />
              <div>
                <p className="font-semibold text-xs text-foreground">Hardware Concurrency</p>
                <p className="text-[11px] text-muted-foreground">{perf.hardwareConcurrency} logical CPU cores detected</p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold uppercase text-brand bg-brand/10 px-2 py-0.5 rounded-full">
              {perf.tier} Tier
            </span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40">
            <div className="flex items-center gap-2.5">
              <Gauge className="h-4 w-4 text-sky-400" />
              <div>
                <p className="font-semibold text-xs text-foreground">Particle Density</p>
                <p className="text-[11px] text-muted-foreground">Adjusted dynamically for smooth 60fps</p>
              </div>
            </div>
            <span className="font-mono text-xs">{perf.maxParticles} nodes</span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/40">
            <div className="flex items-center gap-2.5">
              <Zap className="h-4 w-4 text-amber-400" />
              <div>
                <p className="font-semibold text-xs text-foreground">3D Canvas DPR</p>
                <p className="text-[11px] text-muted-foreground">Device pixel ratio scaling</p>
              </div>
            </div>
            <span className="font-mono text-xs">{perf.dpr}x</span>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <Button variant="brand" size="sm" onClick={onClose} className="rounded-xl px-5">
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}

function SlidersIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="4" x2="4" y1="21" y2="14" />
      <line x1="4" x2="4" y1="10" y2="3" />
      <line x1="12" x2="12" y1="21" y2="12" />
      <line x1="12" x2="12" y1="8" y2="3" />
      <line x1="20" x2="20" y1="21" y2="16" />
      <line x1="20" x2="20" y1="12" y2="3" />
      <line x1="1" x2="7" y1="14" y2="14" />
      <line x1="9" x2="15" y1="8" y2="8" />
      <line x1="17" x2="23" y1="16" y2="16" />
    </svg>
  );
}

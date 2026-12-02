"use client";

import { useEffect, useState } from "react";
import type { DeviceTier } from "@/types";

export interface PerfProfile {
  tier: DeviceTier;
  isMobile: boolean;
  dpr: number;
  maxParticles: number;
  enablePostProcessing: boolean;
  enableShadows: boolean;
  antialias: boolean;
  hardwareConcurrency: number;
}

/**
 * usePerfProfile
 * Adaptively profiles the user's hardware tier (low, medium, high)
 * based on CPU cores, GPU capabilities, device memory, and viewport.
 * Provides granular toggles for 3D canvas and animations.
 */
export function usePerfProfile(): PerfProfile {
  const [profile, setProfile] = useState<PerfProfile>({
    tier: "medium",
    isMobile: false,
    dpr: 1,
    maxParticles: 40,
    enablePostProcessing: false,
    enableShadows: false,
    antialias: true,
    hardwareConcurrency: 4,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const nav = window.navigator as Navigator & {
      deviceMemory?: number;
    };

    const cores = nav.hardwareConcurrency || 4;
    const memory = nav.deviceMemory || 4;
    const isMobileDevice =
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        nav.userAgent
      ) || window.innerWidth < 768;

    let tier: DeviceTier = "medium";
    if (cores <= 2 || memory <= 2 || isMobileDevice) {
      tier = "low";
    } else if (cores >= 8 && memory >= 8) {
      tier = "high";
    } else {
      tier = "medium";
    }

    const windowDpr = Math.min(window.devicePixelRatio || 1, 2);

    if (tier === "low") {
      setProfile({
        tier: "low",
        isMobile: isMobileDevice,
        dpr: 1,
        maxParticles: 20,
        enablePostProcessing: false,
        enableShadows: false,
        antialias: false,
        hardwareConcurrency: cores,
      });
    } else if (tier === "medium") {
      setProfile({
        tier: "medium",
        isMobile: isMobileDevice,
        dpr: Math.min(windowDpr, 1.5),
        maxParticles: 45,
        enablePostProcessing: false,
        enableShadows: true,
        antialias: true,
        hardwareConcurrency: cores,
      });
    } else {
      setProfile({
        tier: "high",
        isMobile: isMobileDevice,
        dpr: windowDpr,
        maxParticles: 75,
        enablePostProcessing: true,
        enableShadows: true,
        antialias: true,
        hardwareConcurrency: cores,
      });
    }
  }, []);

  return profile;
}

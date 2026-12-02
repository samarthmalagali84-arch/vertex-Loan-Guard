"use client";

import React, { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows, Environment } from "@react-three/drei";
import { KeyboardScene } from "./keyboard-scene";
import { SkillItem } from "@/data/constants";
import { usePerfProfile } from "@/hooks/use-perf-profile";

interface KeyboardCanvasProps {
  onSelectSkill: (skill: SkillItem) => void;
  selectedSkill: SkillItem | null;
}

export function KeyboardCanvas({
  onSelectSkill,
  selectedSkill,
}: KeyboardCanvasProps) {
  const perf = usePerfProfile();

  return (
    <div className="relative w-full h-[440px] sm:h-[520px] md:h-[600px] flex items-center justify-center select-none">
      <Canvas
        camera={{ position: [0, 6.5, 7.8], fov: 42 }}
        dpr={perf.dpr}
        gl={{
          powerPreference: "high-performance",
          antialias: perf.antialias,
        }}
      >
        <ambientLight intensity={0.8} />
        <directionalLight
          position={[5, 12, 8]}
          intensity={1.8}
          castShadow={perf.enableShadows}
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight position={[-6, 4, -4]} intensity={0.6} color="#4ade80" />
        <pointLight position={[6, 4, 4]} intensity={0.4} color="#38bdf8" />

        <Suspense fallback={null}>
          <KeyboardScene
            onSelectSkill={onSelectSkill}
            selectedSkill={selectedSkill}
          />
          {perf.enableShadows && (
            <ContactShadows
              position={[0, -0.65, 0]}
              opacity={0.6}
              scale={16}
              blur={1.8}
              far={6}
            />
          )}
        </Suspense>

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 2.3}
          minAzimuthAngle={-Math.PI / 6}
          maxAzimuthAngle={Math.PI / 6}
          dampingFactor={0.05}
        />
      </Canvas>
    </div>
  );
}

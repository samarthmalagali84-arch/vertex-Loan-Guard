"use client";

import React, { useRef, useState, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { Text, Float } from "@react-three/drei";
import * as THREE from "three";
import { SKILLS, SkillItem } from "@/data/constants";
import { useGame } from "@/contexts/game-context";
import { keyboardAudio } from "./keyboard-audio";

interface KeycapProps {
  skill: SkillItem;
  position: [number, number, number];
  size?: [number, number, number];
  onSelect: (skill: SkillItem) => void;
  isSelected: boolean;
}

function Keycap({ skill, position, size = [0.92, 0.45, 0.92], onSelect, isSelected }: KeycapProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const { isKeyPressed, registerKeypress, wearState } = useGame();
  const pressed = isKeyPressed(skill.shortcut);
  const wear = wearState[skill.id] || 0;

  // Animate press down
  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const targetY = pressed ? position[1] - 0.15 : hovered ? position[1] + 0.05 : position[1];
    meshRef.current.position.y = THREE.MathUtils.damp(
      meshRef.current.position.y,
      targetY,
      25,
      delta
    );
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    registerKeypress(skill.shortcut);
    keyboardAudio.playKeypress();
    onSelect(skill);
  };

  // Base keycap material color
  const keyColor = isSelected
    ? "#4ade80"
    : hovered
    ? "#38bdf8"
    : skill.keyboardColor || "#27272a";

  const wearAlpha = Math.min(wear / 50, 0.7);

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        castShadow
        receiveShadow
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <boxGeometry args={size} />
        <meshStandardMaterial
          color={keyColor}
          roughness={0.25 + wearAlpha * 0.4}
          metalness={0.2}
          emissive={isSelected || hovered ? keyColor : "#000000"}
          emissiveIntensity={isSelected ? 0.4 : hovered ? 0.25 : 0}
        />

        {/* Keycap label text */}
        <Text
          position={[0, size[1] / 2 + 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={size[0] > 1.5 ? 0.22 : 0.28}
          color={isSelected ? "#000000" : "#ffffff"}
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          {skill.label}
        </Text>
      </mesh>
    </group>
  );
}

// Keyboard base tray
function KeyboardChassis() {
  return (
    <group position={[0, -0.35, 0]}>
      {/* Main Base Case */}
      <mesh receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[11.5, 0.45, 5.2]} />
        <meshStandardMaterial
          color="#121214"
          roughness={0.4}
          metalness={0.7}
        />
      </mesh>

      {/* Neon Underglow Strip */}
      <mesh position={[0, -0.15, 0]}>
        <boxGeometry args={[11.6, 0.05, 5.3]} />
        <meshStandardMaterial
          color="#4ade80"
          emissive="#4ade80"
          emissiveIntensity={1.2}
        />
      </mesh>
    </group>
  );
}

export function KeyboardScene({
  onSelectSkill,
  selectedSkill,
}: {
  onSelectSkill: (skill: SkillItem) => void;
  selectedSkill: SkillItem | null;
}) {
  const skillsList = Object.values(SKILLS);

  // Group skills into rows matching physical keyboard
  const row1 = skillsList.slice(0, 10); // Q to P (10 keys)
  const row2 = skillsList.slice(10, 19); // A to L (9 keys)
  const row3 = skillsList.slice(19, 26); // Z to M (7 keys)
  const spaceKey = skillsList[26]; // Spacebar

  return (
    <group rotation={[0.42, 0, 0]} position={[0, -0.3, 0]}>
      <KeyboardChassis />

      {/* Row 1: Q - P */}
      {row1.map((skill, idx) => {
        const x = (idx - 4.5) * 1.05;
        const z = -1.6;
        return (
          <Keycap
            key={skill.id}
            skill={skill}
            position={[x, 0, z]}
            onSelect={onSelectSkill}
            isSelected={selectedSkill?.id === skill.id}
          />
        );
      })}

      {/* Row 2: A - L */}
      {row2.map((skill, idx) => {
        const x = (idx - 4) * 1.05;
        const z = -0.55;
        return (
          <Keycap
            key={skill.id}
            skill={skill}
            position={[x, 0, z]}
            onSelect={onSelectSkill}
            isSelected={selectedSkill?.id === skill.id}
          />
        );
      })}

      {/* Row 3: Z - M */}
      {row3.map((skill, idx) => {
        const x = (idx - 3) * 1.05;
        const z = 0.5;
        return (
          <Keycap
            key={skill.id}
            skill={skill}
            position={[x, 0, z]}
            onSelect={onSelectSkill}
            isSelected={selectedSkill?.id === skill.id}
          />
        );
      })}

      {/* Row 4: Spacebar */}
      {spaceKey && (
        <Keycap
          skill={spaceKey}
          position={[0, 0, 1.55]}
          size={[5.5, 0.45, 0.92]}
          onSelect={onSelectSkill}
          isSelected={selectedSkill?.id === spaceKey.id}
        />
      )}
    </group>
  );
}

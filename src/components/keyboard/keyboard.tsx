"use client";

import React, { useState, useEffect } from "react";
import { KeyboardCanvas } from "./keyboard-canvas";
import { SKILLS, SkillItem } from "@/data/constants";
import { useGame } from "@/contexts/game-context";
import { keyboardAudio } from "./keyboard-audio";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Volume2, VolumeX, RotateCcw, Sparkles, Terminal } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function InteractiveKeyboard() {
  const [selectedSkill, setSelectedSkill] = useState<SkillItem | null>(
    SKILLS["react"] || Object.values(SKILLS)[0]
  );
  const [soundEnabled, setSoundEnabled] = useState(true);
  const { wearState, totalPresses, resetWear } = useGame();

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    keyboardAudio.setEnabled(next);
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto flex flex-col items-center">
      {/* Top Controls Bar */}
      <div className="w-full flex items-center justify-between px-4 sm:px-6 mb-2">
        <div className="flex items-center gap-2">
          <Badge variant="glow" className="gap-1.5 font-mono text-xs">
            <Sparkles className="h-3 w-3" />
            3D Chibi Tactile Keyboard
          </Badge>
          <span className="hidden sm:inline-block text-xs text-muted-foreground font-mono">
            {totalPresses} strokes logged
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={toggleSound}
            className="h-8 gap-1.5 rounded-full text-xs"
            title={soundEnabled ? "Mute mechanical sounds" : "Enable mechanical sounds"}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-brand" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? "Audio On" : "Muted"}</span>
          </Button>

          {totalPresses > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetWear}
              className="h-8 gap-1 rounded-full text-xs text-muted-foreground hover:text-foreground"
              title="Reset keycap wear"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reset Wear</span>
            </Button>
          )}
        </div>
      </div>

      {/* 3D Canvas Scene */}
      <div className="w-full relative rounded-3xl border border-border/60 bg-gradient-to-b from-card/80 via-background/90 to-background backdrop-blur-xl overflow-hidden shadow-2xl">
        <KeyboardCanvas
          onSelectSkill={setSelectedSkill}
          selectedSkill={selectedSkill}
        />

        {/* Floating Active Skill HUD Inspector */}
        <AnimatePresence mode="wait">
          {selectedSkill && (
            <motion.div
              key={selectedSkill.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
              className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md rounded-2xl border border-brand/40 bg-background/95 p-4 sm:p-5 shadow-2xl backdrop-blur-2xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 rounded-full shadow-[0_0_8px_currentColor]"
                      style={{ backgroundColor: selectedSkill.color, color: selectedSkill.color }}
                    />
                    <h4 className="font-heading text-lg font-bold text-foreground">
                      {selectedSkill.name}
                    </h4>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {selectedSkill.shortDescription}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-brand bg-brand/10 border border-brand/30 px-2 py-0.5 rounded-md font-bold">
                    Key: {selectedSkill.shortcut.replace("Key", "")}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    Wear: {wearState[selectedSkill.id] || 0}
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Helper hint */}
      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <Terminal className="h-3.5 w-3.5 text-brand" />
        <span>Press any keyboard letter or click on keycaps to inspect intelligence components</span>
      </div>
    </div>
  );
}

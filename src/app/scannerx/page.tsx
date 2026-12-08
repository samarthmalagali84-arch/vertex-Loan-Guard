"use client";

import React, { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MessageScannerPanel } from "@/components/scannerx/message-scanner-panel";
import { ApkScannerPanel } from "@/components/scannerx/apk-scanner-panel";
import { CallScannerPanel } from "@/components/scannerx/call-scanner-panel";
import {
  Radar,
  MessageSquareWarning,
  FileCode2,
  MessageSquare,
  PhoneCall,
  ArrowRight,
  ChevronUp,
} from "lucide-react";

type ToolId = "whatsapp" | "apk" | "sms" | "calls";

const SCANNER_CARDS: Array<{
  id: ToolId;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "whatsapp",
    title: "WhatsApp Message Scanner",
    description:
      "Paste a WhatsApp message to spot suspicious loan links, advance-fee requests, and contact threats.",
    icon: MessageSquareWarning,
  },
  {
    id: "apk",
    title: "APK Scanner",
    description:
      "Upload an APK file to review app information, sensitive device permissions, and potential scam risks.",
    icon: FileCode2,
  },
  {
    id: "sms",
    title: "SMS Scanner",
    description:
      "Paste a suspicious SMS to check shortened URLs, pre-approval traps, and unsafe payment demands.",
    icon: MessageSquare,
  },
  {
    id: "calls",
    title: "Fake Loan Call Scanner",
    description:
      "Enter caller number and call details to inspect recovery harassment and impersonation indicators.",
    icon: PhoneCall,
  },
];

export default function ScannerXPage() {
  const [activeTool, setActiveTool] = useState<ToolId>("whatsapp");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tool = new URLSearchParams(window.location.search).get("tool");
    if (tool === "whatsapp" || tool === "apk" || tool === "sms" || tool === "calls") {
      setActiveTool(tool);
    }
  }, []);

  const selectScanner = (id: ToolId) => {
    setActiveTool(id);
    if (typeof document !== "undefined") {
      setTimeout(() => {
        document.getElementById("scannerx-workspace")?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="brand" className="px-3.5 py-1 text-xs">
          <Radar className="h-3.5 w-3.5 mr-1.5 text-amber-300" />
          DIGITAL SCAM DETECTION SUITE
        </Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Scanner<span className="bb-purple-text">X+</span>
        </h1>
        <p className="text-sm sm:text-base text-purple-100/75 max-w-2xl mx-auto">
          Your all-in-one digital scam detection centre.
        </p>
      </div>

      {/* Exactly Four Scanner Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {SCANNER_CARDS.map((card) => {
          const Icon = card.icon;
          const isSelected = activeTool === card.id;
          return (
            <div
              key={card.id}
              className={`bb-glass bb-glass-hover rounded-2xl p-6 flex flex-col justify-between space-y-5 border ${
                isSelected
                  ? "border-purple-400/70 shadow-[0_0_38px_-6px_rgba(168,85,247,0.6)]"
                  : "border-purple-500/25"
              }`}
            >
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-2xl bg-purple-600/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_22px_-4px_rgba(168,85,247,0.75)]">
                  <Icon className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-white leading-snug">
                  {card.title}
                </h2>
                <p className="text-xs sm:text-sm text-purple-100/75 leading-relaxed">
                  {card.description}
                </p>
              </div>

              <Button
                type="button"
                variant={isSelected ? "brand" : "cyber"}
                onClick={() => selectScanner(card.id)}
                className="w-full rounded-xl gap-2"
              >
                <span>{isSelected ? "Scanner Active" : "Open Scanner"}</span>
                {isSelected ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Dedicated Active Scanner Workspace */}
      <div id="scannerx-workspace" className="max-w-4xl mx-auto scroll-mt-24">
        {activeTool === "whatsapp" && (
          <MessageScannerPanel key="whatsapp" defaultChannel="WHATSAPP" lockChannel />
        )}
        {activeTool === "apk" && <ApkScannerPanel key="apk" />}
        {activeTool === "sms" && (
          <MessageScannerPanel key="sms" defaultChannel="SMS" lockChannel />
        )}
        {activeTool === "calls" && <CallScannerPanel key="calls" />}
      </div>
    </div>
  );
}

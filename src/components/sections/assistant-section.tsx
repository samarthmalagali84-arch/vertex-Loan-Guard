"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Bot, ArrowRight, Mic, ShieldCheck } from "lucide-react";

export function AssistantSection() {
  return (
    <section id="assistant" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="bb-glass rounded-3xl p-8 border border-purple-400/35 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-purple-300">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            <span>BB-AI LOAN SAFETY ASSISTANT</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            Hello! I&apos;m your BorrowBeacon AI assistant.
          </h2>
          <p className="text-sm text-purple-100/75">
            Ask anything about loan safety, suspicious apps, digital lending, financial scams, and borrowing decisions—with voice input and spoken replies.
          </p>
        </div>

        <Button asChild size="lg" className="rounded-xl shrink-0">
          <Link href="/bb-ai" className="gap-2">
            <Bot className="h-4 w-4" />
            <Mic className="h-4 w-4" />
            <span>Open BB-AI Chat</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

"use client";

import React from "react";
import {
  Bot,
  User,
  Copy,
  Check,
  Volume2,
  Play,
  Pause,
  Square,
  RotateCcw,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Database,
  Cpu,
  FileText,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { AssistantMessage, ASSISTANT_UI_COPY, formatToolExecutionLabel } from "@/lib/assistant-client";

interface AssistantMessageListProps {
  messages: AssistantMessage[];
  isLoading: boolean;
  copiedId: string | null;
  expandedSourcesId: string | null;
  currentSpeakingId: string | null;
  isPaused: boolean;
  onCopy: (text: string, id: string) => void;
  onToggleSources: (id: string) => void;
  onSpeak: (text: string, id: string) => void;
  onPause: () => void;
  onResume: () => void;
  onStopSpeaking: () => void;
  onReplay: (text: string, id: string) => void;
  onSelectSuggestion: (text: string) => void;
}

export function AssistantMessageList({
  messages,
  isLoading,
  copiedId,
  expandedSourcesId,
  currentSpeakingId,
  isPaused,
  onCopy,
  onToggleSources,
  onSpeak,
  onPause,
  onResume,
  onStopSpeaking,
  onReplay,
  onSelectSuggestion,
}: AssistantMessageListProps) {
  return (
    <>
      {messages.map((m) => (
        <div
          key={m.id}
          className={`flex gap-3 max-w-3xl ${m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
        >
          <div
            className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
              m.role === "user"
                ? "bg-foreground/10 text-foreground border border-border/60"
                : m.isError
                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-500/40"
                : "bg-brand/15 text-brand border border-brand/30"
            }`}
          >
            {m.role === "user" ? (
              <User className="h-4 w-4" />
            ) : m.isError ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <Bot className="h-4 w-4" />
            )}
          </div>

          <div className={`space-y-2 max-w-[85%] ${m.role === "user" ? "items-end" : "items-start"}`}>
            {/* Sources Used badges */}
            {m.role === "assistant" && !m.isError && m.sourcesUsed && m.sourcesUsed.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <span className="text-[10px] uppercase font-mono text-muted-foreground tracking-wider mr-1">
                  Sources Used:
                </span>
                {m.sourcesUsed.map((src, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                      src === "VERTEX AI Guidance"
                        ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-500/40 text-blue-800 dark:text-blue-300"
                        : src === "VERTEX Database"
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                        : src === "VERTEX Scope Policy"
                        ? "bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        : "bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-500/40 text-purple-800 dark:text-purple-300"
                    }`}
                  >
                    {src === "VERTEX AI Guidance" && <Cpu className="h-3 w-3" />}
                    {src === "VERTEX Database" && <Database className="h-3 w-3" />}
                    {src === "VERTEX Knowledge Documents" && <FileText className="h-3 w-3" />}
                    {src === "VERTEX Scope Policy" && <ShieldCheck className="h-3 w-3" />}
                    <span>{src}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Registry / Tool Verification Badge */}
            {m.toolExecution && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
                  m.toolExecution.hasNegativeAlert
                    ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-300"
                    : m.toolExecution.isRegistered
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-400"
                    : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-400"
                }`}
              >
                {m.toolExecution.isRegistered && !m.toolExecution.hasNegativeAlert ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{formatToolExecutionLabel(m.toolExecution)}</span>
              </div>
            )}

            {/* Message Content Bubble vs Provider Unavailable Error Card */}
            {m.isError ? (
              <div
                role="alert"
                data-testid="assistant-provider-error"
                className="p-4 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100 shadow-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Live AI Provider Unavailable</span>
                  </span>
                  {m.errorCode && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/50 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
                      {m.errorCode}
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed">{m.content}</p>
                {m.errorReason && (
                  <p className="text-xs text-rose-700/90 dark:text-rose-300/90">
                    Reason: {m.errorReason}
                  </p>
                )}
                {m.retryPrompt && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectSuggestion(m.retryPrompt!)}
                      disabled={isLoading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white dark:bg-rose-900/40 border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/70 transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`p-4 rounded-2xl text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-brand text-white font-medium shadow-md shadow-brand/10"
                    : "bg-white dark:bg-background/80 border border-slate-200 dark:border-border/60 text-slate-800 dark:text-foreground/90 prose dark:prose-invert prose-sm max-w-none shadow-sm"
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
            )}

            {/* Citations & Regulatory Source Cards */}
            {m.sources && m.sources.length > 0 && (
              <div className="rounded-xl border border-border/50 bg-background/50 p-3 space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => onToggleSources(m.id)}
                  className="flex items-center justify-between w-full text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  <span className="flex items-center gap-1.5 text-brand">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Referenced Sources ({m.sources.length})</span>
                  </span>
                  {expandedSourcesId === m.id ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {expandedSourcesId === m.id && (
                  <div className="space-y-2 pt-2 border-t border-border/40">
                    {m.sources.map((src, sIdx) => (
                      <div key={sIdx} className="bg-muted/40 p-2.5 rounded-lg border border-border/40">
                        <div className="flex items-center justify-between font-semibold text-foreground gap-2">
                          {src.url && src.url.startsWith("http") ? (
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-brand hover:underline inline-flex items-center gap-1"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                          {src.type && (
                            <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground shrink-0">
                              {src.type}
                            </span>
                          )}
                        </div>
                        {src.source && (
                          <span className="text-[10px] text-muted-foreground block mb-1">
                            Source: {src.source}
                          </span>
                        )}
                        {src.snippet && (
                          <p className="text-[11px] text-muted-foreground italic border-l-2 border-brand/40 pl-2 mt-1">
                            &ldquo;{src.snippet}...&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Assistant Footer: Audio Player Controls & Copy & Timestamp */}
            {m.role === "assistant" && !m.isError && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground px-1 pt-1">
                <span>{m.timestamp}</span>

                <div className="inline-flex items-center gap-1.5 bg-muted/40 border border-border/40 rounded-full px-2 py-0.5">
                  {currentSpeakingId === m.id ? (
                    <>
                      {isPaused ? (
                        <button
                          type="button"
                          onClick={onResume}
                          className="text-brand hover:text-brand/80 p-0.5"
                          title="Resume voice"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onPause}
                          className="text-brand hover:text-brand/80 p-0.5"
                          title="Pause voice"
                        >
                          <Pause className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onStopSpeaking}
                        className="text-muted-foreground hover:text-foreground p-0.5"
                        title="Stop voice"
                      >
                        <Square className="h-3 w-3" />
                      </button>
                      <span className="text-[10px] text-brand font-medium animate-pulse">Playing voice...</span>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSpeak(m.content, m.id)}
                      className="hover:text-brand inline-flex items-center gap-1 p-0.5"
                      title="Listen to answer"
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>Speak</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onReplay(m.content, m.id)}
                    className="hover:text-brand p-0.5"
                    title="Replay from start"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onCopy(m.content, m.id)}
                  className="hover:text-brand transition-colors inline-flex items-center gap-1"
                >
                  {copiedId === m.id ? (
                    <>
                      <Check className="h-3 w-3 text-brand" />
                      <span className="text-brand">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Suggestion Chips */}
            {!m.isError && m.suggestions && m.suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {m.suggestions.map((s, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => onSelectSuggestion(s)}
                    disabled={isLoading}
                    className="px-2.5 py-1 rounded-full text-xs bg-muted/60 hover:bg-brand/10 border border-border/60 hover:border-brand/40 text-muted-foreground hover:text-brand transition-all text-left"
                  >
                    {s} →
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}

      {isLoading && (
        <div className="flex gap-3 max-w-md mr-auto">
          <div className="h-8 w-8 rounded-full bg-brand/15 text-brand border border-brand/30 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="p-4 rounded-2xl bg-background/80 border border-border/60 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-brand animate-bounce [animation-delay:-0.3s]" />
            <div className="h-2 w-2 rounded-full bg-brand animate-bounce [animation-delay:-0.15s]" />
            <div className="h-2 w-2 rounded-full bg-brand animate-bounce" />
            <span className="text-xs text-muted-foreground ml-2">{ASSISTANT_UI_COPY.loadingText}</span>
          </div>
        </div>
      )}
    </>
  );
}

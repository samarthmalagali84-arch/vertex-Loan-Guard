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
import {
  AssistantMessage,
  ASSISTANT_UI_COPY,
  formatToolExecutionLabel,
} from "@/lib/assistant-client";
import { MarkdownMessage } from "@/components/assistant/markdown-message";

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
          className={`flex gap-2 sm:gap-3 max-w-3xl ${
            m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
          }`}
        >
          <div
            className={`h-6 w-6 sm:h-8 sm:w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
              m.role === "user"
                ? "bg-amber-400/20 text-amber-200 border border-amber-400/40"
                : m.isError
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                : "bg-purple-600/25 text-purple-200 border border-purple-400/40"
            }`}
          >
            {m.role === "user" ? (
              <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : m.isError ? (
              <AlertTriangle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
          </div>

          <div
            className={`space-y-1.5 sm:space-y-2 max-w-[calc(100%-2rem)] sm:max-w-[85%] min-w-0 ${
              m.role === "user" ? "items-end" : "items-start"
            }`}
          >
            {/* Source Chips */}
            {m.role === "assistant" &&
              !m.isError &&
              m.sourcesUsed &&
              m.sourcesUsed.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-purple-300/70 mr-1">
                    Sources:
                  </span>
                  {m.sourcesUsed.map((src, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full font-medium border bg-purple-950/60 border-purple-500/30 text-purple-200"
                    >
                      {src.includes("Guidance") || src.includes("BB-AI") ? (
                        <Cpu className="h-3 w-3 text-purple-300" />
                      ) : src.includes("Registry") ? (
                        <Database className="h-3 w-3 text-emerald-300" />
                      ) : src.includes("Guides") ? (
                        <FileText className="h-3 w-3 text-amber-300" />
                      ) : (
                        <ShieldCheck className="h-3 w-3 text-purple-300" />
                      )}
                      <span>{src}</span>
                    </span>
                  ))}
                </div>
              )}

            {/* Registry Signal Badge */}
            {m.toolExecution && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium border ${
                  m.toolExecution.hasNegativeAlert
                    ? "bg-rose-500/15 border-rose-500/40 text-rose-200"
                    : m.toolExecution.isRegistered
                    ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-200"
                    : "bg-amber-500/15 border-amber-500/35 text-amber-200"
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

            {/* Content vs Live Provider Error Card */}
            {m.isError ? (
              <div
                role="alert"
                data-testid="assistant-provider-error"
                className="p-4 rounded-2xl border border-rose-500/45 bg-rose-950/40 text-rose-100 shadow-lg space-y-2.5 backdrop-blur-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Live AI Provider Unavailable</span>
                  </span>
                  {m.errorCode && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-900/60 border border-rose-500/35 text-rose-200">
                      {m.errorCode}
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed">{m.content}</p>
                {m.errorReason && (
                  <p className="text-xs text-rose-200/85">Reason: {m.errorReason}</p>
                )}
                {m.retryPrompt && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectSuggestion(m.retryPrompt!)}
                      disabled={isLoading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-rose-900/50 border border-rose-400/40 text-white hover:bg-rose-800/60 transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl text-[13px] sm:text-sm leading-relaxed min-w-0 overflow-hidden ${
                  m.role === "user"
                    ? "bb-purple-cta text-white font-medium break-words"
                    : "bb-glass border border-purple-500/25 text-purple-50/95"
                }`}
              >
                {m.role === "assistant" ? (
                  <MarkdownMessage content={m.content} />
                ) : (
                  <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {m.content}
                  </div>
                )}
              </div>
            )}

            {/* Expandable Citations */}
            {m.sources && m.sources.length > 0 && (
              <div className="rounded-xl border border-purple-500/25 bg-[#0c071b]/80 p-3 space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => onToggleSources(m.id)}
                  className="flex items-center justify-between w-full text-purple-200 hover:text-white transition-colors font-medium"
                >
                  <span className="flex items-center gap-1.5 text-purple-300">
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
                  <div className="space-y-2 pt-2 border-t border-purple-500/20">
                    {m.sources.map((src, sIdx) => (
                      <div
                        key={sIdx}
                        className="bg-[#090514] p-2.5 rounded-lg border border-purple-500/20"
                      >
                        <div className="flex items-center justify-between font-semibold text-white gap-2">
                          {src.url && src.url.startsWith("http") ? (
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-purple-300 hover:underline inline-flex items-center gap-1"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                          {src.type && (
                            <span className="text-[10px] bg-purple-950/70 px-1.5 py-0.5 rounded text-purple-200 shrink-0">
                              {src.type}
                            </span>
                          )}
                        </div>
                        {src.snippet && (
                          <p className="text-[11px] text-purple-200/75 italic border-l-2 border-purple-400/50 pl-2 mt-1">
                            &ldquo;{src.snippet}...&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Voice Playback & Copy Controls */}
            {m.role === "assistant" && !m.isError && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-purple-200/70 px-1 pt-0.5">
                <span>{m.timestamp}</span>

                <div className="inline-flex items-center gap-1.5 bg-[#120b24] border border-purple-500/25 rounded-full px-2.5 py-0.5">
                  {currentSpeakingId === m.id ? (
                    <>
                      {isPaused ? (
                        <button
                          type="button"
                          onClick={onResume}
                          className="text-purple-300 hover:text-white p-0.5"
                          title="Resume voice"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onPause}
                          className="text-purple-300 hover:text-white p-0.5"
                          title="Pause voice"
                        >
                          <Pause className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onStopSpeaking}
                        className="text-purple-200/70 hover:text-white p-0.5"
                        title="Stop voice"
                      >
                        <Square className="h-3 w-3" />
                      </button>
                      <span className="text-[10px] text-purple-300 font-medium animate-pulse">
                        Speaking...
                      </span>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSpeak(m.content, m.id)}
                      className="hover:text-white inline-flex items-center gap-1 p-0.5"
                      title="Listen to response"
                    >
                      <Volume2 className="h-3 w-3 text-purple-300" />
                      <span>Listen</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onReplay(m.content, m.id)}
                    className="hover:text-white p-0.5"
                    title="Replay from start"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onCopy(m.content, m.id)}
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  {copiedId === m.id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-300">Copied</span>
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

            {/* Follow-up Prompts */}
            {!m.isError && m.suggestions && m.suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5 sm:pt-1">
                {m.suggestions.map((s, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => onSelectSuggestion(s)}
                    disabled={isLoading}
                    className="px-2.5 sm:px-3 py-1 rounded-full text-[11.5px] sm:text-xs bg-[#120b24] hover:bg-purple-600/25 border border-purple-500/25 hover:border-purple-400/55 text-purple-200/85 hover:text-white transition-all text-left"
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
          <div className="h-8 w-8 rounded-full bg-purple-600/25 text-purple-200 border border-purple-400/40 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="p-4 rounded-2xl bb-glass border border-purple-500/25 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-purple-400 animate-bounce [animation-delay:-0.3s]" />
            <div className="h-2 w-2 rounded-full bg-purple-400 animate-bounce [animation-delay:-0.15s]" />
            <div className="h-2 w-2 rounded-full bg-purple-400 animate-bounce" />
            <span className="text-xs text-purple-200/80 ml-2">
              {ASSISTANT_UI_COPY.loadingText}
            </span>
          </div>
        </div>
      )}
    </>
  );
}

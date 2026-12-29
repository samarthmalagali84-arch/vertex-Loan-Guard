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
                ? "bg-[#0b1120] text-sky-400 border border-slate-700"
                : m.isError
                ? "bg-rose-50 text-rose-600 border border-rose-200"
                : "bg-sky-50 text-sky-600 border border-sky-200"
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
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                    Sources:
                  </span>
                  {m.sourcesUsed.map((src, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full font-semibold border bg-sky-50 border-sky-200 text-sky-800"
                    >
                      {src.includes("Guidance") || src.includes("BB-AI") ? (
                        <Cpu className="h-3 w-3 text-sky-600" />
                      ) : src.includes("Registry") ? (
                        <Database className="h-3 w-3 text-emerald-600" />
                      ) : src.includes("Guides") ? (
                        <FileText className="h-3 w-3 text-amber-600" />
                      ) : (
                        <ShieldCheck className="h-3 w-3 text-sky-600" />
                      )}
                      <span>{src}</span>
                    </span>
                  ))}
                </div>
              )}

            {/* Registry Signal Badge */}
            {m.toolExecution && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border ${
                  m.toolExecution.hasNegativeAlert
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : m.toolExecution.isRegistered
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-amber-50 border-amber-200 text-amber-800"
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
                className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 shadow-sm space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Live AI Provider Unavailable</span>
                  </span>
                  {m.errorCode && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-rose-200 text-rose-700">
                      {m.errorCode}
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-rose-900">{m.content}</p>
                {m.errorReason && (
                  <p className="text-xs text-rose-700">Reason: {m.errorReason}</p>
                )}
                {m.retryPrompt && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectSuggestion(m.retryPrompt!)}
                      disabled={isLoading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors"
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
                    ? "bb-blue-cta text-white font-medium break-words shadow-sm"
                    : "bg-white border border-slate-200 text-slate-800 shadow-sm"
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
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => onToggleSources(m.id)}
                  className="flex items-center justify-between w-full text-slate-700 hover:text-slate-900 transition-colors font-semibold"
                >
                  <span className="flex items-center gap-1.5 text-sky-700">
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
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    {m.sources.map((src, sIdx) => (
                      <div
                        key={sIdx}
                        className="bg-white p-2.5 rounded-lg border border-slate-200"
                      >
                        <div className="flex items-center justify-between font-semibold text-slate-900 gap-2">
                          {src.url && src.url.startsWith("http") ? (
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sky-700 hover:underline inline-flex items-center gap-1"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                          {src.type && (
                            <span className="text-[10px] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded text-sky-800 shrink-0">
                              {src.type}
                            </span>
                          )}
                        </div>
                        {src.snippet && (
                          <p className="text-[11px] text-slate-600 italic border-l-2 border-sky-400 pl-2 mt-1">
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
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 px-1 pt-0.5">
                <span>{m.timestamp}</span>

                <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-2.5 py-0.5 text-slate-700 shadow-2xs">
                  {currentSpeakingId === m.id ? (
                    <>
                      {isPaused ? (
                        <button
                          type="button"
                          onClick={onResume}
                          className="text-sky-700 hover:text-sky-900 p-0.5"
                          title="Resume voice"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onPause}
                          className="text-sky-700 hover:text-sky-900 p-0.5"
                          title="Pause voice"
                        >
                          <Pause className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onStopSpeaking}
                        className="text-slate-500 hover:text-slate-900 p-0.5"
                        title="Stop voice"
                      >
                        <Square className="h-3 w-3" />
                      </button>
                      <span className="text-[10px] text-sky-700 font-semibold animate-pulse">
                        Speaking...
                      </span>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSpeak(m.content, m.id)}
                      className="hover:text-sky-700 inline-flex items-center gap-1 p-0.5 font-medium"
                      title="Listen to response"
                    >
                      <Volume2 className="h-3 w-3 text-sky-600" />
                      <span>Listen</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onReplay(m.content, m.id)}
                    className="hover:text-sky-700 p-0.5"
                    title="Replay from start"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onCopy(m.content, m.id)}
                  className="hover:text-slate-900 transition-colors inline-flex items-center gap-1 font-medium"
                >
                  {copiedId === m.id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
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
                    className="px-2.5 sm:px-3 py-1 rounded-full text-[11.5px] sm:text-xs bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-800 transition-all text-left font-medium shadow-2xs"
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
          <div className="h-8 w-8 rounded-full bg-sky-50 text-sky-600 border border-sky-200 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.3s]" />
            <div className="h-2 w-2 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.15s]" />
            <div className="h-2 w-2 rounded-full bg-sky-500 animate-bounce" />
            <span className="text-xs text-slate-600 font-medium ml-2">
              {ASSISTANT_UI_COPY.loadingText}
            </span>
          </div>
        </div>
      )}
    </>
  );
}

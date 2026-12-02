"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Bot,
  Send,
  User,
  Copy,
  Check,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Square,
  RotateCcw,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Globe,
  ChevronDown,
  ChevronUp,
  Search,
  Database,
  Cpu,
  FileText,
  ExternalLink,
  AlertCircle
} from "lucide-react";
import Link from "next/link";
import { useVoiceSpeech, SUPPORTED_LANGUAGES, SupportedLanguage } from "@/hooks/useVoiceSpeech";

interface SourceItem {
  id?: string;
  title: string;
  source?: string;
  type?: string;
  url?: string;
  score?: number | null;
  author?: string;
  snippet?: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceItem[];
  sourcesUsed?: string[];
  intent?: string;
  modelUsed?: string;
  webResearch?: {
    performed: boolean;
    sourcesCount: number;
    error?: string | null;
  } | null;
  toolExecution?: {
    tool: string;
    query: string;
    isRegistered: boolean;
  } | null;
  suggestions?: string[];
  timestamp: string;
}

const INITIAL_MESSAGES: Message[] = [
  {
    id: "init-1",
    role: "assistant",
    content: `### 🌐 VERTEX AI — Intelligent General Assistant & Security Sentinel
Hello! I am your **Autonomous AI Assistant**, powered by Google Gemini and augmented with live web research, canonical RBI financial registries, and cybersecurity threat intelligence.

**What would you like to explore today?**
- **General Knowledge & Science:** History, world facts, university subjects, and mathematics.
- **Software Development:** Python, Java, C++, JavaScript, TypeScript, algorithms, and system architecture.
- **Live Web Research:** Current events, latest cybersecurity developments, and breaking news.
- **Financial Safety:** Verify loan apps against the 2,930 certified RBI DLA directory, check illegal recovery harassment rules, and file 1930 cybercrime reports.

Feel free to type or speak in any of our **7 supported Indian languages**!`,
    sourcesUsed: ["General AI"],
    suggestions: [
      "What is the capital of Japan?",
      "Explain Python inheritance with an example",
      "What are the latest cybersecurity developments?",
      "Is KreditBee RBI registered?"
    ],
    timestamp: "Just now"
  }
];

export function AssistantSection() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedSourcesId, setExpandedSourcesId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const {
    selectedLang,
    setSelectedLang,
    isListening,
    isRecording,
    isTranscribing,
    listeningState,
    recordingTimeFormatted,
    interimTranscript,
    sttError,
    isSpeaking,
    isPaused,
    currentSpeakingId,
    isMuted,
    ttsWarning,
    startListening,
    stopListening,
    cancelListening,
    speakText,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    replaySpeaking,
    toggleMute
  } = useVoiceSpeech();

  const scrollToBottom = () => {
    const container = chatScrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  };

  useEffect(() => {
    if (messages.length <= 1 && !isLoading && !interimTranscript) return;
    scrollToBottom();
  }, [messages, isLoading, interimTranscript]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || inputValue).trim();
    if (!query || isLoading) return;

    if (isListening) {
      stopListening();
    }

    const userMsg: Message = {
      id: "u-" + Date.now(),
      role: "user",
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputValue("");
    setIsLoading(true);

    try {
      // Build conversation history for multi-turn context
      const historyPayload = messages.slice(-6).map(m => ({
        role: m.role,
        content: m.content
      }));

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          selectedLanguage: selectedLang,
          history: historyPayload,
          mode: "chat"
        })
      });

      if (!response.ok) {
        throw new Error(`Service returned HTTP ${response.status}`);
      }

      const data = await response.json();
      const assistantMsgId = "a-" + Date.now();
      const assistantMsg: Message = {
        id: assistantMsgId,
        role: "assistant",
        content: data.reply || "I have analyzed your query.",
        sources: data.sources || [],
        sourcesUsed: data.sourcesUsed || ["General AI"],
        intent: data.intent || "GENERAL_AI",
        modelUsed: data.modelUsed || "Google Gemini",
        webResearch: data.webResearch || null,
        toolExecution: data.toolExecution || null,
        suggestions: data.suggestions || ["Ask a follow-up question", "Explain further", "Search online"],
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // If auto-speak is enabled and not muted, speak the response in detected language
      if (!isMuted) {
        speakText(assistantMsg.content, assistantMsgId, data.language);
      }
    } catch (err: any) {
      const errorMsg: Message = {
        id: "err-" + Date.now(),
        role: "assistant",
        content: `### ⚠️ Connection Notice\nCould not reach the AI intelligence endpoint (${err.message}). Please ensure the VERTEX backend service is operational on port 3050.`,
        sourcesUsed: ["VERTEX Fallback"],
        suggestions: ["Check Connection", "Retry Question"],
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceInputClick = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening(
        (finalTranscript) => {
          setInputValue(finalTranscript);
          handleSend(finalTranscript);
        },
        (liveTranscript) => {
          setInputValue(liveTranscript);
        }
      );
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleReset = () => {
    stopSpeaking();
    cancelListening();
    setMessages(INITIAL_MESSAGES);
  };

  return (
    <section id="assistant" className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 scroll-mt-24">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-brand/10 border border-brand/20 text-brand mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            <span>GENERAL-PURPOSE AI ASSISTANT & SENTINEL</span>
            <span className="text-[10px] bg-brand/20 text-brand px-1.5 py-0.5 rounded-full font-mono">Gemini 3.5 + Live Web</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Ask VERTEX <span className="text-brand">AI Intelligence</span>
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base mt-1 max-w-2xl">
            Conversational intelligence for general knowledge, software engineering, science, live web research, and borrower protection in 7 Indian languages.
          </p>
        </div>

        {/* Global Controls: Language Selector & Audio Mute & Fullscreen */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 7 Language Pills */}
          <div className="flex flex-wrap items-center bg-card/80 border border-border/60 rounded-2xl p-1 shadow-sm gap-1">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => setSelectedLang(lang.code)}
                className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all ${
                  selectedLang === lang.code
                    ? "bg-brand text-black font-semibold shadow-sm shadow-brand/20"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title={lang.nativeLabel}
              >
                <span>{lang.flag} {lang.label}</span>
              </button>
            ))}
          </div>

          {/* Mute / Unmute Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleMute}
            className={`rounded-full text-xs gap-1.5 border-border/60 ${
              isMuted ? "text-muted-foreground" : "text-brand border-brand/40"
            }`}
            title={isMuted ? "Voice responses muted" : "Voice responses active"}
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isMuted ? "Muted" : "Voice On"}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="rounded-full text-xs gap-1.5 border-border/60 hover:border-brand/40"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Reset</span>
          </Button>

          <Link href="/assistant">
            <Button
              variant="brand"
              size="sm"
              className="rounded-full text-xs gap-1.5 shadow-[0_0_15px_rgba(74,222,128,0.25)]"
            >
              <span>Full Screen Assistant</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* TTS Warning Banner if browser lacks specific Indic voice */}
      {ttsWarning && (
        <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{ttsWarning}</span>
          </div>
        </div>
      )}

      {/* STT Error Banner */}
      {sttError && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{sttError}</span>
          </div>
          <button onClick={() => cancelListening()} className="text-xs text-rose-400 font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Chat Container Card */}
      <div className="relative rounded-2xl border border-border/60 bg-card/60 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col h-[670px]">
        {/* Chat Top Banner */}
        <div className="px-6 py-3 border-b border-border/40 bg-background/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-brand/20 border border-brand/40 flex items-center justify-center text-brand">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-foreground">VERTEX General AI & Research Sentinel</span>
                <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              </div>
              <span className="text-[10px] text-muted-foreground">General Knowledge • Code • Live Web • Regulatory RAG • DB Tools</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5 text-brand bg-brand/10 px-2.5 py-1 rounded-full border border-brand/20">
              <Globe className="h-3 w-3" />
              <span>Voice: {SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.nativeLabel}</span>
            </span>
          </div>
        </div>

        {/* Message Scroll Area */}
        <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 max-w-3xl ${m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
            >
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
                  m.role === "user"
                    ? "bg-foreground/10 text-foreground border border-border/60"
                    : "bg-brand/15 text-brand border border-brand/30"
                }`}
              >
                {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>

              <div className={`space-y-2 max-w-[85%] ${m.role === "user" ? "items-end" : "items-start"}`}>
                
                {/* Dynamic Source Panel: Shows ONLY sources actually used for this answer */}
                {m.role === "assistant" && m.sourcesUsed && m.sourcesUsed.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    <span className="text-[10px] uppercase font-mono text-muted-foreground tracking-wider mr-1">
                      Sources Used:
                    </span>
                    {m.sourcesUsed.map((src, idx) => (
                      <span
                        key={idx}
                        className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                          src === "General AI"
                            ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-500/40 text-blue-800 dark:text-blue-300"
                            : src === "Live Web Research"
                            ? "bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-500/40 text-cyan-800 dark:text-cyan-300"
                            : src === "VERTEX Database"
                            ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                            : "bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-500/40 text-purple-800 dark:text-purple-300"
                        }`}
                      >
                        {src === "General AI" && <Cpu className="h-3 w-3" />}
                        {src === "Live Web Research" && <Search className="h-3 w-3" />}
                        {src === "VERTEX Database" && <Database className="h-3 w-3" />}
                        {src === "VERTEX Knowledge Documents" && <FileText className="h-3 w-3" />}
                        <span>{src}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Tool Execution Badge (When DB lookup occurs) */}
                {m.toolExecution && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
                      m.toolExecution.isRegistered
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-400"
                        : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-400"
                    }`}
                  >
                    {m.toolExecution.isRegistered ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {m.toolExecution.isRegistered
                        ? `Authoritative RBI Match: "${m.toolExecution.query}" Verified`
                        : `Warning: "${m.toolExecution.query}" Not Found on RBI DLA Directory`}
                    </span>
                  </div>
                )}

                {/* Message Content Bubble */}
                <div
                  className={`p-4 rounded-2xl text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-brand text-white font-medium shadow-md shadow-brand/10"
                      : "bg-white dark:bg-background/80 border border-slate-200 dark:border-border/60 text-slate-800 dark:text-foreground/90 prose dark:prose-invert prose-sm max-w-none shadow-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                </div>

                {/* Citations & Web Research Source Cards */}
                {m.sources && m.sources.length > 0 && (
                  <div className="rounded-xl border border-border/50 bg-background/50 p-3 space-y-2 text-xs">
                    <button
                      onClick={() => setExpandedSourcesId(expandedSourcesId === m.id ? null : m.id)}
                      className="flex items-center justify-between w-full text-muted-foreground hover:text-foreground transition-colors font-medium"
                    >
                      <span className="flex items-center gap-1.5 text-brand">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Referenced Sources & Research ({m.sources.length})</span>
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
                            <div className="flex items-center justify-between font-semibold text-foreground">
                              {src.url && src.url.startsWith("http") ? (
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-brand hover:underline inline-flex items-center gap-1"
                                >
                                  <span>{src.title}</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span>{src.title}</span>
                              )}
                              {src.type && (
                                <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground">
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
                {m.role === "assistant" && (
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground px-1 pt-1">
                    <span>{m.timestamp}</span>

                    {/* Audio Player Controls */}
                    <div className="inline-flex items-center gap-1.5 bg-muted/40 border border-border/40 rounded-full px-2 py-0.5">
                      {currentSpeakingId === m.id ? (
                        <>
                          {isPaused ? (
                            <button
                              onClick={resumeSpeaking}
                              className="text-brand hover:text-brand/80 p-0.5"
                              title="Resume voice"
                            >
                              <Play className="h-3 w-3" />
                            </button>
                          ) : (
                            <button
                              onClick={pauseSpeaking}
                              className="text-brand hover:text-brand/80 p-0.5"
                              title="Pause voice"
                            >
                              <Pause className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            onClick={stopSpeaking}
                            className="text-muted-foreground hover:text-foreground p-0.5"
                            title="Stop voice"
                          >
                            <Square className="h-3 w-3" />
                          </button>
                          <span className="text-[10px] text-brand font-medium animate-pulse">Playing voice...</span>
                        </>
                      ) : (
                        <button
                          onClick={() => speakText(m.content, m.id)}
                          className="hover:text-brand inline-flex items-center gap-1 p-0.5"
                          title="Listen to answer"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>Speak</span>
                        </button>
                      )}

                      <button
                        onClick={() => replaySpeaking(m.content, m.id)}
                        className="hover:text-brand p-0.5"
                        title="Replay from start"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                      </button>
                    </div>

                    <button
                      onClick={() => copyToClipboard(m.content, m.id)}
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

                {/* Interactive Suggestion Chips */}
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {m.suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(s)}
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

          {/* Typing Indicator */}
          {isLoading && (
            <div className="flex gap-3 max-w-md mr-auto">
              <div className="h-8 w-8 rounded-full bg-brand/15 text-brand border border-brand/30 flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="p-4 rounded-2xl bg-background/80 border border-border/60 flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-brand animate-bounce [animation-delay:-0.3s]" />
                <div className="h-2 w-2 rounded-full bg-brand animate-bounce [animation-delay:-0.15s]" />
                <div className="h-2 w-2 rounded-full bg-brand animate-bounce" />
                <span className="text-xs text-muted-foreground ml-2">Consulting Gemini & Live Knowledge Engine...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Live Speech Recognition Continuous Waveform */}
        {isListening && (
          <div className="px-6 py-2.5 bg-brand/10 border-t border-brand/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isTranscribing ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-brand">
                  <div className="h-3 w-3 border-2 border-brand border-t-transparent rounded-full animate-spin" />
                  <span>Transcribing with Groq Whisper ({SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.label})...</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-[11px] font-mono font-semibold text-rose-400">
                    <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                    <span>REC {recordingTimeFormatted}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="h-4 w-1 bg-brand rounded-full animate-pulse" />
                    <span className="h-6 w-1 bg-brand rounded-full animate-pulse [animation-delay:0.1s]" />
                    <span className="h-3 w-1 bg-brand rounded-full animate-pulse [animation-delay:0.2s]" />
                    <span className="h-5 w-1 bg-brand rounded-full animate-pulse [animation-delay:0.15s]" />
                  </div>
                  <span className="text-xs font-semibold text-brand hidden sm:inline">
                    Listening continuously ({SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.nativeLabel})... Speak naturally.
                  </span>
                </>
              )}
              {interimTranscript && (
                <span className="text-xs text-foreground/90 italic max-w-md truncate">
                  &ldquo;{interimTranscript}&rdquo;
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={stopListening}
                disabled={isTranscribing}
                className="text-xs text-brand hover:text-black hover:bg-brand font-semibold px-3 py-1 rounded bg-brand/20 border border-brand/40 transition-colors disabled:opacity-50"
              >
                Done Speaking
              </button>
              <button
                onClick={cancelListening}
                className="text-xs text-rose-400 hover:text-rose-300 font-semibold px-2 py-1 rounded bg-rose-950/40 border border-rose-500/40"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Input Form Bar */}
        <div className="p-4 border-t border-border/40 bg-background/70 backdrop-blur-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            {/* Microphone Button with Continuous Speech Handling */}
            <Button
              type="button"
              onClick={handleVoiceInputClick}
              variant="outline"
              disabled={isLoading}
              className={`rounded-xl px-3 py-3 h-auto border transition-all ${
                isListening
                  ? "bg-rose-500/20 text-rose-400 border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.4)] animate-pulse"
                  : "border-border/60 hover:border-brand/50 text-foreground hover:text-brand"
              }`}
              title={isListening ? "Stop listening and send" : `Continuous voice input in ${SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.label}`}
            >
              {isListening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Ask anything in ${SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.nativeLabel} (e.g. "What is Tokyo?", "Explain Python inheritance", "Is KreditBee safe?")`}
              disabled={isLoading}
              className="flex-1 bg-muted/30 border border-border/60 rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand/60 focus:ring-1 focus:ring-brand/40 transition-all"
            />

            <Button
              type="submit"
              variant="brand"
              disabled={isLoading || !inputValue.trim()}
              className="rounded-xl px-4 py-3 h-auto gap-2 font-semibold shadow-[0_0_15px_rgba(74,222,128,0.3)]"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
          <div className="mt-2 text-center">
            <span className="text-[10px] text-muted-foreground">
              VERTEX AI integrates general intelligence, live web research, and certified RBI regulatory registries.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

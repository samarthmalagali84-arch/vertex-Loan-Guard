"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Bot,
  Send,
  Mic,
  Volume2,
  VolumeX,
  Square,
  AlertTriangle,
  Globe,
  AlertCircle,
  Plus,
  MessageSquare,
  Trash2,
  PanelLeftOpen,
  PanelLeftClose,
  AudioLines,
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { useVoiceSpeech, SUPPORTED_LANGUAGES, SupportedLanguage } from "@/hooks/useVoiceSpeech";
import {
  AssistantMessage,
  ChatSessionItem,
  ASSISTANT_UI_COPY,
  createInitialAssistantMessages,
  sendAssistantChatMessage,
} from "@/lib/assistant-client";
import { AssistantMessageList } from "@/components/assistant/assistant-message-list";

const STORAGE_KEY = "bb_ai_chat_sessions_v1";

function createNewSession(): ChatSessionItem {
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New Loan Safety Chat",
    updatedAt: new Date().toISOString(),
    messages: createInitialAssistantMessages(),
  };
}

function sanitizeLoadedSessions(raw: unknown): ChatSessionItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: ChatSessionItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== "string" || !rec.id.trim()) continue;
    const msgsRaw = Array.isArray(rec.messages) ? rec.messages : [];
    const safeMessages: AssistantMessage[] = msgsRaw
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
      .map((m, idx) => ({
        id: typeof m.id === "string" && m.id ? m.id : `m-${idx}-${Date.now()}`,
        role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: typeof m.content === "string" ? m.content : "",
        sources: Array.isArray(m.sources) ? (m.sources as AssistantMessage["sources"]) : [],
        sourcesUsed: Array.isArray(m.sourcesUsed) ? (m.sourcesUsed as string[]) : [],
        intent: typeof m.intent === "string" ? m.intent : undefined,
        modelUsed: typeof m.modelUsed === "string" ? m.modelUsed : undefined,
        provider: typeof m.provider === "string" ? m.provider : undefined,
        isError: Boolean(m.isError),
        errorCode: typeof m.errorCode === "string" ? m.errorCode : undefined,
        errorReason: typeof m.errorReason === "string" ? m.errorReason : undefined,
        retryPrompt: typeof m.retryPrompt === "string" ? m.retryPrompt : undefined,
        toolExecution:
          m.toolExecution && typeof m.toolExecution === "object"
            ? (m.toolExecution as AssistantMessage["toolExecution"])
            : null,
        suggestions: Array.isArray(m.suggestions) ? (m.suggestions as string[]) : [],
        timestamp: typeof m.timestamp === "string" ? m.timestamp : "Just now",
      }))
      .filter((m) => m.content.length > 0);
    valid.push({
      id: rec.id,
      title: typeof rec.title === "string" && rec.title.trim() ? rec.title : "Loan Safety Chat",
      updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : new Date().toISOString(),
      messages: safeMessages.length > 0 ? safeMessages : createInitialAssistantMessages(),
    });
  }
  return valid;
}

class BbAiErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected chat UI error" };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto my-8 p-6 rounded-2xl bb-glass border border-rose-500/40 text-center space-y-3">
          <AlertTriangle className="h-8 w-8 text-amber-300 mx-auto" />
          <h2 className="text-lg font-bold text-white">BB-AI Chat Recovered From a Display Error</h2>
          <p className="text-xs text-purple-200/80">{this.state.message}</p>
          <Button
            type="button"
            onClick={() => {
              try { localStorage.removeItem(STORAGE_KEY); } catch {}
              this.setState({ hasError: false, message: "" });
            }}
            className="rounded-xl"
          >
            Reset Chat Session
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function BbAiWorkspace() {
  return (
    <BbAiErrorBoundary>
      <BbAiWorkspaceInner />
    </BbAiErrorBoundary>
  );
}

function BbAiWorkspaceInner() {
  const [sessions, setSessions] = useState<ChatSessionItem[]>(() => [createNewSession()]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedSourcesId, setExpandedSourcesId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [friendlyTalkMode, setFriendlyTalkMode] = useState(false);
  const [voiceSessionHistory, setVoiceSessionHistory] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const [voiceTurn, setVoiceTurn] = useState<{
    lastQuery?: string;
    lastReplyId?: string;
    lastReplyText?: string;
    lastLanguage?: SupportedLanguage;
    errorText?: string;
    errorCode?: string;
    retryPrompt?: string;
  } | null>(null);
  const friendlyTalkRef = useRef(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef<number>(1);

  useEffect(() => {
    friendlyTalkRef.current = friendlyTalkMode;
  }, [friendlyTalkMode]);

  const closeMobileSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const {
    selectedLang,
    setSelectedLang,
    isListening,
    isTranscribing,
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
    toggleMute,
    setUnmuted,
  } = useVoiceSpeech();

  // Hydrate persisted chat history cleanly on client (reject corrupt/legacy objects)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = sanitizeLoadedSessions(JSON.parse(saved));
        if (parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
          return;
        }
      }
    } catch {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
    }
    const fresh = createNewSession();
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
  }, []);

  // Support deep-linked context handoff from Emergency Assistant / Threat History (?prompt=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const prefill = params.get("prompt");
    if (prefill && prefill.trim()) {
      setInputValue(prefill.trim().slice(0, 1800));
    }
  }, []);

  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  useEffect(() => {
    if (sessions.length === 0) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 20)));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [sessions]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || createInitialAssistantMessages();

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    if (messages.length > prevMessageCountRef.current || isLoading || interimTranscript) {
      el.scrollTop = el.scrollHeight;
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length, isLoading, interimTranscript]);

  const updateActiveMessages = (
    updater: (prev: AssistantMessage[]) => AssistantMessage[],
    maybeTitle?: string
  ) => {
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== activeSession?.id) return sess;
        const nextMessages = updater(sess.messages);
        return {
          ...sess,
          title: maybeTitle || sess.title,
          updatedAt: new Date().toISOString(),
          messages: nextMessages,
        };
      })
    );
  };

  const handleSend = async (textToSend?: string, overrideFriendlyTalk?: boolean) => {
    const query = (textToSend || inputValue).trim();
    if (!query || isLoading || !activeSession) return;

    const useFriendlyVoiceOnly = Boolean(overrideFriendlyTalk ?? friendlyTalkRef.current);

    if (isListening) {
      stopListening();
    }

    if (useFriendlyVoiceOnly) {
      setUnmuted();
      setInputValue("");
      setVoiceTurn({ lastQuery: query });
      setIsLoading(true);
      try {
        const replyMsg = await sendAssistantChatMessage({
          query,
          selectedLanguage: selectedLang,
          history: voiceSessionHistory.slice(-6),
          friendlyTalk: true,
        });

        if (replyMsg.isError) {
          setVoiceTurn({
            lastQuery: query,
            errorText: replyMsg.content,
            errorCode: replyMsg.errorCode,
            retryPrompt: replyMsg.retryPrompt || query,
          });
        } else {
          setVoiceSessionHistory((prev) => [
            ...prev.slice(-6),
            { role: "user", content: query },
            { role: "assistant", content: replyMsg.content },
          ]);
          if (replyMsg.language && replyMsg.language !== "en-IN" && selectedLang === "en-IN") {
            setSelectedLang(replyMsg.language);
          }
          setVoiceTurn({
            lastQuery: query,
            lastReplyId: replyMsg.id,
            lastReplyText: replyMsg.content,
            lastLanguage: replyMsg.language,
          });
          speakText(replyMsg.content, replyMsg.id, replyMsg.language, true);
        }
      } finally {
        setIsLoading(false);
      }
      return;
    }

    const userMsg: AssistantMessage = {
      id: "u-" + Date.now(),
      role: "user",
      content: query,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    const nextTitle =
      activeSession.title === "New Loan Safety Chat"
        ? query.slice(0, 38) + (query.length > 38 ? "..." : "")
        : activeSession.title;

    updateActiveMessages((prev) => [...prev, userMsg], nextTitle);
    if (!textToSend) setInputValue("");
    setIsLoading(true);

    try {
      const replyMsg = await sendAssistantChatMessage({
        query,
        selectedLanguage: selectedLang,
        history: historyPayload,
        friendlyTalk: false,
      });

      updateActiveMessages((prev) => [...prev, replyMsg]);

      if (!replyMsg.isError && replyMsg.language && replyMsg.language !== "en-IN" && selectedLang === "en-IN") {
        setSelectedLang(replyMsg.language);
      }

      if (!replyMsg.isError && !isMuted) {
        speakText(replyMsg.content, replyMsg.id, replyMsg.language);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceInputClick = () => {
    if (isListening) {
      stopListening();
    } else {
      if (friendlyTalkRef.current) {
        setUnmuted();
      }
      startListening(
        (finalTranscript) => {
          setInputValue(finalTranscript);
          handleSend(finalTranscript, friendlyTalkRef.current);
        },
        (liveTranscript) => {
          setInputValue(liveTranscript);
        }
      );
    }
  };

  const toggleFriendlyTalkMode = () => {
    stopSpeaking();
    cancelListening();
    setFriendlyTalkMode((prev) => {
      const next = !prev;
      if (next) {
        setUnmuted();
        setVoiceTurn(null);
      }
      return next;
    });
  };

  const handleNewChat = () => {
    stopSpeaking();
    cancelListening();
    const fresh = createNewSession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setInputValue("");
  };

  const handleClearCurrentChat = () => {
    stopSpeaking();
    cancelListening();
    updateActiveMessages(() => createInitialAssistantMessages(), "New Loan Safety Chat");
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 py-2 sm:py-6 relative">
      {/* Mobile Slide-Over Scrim & Drawer rendered outside .bb-glass to avoid backdrop-filter containing-block clipping */}
      {sidebarOpen && (
        <>
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm lg:hidden"
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-[70] w-[82vw] max-w-[300px] flex flex-col border-r border-purple-500/35 bg-[#080414] p-4 space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.98)] lg:hidden">
            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                onClick={() => {
                  handleNewChat();
                  closeMobileSidebar();
                }}
                className="flex-1 min-h-[42px] rounded-xl gap-2 justify-center"
              >
                <Plus className="h-4 w-4" />
                <span>New Chat</span>
              </Button>

              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2.5 min-w-[40px] min-h-[40px] rounded-xl border border-purple-500/30 bg-[#120b24] text-purple-200 hover:text-white flex items-center justify-center"
                aria-label="Hide chat history"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5 flex-1 overflow-y-auto pr-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-purple-300/75 px-2 pb-1">
                Chat History
              </p>
              {sessions.map((sess) => {
                const isActive = sess.id === activeSession?.id;
                return (
                  <button
                    key={sess.id}
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setActiveSessionId(sess.id);
                      closeMobileSidebar();
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[42px] rounded-xl text-xs flex items-center gap-2 transition-all border ${
                      isActive
                        ? "bg-purple-600/25 border-purple-400/50 text-white font-semibold"
                        : "bg-transparent border-transparent text-purple-200/75 hover:bg-purple-500/10 hover:text-white"
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                    <span className="truncate">{sess.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-purple-500/20 space-y-2 text-[11px] text-purple-200/70">
              <p className="leading-relaxed">
                BB-AI focuses strictly on loan app checks, borrowing safety, recovery harassment, and cyber-fraud support.
              </p>
            </div>
          </aside>
        </>
      )}

      <div className="bb-glass rounded-2xl sm:rounded-3xl border border-purple-500/30 overflow-hidden flex flex-col lg:flex-row h-[calc(100dvh-4.25rem)] sm:h-[calc(100dvh-5.5rem)] lg:h-[760px] shadow-[0_0_50px_-14px_rgba(147,51,234,0.45)]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-72 shrink-0 flex-col border-r border-purple-500/25 bg-[#080414]/90 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              onClick={handleNewChat}
              className="flex-1 min-h-[42px] rounded-xl gap-2 justify-center"
            >
              <Plus className="h-4 w-4" />
              <span>New Chat</span>
            </Button>
          </div>

          <div className="space-y-1.5 flex-1 overflow-y-auto pr-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-purple-300/75 px-2 pb-1">
              Chat History
            </p>
            {sessions.map((sess) => {
              const isActive = sess.id === activeSession?.id;
              return (
                <button
                  key={sess.id}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setActiveSessionId(sess.id);
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[42px] rounded-xl text-xs flex items-center gap-2 transition-all border ${
                    isActive
                      ? "bg-purple-600/25 border-purple-400/50 text-white font-semibold"
                      : "bg-transparent border-transparent text-purple-200/75 hover:bg-purple-500/10 hover:text-white"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                  <span className="truncate">{sess.title}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-purple-500/20 space-y-2 text-[11px] text-purple-200/70">
            <p className="leading-relaxed">
              BB-AI focuses strictly on loan app checks, borrowing safety, recovery harassment, and cyber-fraud support.
            </p>
          </div>
        </aside>

        {/* Main Conversation Area */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#070411]/60">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2 sm:py-4 border-b border-purple-500/25 bg-[#0b061a]/90 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-1.5 min-w-[36px] min-h-[36px] rounded-xl border border-purple-500/30 bg-[#120b24] text-purple-200 hover:text-white flex items-center justify-center shrink-0"
                aria-label="Show chat history"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <div className="hidden sm:flex h-10 w-10 rounded-xl bg-purple-600/25 border border-purple-400/40 items-center justify-center text-purple-200 shadow-[0_0_16px_-4px_rgba(168,85,247,0.75)] shrink-0">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[13.5px] leading-tight sm:text-lg font-extrabold text-white line-clamp-2 sm:line-clamp-none">
                  {ASSISTANT_UI_COPY.welcomeHeading}
                </h1>
                <p className="hidden sm:block text-xs text-purple-200/75">
                  {ASSISTANT_UI_COPY.welcomeDescription}
                </p>
              </div>
            </div>

            {/* Language + Voice + Clear Controls */}
            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1 rounded-xl bg-[#120b24] border border-purple-500/25 px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs min-h-[34px]">
                <Globe className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                <select
                  aria-label="Response Language"
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value as any)}
                  className="bg-transparent text-white text-[11px] sm:text-xs focus:outline-none cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-[#0b061a] text-white">
                      {lang.flag} {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                <Button
                  type="button"
                  variant={friendlyTalkMode ? "brand" : "outline"}
                  size="sm"
                  onClick={toggleFriendlyTalkMode}
                  aria-pressed={friendlyTalkMode}
                  data-testid="friendly-talk-toggle"
                  className={`rounded-full h-8 sm:h-9 px-2.5 sm:px-3.5 text-[11px] sm:text-xs gap-1.5 ${
                    friendlyTalkMode
                      ? "border border-amber-400/60 shadow-[0_0_20px_-4px_rgba(251,191,36,0.55)]"
                      : "border-purple-400/45 text-purple-100 hover:border-amber-400/50"
                  }`}
                >
                  <AudioLines className={`h-3.5 w-3.5 ${friendlyTalkMode ? "text-amber-300 animate-pulse" : "text-purple-300"}`} />
                  <span>{friendlyTalkMode ? "Friendly Talk: ON" : "Friendly Talk"}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={toggleMute}
                  className={`rounded-full h-8 sm:h-9 px-2.5 sm:px-3 text-[11px] sm:text-xs gap-1.5 ${
                    isMuted ? "text-purple-200/70" : "border-purple-400/60 text-purple-200"
                  }`}
                >
                  {isMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-purple-300" />
                  )}
                  <span>{isMuted ? "Muted" : "Voice On"}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearCurrentChat}
                  className="rounded-full h-8 sm:h-9 px-2.5 sm:px-3 text-[11px] sm:text-xs gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden min-[380px]:inline">Clear Chat</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Notices (Listening / TTS / STT Errors) */}
          {ttsWarning && (
            <div className="mx-4 sm:mx-6 mt-3 px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{ttsWarning}</span>
            </div>
          )}

          {sttError && (
            <div className="mx-4 sm:mx-6 mt-3 px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{sttError}</span>
            </div>
          )}

          {/* Main Stage: Either Voice-Only Friendly Talk OR Standard Chat */}
          {friendlyTalkMode ? (
            <div
              data-testid="friendly-talk-stage"
              className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center p-5 sm:p-8 text-center space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-purple-600/20 border border-amber-400/40 text-[11px] font-semibold text-amber-200">
                <AudioLines className="h-3.5 w-3.5 text-amber-300" />
                <span>Friendly Talk — Voice-Only Conversation (No Text Reply Shown)</span>
              </div>

              {/* Animated Voice Orb */}
              <div className="relative flex items-center justify-center py-2">
                {(isListening || isSpeaking || isLoading || isTranscribing) && (
                  <span
                    className={`absolute h-36 w-36 sm:h-44 sm:w-44 rounded-full border-2 animate-ping opacity-30 ${
                      isListening
                        ? "border-rose-400"
                        : isSpeaking
                        ? "border-amber-400"
                        : "border-purple-400"
                    }`}
                  />
                )}
                <button
                  type="button"
                  onClick={handleVoiceInputClick}
                  disabled={isLoading || isTranscribing}
                  aria-label={isListening ? "Stop speaking and send" : "Start Friendly Talk voice question"}
                  className={`relative h-28 w-28 sm:h-36 sm:w-36 rounded-full flex flex-col items-center justify-center border-2 transition-all shadow-2xl ${
                    isListening
                      ? "bg-rose-500/25 border-rose-400 text-rose-100 shadow-[0_0_50px_-6px_rgba(244,63,94,0.65)] scale-105"
                      : isSpeaking
                      ? "bg-gradient-to-br from-purple-600/45 to-amber-500/30 border-amber-400 text-white shadow-[0_0_50px_-6px_rgba(251,191,36,0.55)]"
                      : isLoading || isTranscribing
                      ? "bg-purple-600/25 border-purple-400/70 text-purple-200 animate-pulse"
                      : "bg-gradient-to-br from-purple-600/35 to-[#160b2e] border-purple-400/60 text-white hover:border-amber-300 hover:scale-105 shadow-[0_0_45px_-8px_rgba(168,85,247,0.7)]"
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="h-8 w-8 sm:h-9 sm:w-9 text-rose-300 mb-1" />
                      <span className="text-[11px] font-bold">Stop &amp; Ask</span>
                    </>
                  ) : isSpeaking ? (
                    <>
                      <Volume2 className="h-9 w-9 sm:h-10 sm:w-10 text-amber-300 mb-1 animate-pulse" />
                      <span className="text-[11px] font-bold">Speaking...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-9 w-9 sm:h-10 sm:w-10 text-purple-200 mb-1" />
                      <span className="text-[11px] font-bold">
                        {isTranscribing ? "Listening..." : isLoading ? "Thinking..." : "Tap to Speak"}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <div className="max-w-md space-y-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  {isListening
                    ? `Listening (${recordingTimeFormatted})... Speak clearly`
                    : isTranscribing
                    ? "Understanding your voice..."
                    : isLoading
                    ? "Checking RBI directories & preparing voice reply..."
                    : isSpeaking && !isPaused
                    ? "BB-AI is answering by voice..."
                    : isSpeaking && isPaused
                    ? "Voice reply paused"
                    : voiceTurn?.lastReplyText
                    ? "Voice reply ready — tap below to talk again"
                    : "Talk freely about any loan app or scam"}
                </h2>
                <p className="text-xs sm:text-sm text-purple-200/75 leading-relaxed">
                  {isListening && interimTranscript
                    ? `Hearing: "${interimTranscript}"`
                    : voiceTurn?.lastQuery && !isListening
                    ? `You asked about: "${voiceTurn.lastQuery}"`
                    : "In Friendly Talk mode, microphone questions receive spoken audio answers only without text message bubbles."}
                </p>
              </div>

              {/* Audio Playback Controls while or after speaking */}
              {(isSpeaking || voiceTurn?.lastReplyText) && !isListening && !isLoading && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {isSpeaking ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={isPaused ? resumeSpeaking : pauseSpeaking}
                      className="rounded-xl gap-1.5"
                    >
                      {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                      <span>{isPaused ? "Resume Voice" : "Pause Voice"}</span>
                    </Button>
                  ) : null}

                  {isSpeaking && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={stopSpeaking}
                      className="rounded-xl gap-1.5 border-rose-500/40 text-rose-200"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Stop Voice</span>
                    </Button>
                  )}

                  {voiceTurn?.lastReplyText && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        replaySpeaking(
                          voiceTurn.lastReplyText!,
                          voiceTurn.lastReplyId || "voice-replay",
                          voiceTurn.lastLanguage || selectedLang
                        )
                      }
                      className="rounded-xl gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Replay Answer</span>
                    </Button>
                  )}
                </div>
              )}

              {/* Honest Provider Error Card inside Friendly Talk if AI provider failed */}
              {voiceTurn?.errorText && (
                <div
                  data-testid="assistant-provider-error"
                  className="max-w-md w-full p-4 rounded-2xl bg-rose-500/15 border border-rose-500/45 text-left space-y-2 text-xs text-rose-100"
                >
                  <div className="flex items-center gap-2 font-bold text-rose-300 uppercase tracking-wider">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Live AI Provider Unavailable</span>
                  </div>
                  <p>{voiceTurn.errorText}</p>
                  {voiceTurn.retryPrompt && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleSend(voiceTurn.retryPrompt, true)}
                      className="rounded-xl gap-1.5 border-rose-400/50 text-rose-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry Voice Question</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div
              ref={messagesContainerRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 sm:p-6 space-y-3 sm:space-y-6"
            >
              <AssistantMessageList
                messages={messages}
                isLoading={isLoading}
                copiedId={copiedId}
                expandedSourcesId={expandedSourcesId}
                currentSpeakingId={currentSpeakingId}
                isPaused={isPaused}
                onCopy={copyToClipboard}
                onToggleSources={(id) =>
                  setExpandedSourcesId(expandedSourcesId === id ? null : id)
                }
                onSpeak={(text, id) => speakText(text, id, selectedLang)}
                onPause={pauseSpeaking}
                onResume={resumeSpeaking}
                onStopSpeaking={stopSpeaking}
                onReplay={(text, id) => replaySpeaking(text, id, selectedLang)}
                onSelectSuggestion={(s) => handleSend(s)}
              />
            </div>
          )}

          {/* Voice Recording Banner */}
          {(isListening || isTranscribing) && (
            <div className="mx-4 sm:mx-6 mb-2 px-4 py-2.5 rounded-2xl bg-purple-600/20 border border-purple-400/45 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-white">
                <span className="flex h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping" />
                <span className="font-semibold">
                  {isTranscribing
                    ? "Converting speech to text..."
                    : `Listening (${recordingTimeFormatted})... Speak in ${
                        SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.label
                      }`}
                </span>
                {interimTranscript && (
                  <span className="text-purple-200/80 italic truncate max-w-xs">
                    &ldquo;{interimTranscript}&rdquo;
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {isListening && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={stopListening}
                    className="h-7 px-3 rounded-lg text-xs gap-1"
                  >
                    <Square className="h-3 w-3" />
                    <span>Stop</span>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={cancelListening}
                  className="text-xs text-purple-200 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Bottom Composer (Voice-Only Deck when Friendly Talk ON, Full Composer otherwise) */}
          <div className="p-2.5 sm:p-5 border-t border-purple-500/25 bg-[#0b061a]/95 space-y-1 sm:space-y-2 shrink-0">
            {friendlyTalkMode ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5 py-1">
                <Button
                  type="button"
                  onClick={handleVoiceInputClick}
                  disabled={isLoading || isTranscribing}
                  className={`rounded-2xl h-11 px-6 gap-2 font-bold ${
                    isListening
                      ? "bg-rose-600 hover:bg-rose-500 text-white"
                      : "bb-purple-cta text-white"
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="h-4 w-4" />
                      <span>Stop &amp; Send Voice ({recordingTimeFormatted})</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      <span>Speak Your Question</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={toggleFriendlyTalkMode}
                  className="rounded-2xl h-11 px-4 text-xs"
                >
                  Switch to Text Chat
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-1.5 sm:gap-2.5"
              >
                <button
                  type="button"
                  onClick={handleVoiceInputClick}
                  disabled={isLoading || isTranscribing}
                  title={isListening ? "Stop voice input" : "Start microphone voice input"}
                  aria-label={isListening ? "Stop voice input" : "Start voice input"}
                  className={`p-2 sm:p-3 min-w-[42px] min-h-[42px] sm:min-w-0 sm:min-h-0 rounded-xl border transition-all shrink-0 flex items-center justify-center ${
                    isListening
                      ? "bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse"
                      : "bg-[#140d28] border-purple-500/35 text-purple-200 hover:border-purple-400 hover:text-white"
                  }`}
                >
                  {isListening ? (
                    <Square className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                </button>

                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                  placeholder={
                    isListening
                      ? "Listening... speak now"
                      : ASSISTANT_UI_COPY.inputPlaceholderSuffix
                  }
                  className="flex-1 min-w-0 h-[42px] sm:h-12 rounded-xl bg-[#110a22] border border-purple-500/30 px-3 sm:px-4 text-[13.5px] sm:text-sm text-white placeholder:text-purple-200/45 focus:outline-none focus:border-purple-400"
                />

                <Button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  className="h-[42px] sm:h-12 px-3 sm:px-5 rounded-xl gap-2 shrink-0 min-w-[42px]"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            )}

            <p className="text-[10px] sm:text-[11px] text-center text-purple-200/65 leading-snug">
              {friendlyTalkMode
                ? "Friendly Talk voice-only mode: spoken questions are answered aloud with no printed chat bubbles."
                : ASSISTANT_UI_COPY.footerDisclaimer}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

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
} from "lucide-react";
import { useVoiceSpeech, SUPPORTED_LANGUAGES } from "@/hooks/useVoiceSpeech";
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

export function BbAiWorkspace() {
  const [sessions, setSessions] = useState<ChatSessionItem[]>(() => [createNewSession()]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedSourcesId, setExpandedSourcesId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    selectedLang,
    setSelectedLang,
    isListening,
    isTranscribing,
    recordingTimeFormatted,
    interimTranscript,
    sttError,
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
  } = useVoiceSpeech();

  // Hydrate persisted chat history cleanly on client
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatSessionItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
          return;
        }
      }
    } catch {
      // Ignore storage corruption cleanly
    }
    const fresh = createNewSession();
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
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
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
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

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || inputValue).trim();
    if (!query || isLoading || !activeSession) return;

    if (isListening) {
      stopListening();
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
      });

      updateActiveMessages((prev) => [...prev, replyMsg]);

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
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
      <div className="bb-glass rounded-3xl border border-purple-500/30 overflow-hidden flex flex-col lg:flex-row min-h-[760px] shadow-[0_0_50px_-14px_rgba(147,51,234,0.45)]">
        {/* Left Sidebar: ChatGPT-style History & New Chat */}
        <aside
          className={`${
            sidebarOpen ? "flex" : "hidden lg:flex"
          } lg:w-72 shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-purple-500/25 bg-[#080414]/90 p-4 space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              onClick={handleNewChat}
              className="flex-1 rounded-xl gap-2 justify-center"
            >
              <Plus className="h-4 w-4" />
              <span>New Chat</span>
            </Button>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-xl border border-purple-500/25 text-purple-200 hover:text-white"
              aria-label="Hide chat history"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1.5 flex-1 overflow-y-auto max-h-[240px] lg:max-h-[480px] pr-1">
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
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs flex items-center gap-2 transition-all border ${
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
        <div className="flex-1 flex flex-col min-w-0 bg-[#070411]/60">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-purple-500/25 bg-[#0b061a]/80">
            <div className="flex items-center gap-3">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl border border-purple-500/25 text-purple-200 hover:text-white"
                  aria-label="Show chat history"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}
              <div className="h-10 w-10 rounded-xl bg-purple-600/25 border border-purple-400/40 flex items-center justify-center text-purple-200 shadow-[0_0_16px_-4px_rgba(168,85,247,0.75)]">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-extrabold text-white">
                  {ASSISTANT_UI_COPY.welcomeHeading}
                </h1>
                <p className="text-xs text-purple-200/75">
                  {ASSISTANT_UI_COPY.welcomeDescription}
                </p>
              </div>
            </div>

            {/* Language + Voice + Clear Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-[#120b24] border border-purple-500/25 px-2.5 py-1 text-xs">
                <Globe className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                <select
                  aria-label="Response Language"
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value as any)}
                  className="bg-transparent text-white text-xs focus:outline-none cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-[#0b061a] text-white">
                      {lang.flag} {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleMute}
                className={`rounded-full text-xs gap-1.5 ${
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
                className="rounded-full text-xs gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Chat</span>
              </Button>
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

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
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
            <div ref={messagesEndRef} />
          </div>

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

          {/* Bottom Composer */}
          <div className="p-4 sm:p-5 border-t border-purple-500/25 bg-[#0b061a]/90 space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2.5"
            >
              <button
                type="button"
                onClick={handleVoiceInputClick}
                disabled={isLoading || isTranscribing}
                title={isListening ? "Stop voice input" : "Start microphone voice input"}
                aria-label={isListening ? "Stop voice input" : "Start voice input"}
                className={`p-3 rounded-xl border transition-all shrink-0 ${
                  isListening
                    ? "bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse"
                    : "bg-[#140d28] border-purple-500/35 text-purple-200 hover:border-purple-400 hover:text-white"
                }`}
              >
                {isListening ? (
                  <Square className="h-5 w-5" />
                ) : (
                  <Mic className="h-5 w-5" />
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
                className="flex-1 h-12 rounded-xl bg-[#110a22] border border-purple-500/30 px-4 text-sm text-white placeholder:text-purple-200/45 focus:outline-none focus:border-purple-400"
              />

              <Button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                className="h-12 px-5 rounded-xl gap-2 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </form>

            <p className="text-[11px] text-center text-purple-200/65">
              {ASSISTANT_UI_COPY.footerDisclaimer}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

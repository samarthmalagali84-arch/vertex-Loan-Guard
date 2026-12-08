"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Bot,
  Send,
  RefreshCw,
  ShieldCheck,
  Mic,
  Volume2,
  VolumeX,
  Square,
  AlertTriangle,
  Globe,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import { useVoiceSpeech, SUPPORTED_LANGUAGES } from "@/hooks/useVoiceSpeech";
import {
  AssistantMessage,
  ASSISTANT_UI_COPY,
  createInitialAssistantMessages,
  sendAssistantChatMessage,
} from "@/lib/assistant-client";
import { AssistantMessageList } from "@/components/assistant/assistant-message-list";

export function AssistantSection() {
  const [messages, setMessages] = useState<AssistantMessage[]>(createInitialAssistantMessages);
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

    const userMsg: AssistantMessage = {
      id: "u-" + Date.now(),
      role: "user",
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputValue("");
    setIsLoading(true);

    try {
      const replyMsg = await sendAssistantChatMessage({
        query,
        selectedLanguage: selectedLang,
        history: historyPayload,
      });

      setMessages((prev) => [...prev, replyMsg]);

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

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleReset = () => {
    stopSpeaking();
    cancelListening();
    setMessages(createInitialAssistantMessages());
  };

  return (
    <section id="assistant" className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 scroll-mt-24">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-brand/10 border border-brand/20 text-brand mb-3">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{ASSISTANT_UI_COPY.badgeLabel}</span>
            <span className="text-[10px] bg-brand/20 text-brand px-1.5 py-0.5 rounded-full font-mono">
              {ASSISTANT_UI_COPY.chipLabel}
            </span>
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {ASSISTANT_UI_COPY.headerTitlePrefix}{" "}
            <span className="text-brand">{ASSISTANT_UI_COPY.headerTitleAccent}</span>
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base mt-1 max-w-2xl">
            {ASSISTANT_UI_COPY.headerDescription}
          </p>
        </div>

        {/* Global Controls: Language Selector, Voice Mute, Reset, Full Screen */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center bg-card/80 border border-border/60 rounded-2xl p-1 shadow-sm gap-1">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                type="button"
                key={lang.code}
                onClick={() => setSelectedLang(lang.code)}
                className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all ${
                  selectedLang === lang.code
                    ? "bg-brand text-white font-semibold shadow-sm shadow-brand/20"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title={lang.nativeLabel}
              >
                <span>
                  {lang.flag} {lang.label}
                </span>
              </button>
            ))}
          </div>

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
              className="rounded-full text-xs gap-1.5 shadow-[0_0_15px_rgba(73,83,245,0.25)]"
            >
              <span>Full Screen Assistant</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* TTS Warning Banner */}
      {ttsWarning && (
        <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
            <span>{ttsWarning}</span>
          </div>
        </div>
      )}

      {/* STT Error Banner */}
      {sttError && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
            <span>{sttError}</span>
          </div>
          <button onClick={() => cancelListening()} className="text-xs text-rose-600 dark:text-rose-400 font-bold hover:underline">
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
                <span className="text-xs font-bold text-foreground">
                  {ASSISTANT_UI_COPY.headerTitlePrefix} {ASSISTANT_UI_COPY.headerTitleAccent}
                </span>
                <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              </div>
              <span className="text-[10px] text-muted-foreground">{ASSISTANT_UI_COPY.portalSubtitle}</span>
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
          <AssistantMessageList
            messages={messages}
            isLoading={isLoading}
            copiedId={copiedId}
            expandedSourcesId={expandedSourcesId}
            currentSpeakingId={currentSpeakingId}
            isPaused={isPaused}
            onCopy={copyToClipboard}
            onToggleSources={(id) => setExpandedSourcesId(expandedSourcesId === id ? null : id)}
            onSpeak={(content, id) => speakText(content, id)}
            onPause={pauseSpeaking}
            onResume={resumeSpeaking}
            onStopSpeaking={stopSpeaking}
            onReplay={(content, id) => replaySpeaking(content, id)}
            onSelectSuggestion={(text) => handleSend(text)}
          />
          <div ref={messagesEndRef} />
        </div>

        {/* Live Speech Recognition Continuous Waveform */}
        {isListening && (
          <div className="px-6 py-2.5 bg-brand/10 border-t border-brand/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isTranscribing ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-brand">
                  <div className="h-3 w-3 border-2 border-brand border-t-transparent rounded-full animate-spin" />
                  <span>
                    Transcribing ({SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.label})...
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-[11px] font-mono font-semibold text-rose-500 dark:text-rose-400">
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
                type="button"
                onClick={stopListening}
                disabled={isTranscribing}
                className="text-xs text-brand hover:text-white hover:bg-brand font-semibold px-3 py-1 rounded bg-brand/20 border border-brand/40 transition-colors disabled:opacity-50"
              >
                Done Speaking
              </button>
              <button
                type="button"
                onClick={cancelListening}
                className="text-xs text-rose-500 dark:text-rose-400 hover:underline font-semibold px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30"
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
            <Button
              type="button"
              onClick={handleVoiceInputClick}
              variant="outline"
              disabled={isLoading}
              className={`rounded-xl px-3 py-3 h-auto border transition-all ${
                isListening
                  ? "bg-rose-500/20 text-rose-500 border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.4)] animate-pulse"
                  : "border-border/60 hover:border-brand/50 text-foreground hover:text-brand"
              }`}
              title={
                isListening
                  ? "Stop listening and send"
                  : `Continuous voice input in ${SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.label}`
              }
            >
              {isListening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Ask about loan safety in ${SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.nativeLabel} ${ASSISTANT_UI_COPY.inputPlaceholderSuffix}`}
              disabled={isLoading}
              className="flex-1 bg-muted/30 border border-border/60 rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand/60 focus:ring-1 focus:ring-brand/40 transition-all"
            />

            <Button
              type="submit"
              variant="brand"
              disabled={isLoading || !inputValue.trim()}
              className="rounded-xl px-4 py-3 h-auto gap-2 font-semibold shadow-[0_0_15px_rgba(73,83,245,0.25)]"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
          <div className="mt-2 text-center">
            <span className="text-[10px] text-muted-foreground">{ASSISTANT_UI_COPY.footerDisclaimer}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

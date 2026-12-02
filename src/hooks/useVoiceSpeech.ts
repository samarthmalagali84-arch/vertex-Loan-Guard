"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export type SupportedLanguage = 
  | "en-IN" 
  | "kn-IN" 
  | "hi-IN" 
  | "mr-IN" 
  | "te-IN" 
  | "ta-IN" 
  | "ml-IN";

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  flag: string;
  prefix: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en-IN", label: "English", nativeLabel: "English (India)", flag: "🇮🇳", prefix: "en" },
  { code: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ", flag: "🟡🔴", prefix: "kn" },
  { code: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी", flag: "🇮🇳", prefix: "hi" },
  { code: "mr-IN", label: "Marathi", nativeLabel: "मराठी", flag: "🇮🇳", prefix: "mr" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు", flag: "🇮🇳", prefix: "te" },
  { code: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்", flag: "🇮🇳", prefix: "ta" },
  { code: "ml-IN", label: "Malayalam", nativeLabel: "മലയാളം", flag: "🇮🇳", prefix: "ml" }
];

export type ListeningState = 
  | "idle" 
  | "requesting" 
  | "listening" 
  | "processing" 
  | "transcribing" 
  | "stopped" 
  | "error";

export function useVoiceSpeech() {
  const [selectedLang, setSelectedLang] = useState<SupportedLanguage>("en-IN");
  const [listeningState, setListeningState] = useState<ListeningState>("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [sttError, setSttError] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  // TTS State
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentSpeakingId, setCurrentSpeakingId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [ttsWarning, setTtsWarning] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Browser support flags
  const [isSttSupported, setIsSttSupported] = useState(true);
  const [isTtsSupported, setIsTtsSupported] = useState(true);

  // Audio recording refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const timerIntervalRef = useRef<any>(null);
  const onFinalCallbackRef = useRef<((text: string) => void) | null>(null);
  const onLiveCallbackRef = useRef<((text: string) => void) | null>(null);
  
  // Audio player ref for neural TTS
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const lastSpokenTextRef = useRef<string>("");

  // Populate browser voices for fallback
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!navigator.mediaDevices || !window.MediaRecorder) {
      // Check if Web Speech fallback exists
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setIsSttSupported(false);
      }
    }

    if (!("speechSynthesis" in window)) {
      setIsTtsSupported(false);
    } else {
      const loadVoices = () => {
        const v = window.speechSynthesis.getVoices();
        if (v && v.length > 0) setAvailableVoices(v);
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  // Format recording seconds to MM:SS
  const recordingTimeFormatted = (() => {
    const mins = Math.floor(recordingSeconds / 60);
    const secs = recordingSeconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  })();

  // Helper to cleanup media streams and timers
  const cleanupRecording = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  // Teardown on unmount
  useEffect(() => {
    return () => {
      cleanupRecording();
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current = null;
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cleanupRecording]);

  /**
   * Start MediaRecorder continuous capture.
   * Recording will NOT auto-stop on silence; continues until stopListening() is called.
   */
  const startListening = useCallback(
    async (
      onFinalTranscript: (text: string) => void,
      onLiveTranscript?: (text: string) => void
    ) => {
      if (typeof window === "undefined") return;

      // Stop any active speech playback
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current = null;
      }
      if (window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setIsPaused(false);
      setCurrentSpeakingId(null);

      setSttError(null);
      setListeningState("requesting");
      setInterimTranscript("");
      setRecordingSeconds(0);
      audioChunksRef.current = [];
      onFinalCallbackRef.current = onFinalTranscript;
      onLiveCallbackRef.current = onLiveTranscript || null;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setSttError("Microphone access is not supported by your browser environment.");
        setListeningState("error");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        mediaStreamRef.current = stream;

        // Choose best supported audio mime type
        let mimeType = "audio/webm;codecs=opus";
        if (typeof MediaRecorder.isTypeSupported === "function") {
          if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
            mimeType = "audio/webm;codecs=opus";
          } else if (MediaRecorder.isTypeSupported("audio/webm")) {
            mimeType = "audio/webm";
          } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
            mimeType = "audio/mp4";
          } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
            mimeType = "audio/ogg";
          }
        }

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstart = () => {
          setListeningState("listening");
          // Start timer interval
          timerIntervalRef.current = setInterval(() => {
            setRecordingSeconds((prev) => prev + 1);
          }, 1000);
        };

        recorder.onerror = (e: any) => {
          console.error("[MediaRecorder Error]", e);
          setSttError("Audio recording encountered a hardware error.");
          setListeningState("error");
          cleanupRecording();
        };

        // Collect chunks in 250ms timeslices for smooth capture
        recorder.start(250);
      } catch (err: any) {
        console.error("[Microphone Permission/Init Error]", err);
        cleanupRecording();
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setSttError("Microphone permission was denied. Please allow microphone access in your browser settings.");
        } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
          setSttError("No microphone hardware was detected on your device.");
        } else {
          setSttError(`Microphone error: ${err.message || "Unable to start audio recording"}`);
        }
        setListeningState("error");
      }
    },
    [cleanupRecording]
  );

  /**
   * User explicitly presses Stop button.
   * Finalizes audio recording and sends to Groq Whisper backend (/api/audio/transcribe).
   */
  const stopListening = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      setListeningState("idle");
      cleanupRecording();
      return;
    }

    setListeningState("transcribing");
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    const currentLangPrefix = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang)?.prefix || "en";

    recorder.onstop = async () => {
      try {
        const audioChunks = audioChunksRef.current;
        if (!audioChunks || audioChunks.length === 0) {
          setSttError("No audio was recorded.");
          setListeningState("idle");
          cleanupRecording();
          return;
        }

        const mimeType = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunks, { type: mimeType });
        audioChunksRef.current = [];

        if (audioBlob.size < 200) {
          setSttError("Audio recording was too brief or empty. Please speak clearly and press Done.");
          setListeningState("idle");
          cleanupRecording();
          return;
        }

        // Call backend Groq Whisper transcribe endpoint
        const arrayBuffer = await audioBlob.arrayBuffer();
        const response = await fetch(`/api/audio/transcribe?language=${currentLangPrefix}`, {
          method: "POST",
          headers: {
            "Content-Type": mimeType
          },
          body: arrayBuffer
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.message || `Server returned HTTP ${response.status}`);
        }

        const data = await response.json();
        const transcribedText = (data.text || "").trim();

        if (transcribedText) {
          setInterimTranscript("");
          setSttError(null);
          if (onFinalCallbackRef.current) {
            onFinalCallbackRef.current(transcribedText);
          }
        } else {
          setSttError("Whisper did not detect any speech in the audio. Please try again.");
        }
      } catch (err: any) {
        console.error("[Transcription Error]", err);
        setSttError(`Voice transcription failed: ${err.message || "Network error"}`);
      } finally {
        setListeningState("idle");
        cleanupRecording();
      }
    };

    try {
      recorder.stop();
    } catch (e) {
      console.warn("[MediaRecorder Stop Exception]", e);
      setListeningState("idle");
      cleanupRecording();
    }
  }, [selectedLang, cleanupRecording]);

  /**
   * Cancel and discard current recording session
   */
  const cancelListening = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {}
    }
    audioChunksRef.current = [];
    cleanupRecording();
    setListeningState("idle");
    setInterimTranscript("");
    setRecordingSeconds(0);
    setSttError(null);
  }, [cleanupRecording]);

  /**
   * Detect language script from text
   */
  const detectTextScript = (text: string): SupportedLanguage => {
    if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";
    if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";
    if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
    if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN";
    if (/[\u0900-\u097F]/.test(text)) {
      if (/आहे|नाही|कसे|आणि|काय|करणार|झाले/i.test(text)) return "mr-IN";
      return "hi-IN";
    }
    return "en-IN";
  };

  /**
   * Browser Speech Synthesis fallback matching
   */
  const findMatchingBrowserVoice = (langCode: SupportedLanguage): SpeechSynthesisVoice | null => {
    const voices = availableVoices.length > 0 
      ? availableVoices 
      : (typeof window !== "undefined" && window.speechSynthesis ? window.speechSynthesis.getVoices() : []);

    if (!voices || voices.length === 0) return null;

    const opt = SUPPORTED_LANGUAGES.find(l => l.code === langCode);
    const prefix = opt ? opt.prefix : langCode.slice(0, 2);

    const exact = voices.find(v => v.lang.toLowerCase().replace(/_/g, '-') === langCode.toLowerCase());
    if (exact) return exact;

    const prefixMatch = voices.find(v => v.lang.toLowerCase().startsWith(prefix));
    if (prefixMatch) return prefixMatch;

    return null;
  };

  /**
   * Text-To-Speech with Backend Neural MP3 Audio + Browser Fallback
   */
  const speakText = useCallback(
    (text: string, messageId: string, forcedLang?: SupportedLanguage) => {
      if (typeof window === "undefined") return;
      if (isMuted) return;

      // Stop any currently playing audio
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current = null;
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      setTtsWarning(null);

      // Clean markdown tags, code blocks, URLs, and emojis for natural speech
      const cleanText = text
        .replace(/https?:\/\/\S+/g, "link")
        .replace(/#+\s*/g, "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[-*•]\s+/g, "")
        .replace(/>\s+/g, "")
        .replace(/[\u{1F300}-\u{1F9FF}]/gu, "")
        .trim();

      if (!cleanText) return;

      const targetLang = forcedLang || detectTextScript(cleanText);
      const langOption = SUPPORTED_LANGUAGES.find(l => l.code === targetLang);
      const langPrefix = langOption ? langOption.prefix : "en";

      lastSpokenTextRef.current = cleanText;

      // Primary: Stream Neural MP3 Audio from Backend (/api/audio/speak)
      const audioUrl = `/api/audio/speak?text=${encodeURIComponent(cleanText)}&language=${langPrefix}`;
      const audio = new Audio(audioUrl);
      audioElementRef.current = audio;

      audio.onplay = () => {
        setIsSpeaking(true);
        setIsPaused(false);
        setCurrentSpeakingId(messageId);
      };

      audio.onended = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        setCurrentSpeakingId(null);
        audioElementRef.current = null;
      };

      audio.onerror = () => {
        console.warn("[Neural TTS Playback Failed, falling back to Browser SpeechSynthesis]");
        audioElementRef.current = null;

        // Fallback to browser SpeechSynthesis
        if ("speechSynthesis" in window) {
          const matchedVoice = findMatchingBrowserVoice(targetLang);

          if (!matchedVoice && targetLang !== "en-IN") {
            setTtsWarning(
              `Notice: Audio streaming failed and browser has no native voice installed for ${langOption?.nativeLabel || targetLang}.`
            );
            setIsSpeaking(false);
            setIsPaused(false);
            setCurrentSpeakingId(null);
            return;
          }

          const utterance = new SpeechSynthesisUtterance(cleanText);
          utterance.lang = targetLang;
          utterance.rate = 1.0;
          if (matchedVoice) utterance.voice = matchedVoice;

          utterance.onstart = () => {
            setIsSpeaking(true);
            setIsPaused(false);
            setCurrentSpeakingId(messageId);
          };
          utterance.onend = () => {
            setIsSpeaking(false);
            setIsPaused(false);
            setCurrentSpeakingId(null);
          };
          utterance.onerror = () => {
            setIsSpeaking(false);
            setIsPaused(false);
            setCurrentSpeakingId(null);
          };

          utteranceRef.current = utterance;
          window.speechSynthesis.speak(utterance);
        } else {
          setIsSpeaking(false);
          setIsPaused(false);
          setCurrentSpeakingId(null);
        }
      };

      audio.play().catch((err) => {
        console.warn("[Audio autoplay prevented or failed]", err);
        // User interaction might be needed or stream failed
      });
    },
    [isMuted, availableVoices]
  );

  const pauseSpeaking = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      setIsPaused(true);
    } else if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, []);

  const resumeSpeaking = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.play();
      setIsPaused(false);
    } else if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setCurrentSpeakingId(null);
  }, []);

  const replaySpeaking = useCallback(
    (text: string, messageId: string, forcedLang?: SupportedLanguage) => {
      stopSpeaking();
      setTimeout(() => {
        speakText(text, messageId, forcedLang);
      }, 100);
    },
    [stopSpeaking, speakText]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stopSpeaking();
      }
      return next;
    });
  }, [stopSpeaking]);

  return {
    selectedLang,
    setSelectedLang,
    isListening: listeningState === "listening" || listeningState === "requesting" || listeningState === "transcribing",
    isRecording: listeningState === "listening",
    isTranscribing: listeningState === "transcribing",
    listeningState,
    recordingSeconds,
    recordingTimeFormatted,
    interimTranscript,
    sttError,
    isSpeaking,
    isPaused,
    currentSpeakingId,
    isMuted,
    ttsWarning,
    availableVoices,
    isSttSupported,
    isTtsSupported,
    startListening,
    stopListening,
    cancelListening,
    speakText,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    replaySpeaking,
    toggleMute
  };
}

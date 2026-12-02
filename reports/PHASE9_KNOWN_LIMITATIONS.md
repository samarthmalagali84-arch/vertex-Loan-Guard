# VERTEX Phase 9: Known Limitations & Operational Constraints

**Project**: VERTEX — Deals With Scams  
**Date**: November 24, 2026  
**Auditor**: Antigravity Engineering & QA Team  

---

## 1. Google Gemini API Quotas & Model Availability

### Current Reality:
1. **Model Availability**:
   - `gemini-3.5-flash-lite` is active, verified, and produces responses in English and all 6 tested Indic languages (Kannada, Hindi, Marathi, Telugu, Tamil, Malayalam).
   - `gemini-3.6-flash` and `gemini-3.5-flash` currently return HTTP 429 (`You exceeded your current quota`) under free tier limits.
   - Older models (`gemini-1.5-flash`, `gemini-2.0-flash`, `gemini-2.5-flash`) return HTTP 404 (`no longer available to new users`).
2. **Mitigation Implemented**:
   - Standardized `llmService.js` on `gemini-3.5-flash-lite` with exponential retry backoff (up to 2 retry attempts with 1200ms delay on 503/429).
   - In the event of total network failure, the service falls back to the grounded local safety engine, ensuring the user always receives safety guidance rather than an unhandled crash.

---

## 2. Browser Speech Synthesis & Recognition Portability

### Current Reality:
1. **Web Speech API Availability**:
   - The Web Speech API (`webkitSpeechRecognition` / `SpeechRecognition`) is natively supported on Google Chrome, Microsoft Edge, and Android Chrome. It requires an active microphone permission grant and an Internet connection for Google's cloud speech recognition engine.
   - On Firefox and desktop Safari, the Speech Recognition API may be disabled by default or have limited language support.
2. **Indic TTS Voice Variations**:
   - Operating systems vary significantly in installed Text-to-Speech voice packs:
     - Windows 11 commonly includes English (`en-IN`) and Hindi (`hi-IN`), but Kannada (`kn-IN`), Telugu (`te-IN`), Tamil (`ta-IN`), and Malayalam (`ml-IN`) voice engines may require downloading additional Windows Language Packs.
     - Android devices with Google Speech Services natively support all 7 Indic voices out of the box.
3. **Honest Fallback Enforcement**:
   - Rather than allowing an English voice engine to butcher Kannada or Telugu text into unintelligible phonetic gibberish, `src/hooks/useVoiceSpeech.ts` enforces the strict honest fallback rule: if no matching language voice exists on the client system, speech synthesis is halted, `ttsWarning` is set, and the native text is cleanly retained in the chat transcript.

---

## 3. Google Play Store Scraper Constraints

### Current Reality:
1. **Rate Limits & Anti-Bot Fingerprinting**:
   - The `google-play-scraper` library scrapes public Google Play Store web pages. Google occasionally rate-limits rapid automated requests from single IP addresses or returns localized web pages.
2. **Mitigation Implemented**:
   - Configured robust 6000ms timeouts with a search discovery fallback. If Play Store scraping times out or is blocked, the engine falls back to authoritative local RBI registries and static heuristic analysis without crashing.

---

## 4. RBI DLA & Regulated Entities Registry Currency

### Current Reality:
1. **Directory Updates**:
   - The canonical database `data/loanguard.db` contains 31 seeded authoritative lenders and 37 regulatory tables populated with RBI DLA disclosures up to late 2026.
   - The Reserve Bank of India updates its official Digital Lending App (DLA) repository periodically. Newly registered DLAs or newly approved co-lending partnerships formed after the last regulatory ingestion date require manual update or synchronization via periodic seed scripts.

---

## 5. APK Sideload Telemetry Limitations

### Current Reality:
1. **Static Analysis Only**:
   - In strict compliance with safety invariants, VERTEX never executes uploaded APKs.
   - Sophisticated malware that downloads second-stage payloads dynamically or decrypts strings in memory cannot be observed dynamically through static ZIP central directory inspection alone.
   - Static inspection successfully extracts the signing certificate SHA-256 fingerprint, declared Android permissions, and launcher icon, providing evidence-based scoring without risking the host environment.

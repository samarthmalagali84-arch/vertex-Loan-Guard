# VERTEX — Dataset Integration Gaps & Architectural Remediation Plan

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX System Architecture & Full-Stack Engineering Team  
**Scope:** Forensic analysis of disconnects between stored data intelligence and live runtime subsystems  
**Reference Document:** [reports/dataset_integration_gaps.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/dataset_integration_gaps.md)  

---

## 1. Executive Summary & Subsystem Coverage Matrix

A comprehensive trace of all 265 source code files in `backend/`, `ml_engine/`, and `src/` revealed significant architectural gaps where rich, authoritative datasets reside in repository folders but fail to feed the live user-facing scanners:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   SUBSYSTEM DATA INTEGRATION GAP MATRIX                                │
├───────────────────────┬───────────────────────────────┬───────────────────────────────┬────────────────┤
│ Subsystem / Feature   │ Currently Consumed Datasets   │ Idle / Disconnected Datasets  │ Gap Severity   │
├───────────────────────┼───────────────────────────────┼───────────────────────────────┼────────────────┤
│ Feature A: Loan App   │ `rbi_known_dlas.json` (14)    │ `findroid.db` (311 DLAs)      │ **CRITICAL**   │
│ Scanner               │ `rbi_dla_directory` (SQLite)  │ `killerloanapps` (1,000+ apps)│                │
├───────────────────────┼───────────────────────────────┼───────────────────────────────┼────────────────┤
│ Feature B: APK File   │ 26-permission binary vector   │ Drebin-215 (215 features)     │ **HIGH**       │
│ Scanner               │ V1 Random Forest model        │ MH-100K (100K hash lookups)   │                │
│                       │                               │ TUANDROMD (241 features)      │                │
├───────────────────────┼───────────────────────────────┼───────────────────────────────┼────────────────┤
│ Feature C: SMS /      │ V1 SMS model (UCI 2012 UK)    │ `scam_hum_india.csv` (2,272)  │ **HIGH**       │
│ Message Scanner       │ Rule regexes (UPI/OTP/URL)    │ `authentic_indian_sms_corpus` │                │
├───────────────────────┼───────────────────────────────┼───────────────────────────────┼────────────────┤
│ Feature D: Call &     │ V1 Harassment model (743 syn) │ Consumer complaint archives   │ **CRITICAL**   │
│ Threat Scanner        │ `caller_threat_intel.csv` (10)│ NCH recovery extortion logs   │                │
├───────────────────────┼───────────────────────────────┼───────────────────────────────┼────────────────┤
│ Feature E: AI Chat    │ System Prompt Guidelines      │ 15 Markdown policy guides in  │ **CRITICAL**   │
│ Assistant & Help      │ Keyword domain routing        │ `knowledge_base/` (0 RAG idx) │                │
└───────────────────────┴───────────────────────────────┴───────────────────────────────┴────────────────┘
```

---

## 2. In-Depth Subsystem Gap Analysis

### 2.1 Feature A: Loan Application & Lender Verification Engine
- **Current Runtime Flow:**
  - Client sends package name (e.g., `com.kreditbee.android`) or app name to `/api/v1/lenders/verify`.
  - `lenderVerificationEngine.js` performs Tier 1 check against `rbi_known_dlas.json` (14 hardcoded seed entries).
  - Performs Tier 2 check against `rbi_dla_directory` table in `data/loanguard.db` (2,930 rows).
  - Falls back to `scoreStorefrontRisk()` heuristic if unknown.
- **Integration Gap:**
  - **Zero Predatory Syndicate Blacklist:** The repository holds `findroid.db` with 311 identified predatory loan applications, but the backend has no blacklist table. If a user enters a known predatory package from Findroid (e.g., `com.cashloan.quickcredit`), the system reports "UNKNOWN LENDER" rather than "CONFIRMED FRAUDULENT SYNDICATE".
  - **Storefront Intelligence Disconnect:** `killerloanapps_storefront_signals.csv` contains high-risk developer emails (e.g., `@163.com`, `@gmail.com` developers claiming to be RBI NBFCs) and low review-to-install ratios, but none of these signals are stored in the database.
- **Architectural Remedy:**
  - Add `blacklisted_dlas` table in `data/loanguard.db` populated from `findroid.db` and KillerLoanApps.
  - Update `lenderVerificationEngine.js` to execute `SELECT * FROM blacklisted_dlas WHERE package_name = ?` before evaluating unknown heuristics.

---

### 2.2 Feature B: APK File Static Security Scanner
- **Current Runtime Flow:**
  - Client uploads `.apk` file to `/api/v1/apk/scan`.
  - Express routes run an APK parser to extract requested Android permissions.
  - Constructs a 26-element binary array matching `feature_schema.json`.
  - Passes array to `ml_engine/inference.py` which runs V1 Random Forest.
- **Integration Gap:**
  - **Blind to Non-Permission Attack Vectors:** Modern predatory loan apps evade permission-only classifiers by requesting innocuous permissions during install and dynamically requesting `SYSTEM_ALERT_WINDOW` or abusing `BIND_ACCESSIBILITY_SERVICE` to scrape WhatsApp messages and contacts.
  - **No Pre-Computed Hash Lookup:** 100,000 malware signatures in `mh_100k_labels.csv` are completely ignored. If an identical known malicious APK hash is scanned, the server burns compute running inference rather than returning an instant O(1) hash match.
- **Architectural Remedy:**
  - Create a SQLite index `known_malware_hashes` from MH-100K and Findroid.
  - Expand the APK feature extractor to parse exported components, debuggable flags, and accessibility service declarations.

---

### 2.3 Feature C: SMS & WhatsApp Smishing Scanner
- **Current Runtime Flow:**
  - Text is sent to `/api/v1/scans/message`.
  - `modelInferenceService.js` spawns `python ml_engine/inference.py sms_scam`.
  - Model computes TF-IDF over n-grams and predicts spam probability using V1 Ridge/MultinomialNB model trained on UCI SMS Spam corpus.
- **Integration Gap:**
  - **Indian Context Blindness:** The model was trained on 2012 UK text messages (`£1000 cash`, `ring 0800`). It has zero training representations for Hindi/Hinglish phrasing (`"Aapka loan pass ho gaya"`, `"Bijli bill nahi bhara to connection cut"`), UPI handle abuse (`@okicici`, `@paytm`), or PAN/Aadhaar card update panics.
  - **Available But Unused Asset:** `datasets/sms_spam/scam_hum_india.csv` (2,272 authentic Indian SMS messages) exists on disk with 53.6% ham and 46.4% scam balance, perfectly capturing modern Indian smishing attacks, but has never been ingested into model training.
- **Architectural Remedy:**
  - Train V2 SMS model using a joint corpus combining UCI SMS (for generic spam resilience) and masked Indian SMS telemetry (`scam_hum_india.csv`).

---

### 2.4 Feature D: Predatory Recovery Call & Harassment Threat Scanner
- **Current Runtime Flow:**
  - Call audio transcript or agent dialogue sent to `/api/v1/scans/call`.
  - `modelInferenceService.js` calls `harassment_threat` model.
  - Model predicts threat score (0 to 100).
- **Integration Gap:**
  - **Synthetic Template Memorization:** The V1 model was trained on `knowledge_base/cybercrime/indian_cyber_scam.csv`, which consists of 743 synthetic sentences replicated to 10,000 rows.
  - As discovered in Phase 3 audit, the model flags ordinary customer support phrases ("Amazon delivery package", "Airtel connection update") as extreme extortion (scores 90–95/100) because these brand names occurred in synthetic courier scam scripts.
- **Architectural Remedy:**
  - Re-engineer the harassment detection engine into a two-stage hybrid:
    1. Rule-based legal violation matcher (checking RBI Recovery Hours 8 AM–7 PM, abusive profanity regex, unauthorized contact intimidation).
    2. V2 NLP Classifier trained on real consumer grievance narratives rather than repetitive synthetic dialogue templates.

---

### 2.5 Feature E: AI Assistant & Grounded RAG Chat
- **Current Runtime Flow:**
  - User messages `/api/v1/chat/message`.
  - `backend/routes/chatRoutes.js` passes message to Groq Cloud (`llama-3.3-70b-versatile`) or Google Gemini (`gemini-3.8-flash`) with a static prompt instruction.
  - If API keys fail, returns hardcoded keyword matching responses.
- **Integration Gap:**
  - **No Retrieval-Augmented Generation (RAG):** The repository contains 15 curated markdown files in `knowledge_base/` detailing RBI Digital Lending Directions, Sachet Portal filing steps, CIBIL grievance dispute procedures, and consumer protection laws. **None of these documents are indexed in any vector or text search engine.**
  - The AI assistant cannot cite specific clauses of the RBI Digital Lending circular (e.g., Clause 4.2 on Key Fact Statements) because it has no retrieval mechanism to pull relevant text chunks into the prompt context.
- **Architectural Remedy:**
  - Implement SQLite FTS5 (Full-Text Search) over all 15 `knowledge_base/` markdown files inside `data/loanguard.db`.
  - Add query-time BM25 document chunk retrieval in `chatRoutes.js` before invoking LLM APIs, providing zero-dependency, local, grounded legal citations.

---

## 3. Engineering Implementation Priority

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   STEP-BY-STEP REMEDIATION TIMELINE                                    │
├──────┬───────────────────────────────────────────┬─────────────────────────────┬───────────────────────┤
│ Step │ Technical Action                          │ Source Files Touched        │ Expected Impact       │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ 1    │ Populate `blacklisted_dlas` table in DB   │ `datasets/findroid.db`      │ Eliminates false-safe │
│      │ from 311 Findroid predatory applications  │ `data/loanguard.db`         │ on 311 known scam apps│
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ 2    │ Integrate masked `scam_hum_india.csv`     │ `datasets/sms_spam/`        │ Fixes UPI/Hinglish    │
│      │ into candidate V2 SMS model               │ `ml_engine/candidate/`      │ detection blindspot   │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ 3    │ Build SQLite FTS5 index of 15 markdown    │ `knowledge_base/*.md`       │ Transforms prompt-only│
│      │ knowledge base files for grounded RAG     │ `backend/routes/chatRoutes` │ chat to verified RAG  │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ 4    │ Replace synthetic URL training set with   │ Tranco Top 100K + PhishTank │ Eliminates 85.7% False│
│      │ domain-grouped benign Tranco sample       │ `ml_engine/candidate/`      │ Positive URL rate     │
└──────┴───────────────────────────────┴───────────────────────────────────────────┴───────────────────────┘
```

# VERTEX — Unused Dataset & Threat Intelligence Inactivity Report

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX System Architecture & Machine Learning Data Engineering Team  
**Scope:** Comprehensive catalog of high-value datasets present in the repository but unmounted or unqueried by the active application runtime  
**Reference Document:** [reports/unused_dataset_report.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/unused_dataset_report.md)  

---

## 1. Executive Summary

While the VERTEX live application relies primarily on `data/loanguard.db` (3,449 rows), `rbi_known_dlas.json` (14 seed apps), and the 4 serialized scikit-learn models (`inference.py`), the repository houses **over 65 Megabytes of world-class, peer-reviewed mobile security and predatory loan threat intelligence** that remains completely idle at runtime:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   INACTIVE HIGH-VALUE THREAT INTEL ASSETS                              │
├──────────────────────────┬──────────────┬──────────────┬──────────────────┬────────────────────────────┤
│ Dataset / Resource Name  │ Format       │ Size         │ Records / Entities│ Untapped Security Value   │
├──────────────────────────┼──────────────┼──────────────┼──────────────────┼────────────────────────────┤
│ Findroid Database (BD-400│ SQLite 3     │ 5.84 MB      │ 311 APKs, 11,531f│ Direct predatory DLA IOCs  │
│ KillerLoanApps Corpus    │ JSON / CSV   │ 4.25 MB      │ 1,000+ app scans │ Real-world Google Play DLA │
│ Malware-Hunter MH-100K   │ CSV / GZ     │ 39.30 MB     │ 100,000 samples  │ Massive Android malware VT │
│ Drebin-215 Benchmark     │ CSV          │ 6.36 MB      │ 15,036 APK rows  │ 215 static manifest rules  │
│ TUANDROMD Feature Set    │ CSV          │ 2.15 MB      │ 4,465 apps (241f)│ Android manifest vectors   │
│ NaticusDroid Matrix      │ CSV          │ 5.01 MB      │ 29,333 apps (86f)│ Broad permission baseline  │
│ Authentic Indian SMS     │ CSV          │ 1.31 MB      │ 2,272 SMS msgs   │ Real UPI & predatory smish │
│ Knowledge Base MD Corpus │ Markdown     │ 150 KB       │ 15 policy guides │ Regulatory & legal basis   │
└──────────────────────────┴──────────────┴──────────────┴──────────────────┴────────────────────────────┘
```

---

## 2. In-Depth Catalog of Inactive Datasets

### 2.1 Findroid Database (`findroid.db`)
- **File Location:** [datasets/android_malware/findroid/findroid.db](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/android_malware/findroid/findroid.db)
- **File Size:** 5,836 KB (5.84 MB) | **Format:** Relational SQLite 3
- **Schema & Contents:** 14 relational tables (`candidates`, `features`, `apk_metadata`, `permissions_extracted`, `network_endpoints`, `dynamic_behaviors`).
- **Data Entities:** 311 scrutinized predatory loan applications specifically targeting developing markets (India, Indonesia, Kenya, Philippines). Contains 11,531 extracted static and dynamic features.
- **Why It Is Inactive at Runtime:**
  - `backend/services/lenderVerificationEngine.js` only establishes a database connection to `data/loanguard.db`. It does not attach or query `findroid.db`.
  - The APK scanner (`backend/routes/apkRoutes.js`) extracts permissions from uploaded APKs and passes a 26-element vector to `inference.py`, rather than checking whether the package hash or certificate matches known Findroid indicators of compromise (IOCs).
- **Security Potential:** Mounting `findroid.db` into `lenderVerificationEngine.js` would immediately give VERTEX instant blacklisting capability against 311 verified predatory loan syndicates.

---

### 2.2 KillerLoanApps Intelligence Corpus
- **File Location:** [ml_engine/data/raw/third_party/killerloanapps/](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/third_party/killerloanapps/) & [ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv)
- **File Size:** 4.25 MB | **Format:** JSON (`apps.json`, `scores.json`) and CSV
- **Contents:** Scraped Google Play Store metadata for over 1,000 predatory loan applications: developer email domains (frequently disposable `@gmail.com` or `@163.com`), developer physical addresses, privacy policy URLs, and permission demands disclosed on the store.
- **Why It Is Inactive at Runtime:**
  - The live frontend and backend use hardcoded heuristics (`scoreStorefrontRisk()`) in JavaScript rather than querying the structured KillerLoanApps database.
- **Security Potential:** Enables store-level threat intelligence: flagging unknown apps that share developer addresses, privacy policy hosting domains, or contact emails with known predatory syndicates.

---

### 2.3 Malware-Hunter MH-100K Dataset
- **File Location:** [ml_engine/data/processed/android_security/mh_100k_labels.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/processed/android_security/mh_100k_labels.csv) & [ml_engine/data/raw/third_party/mh_100k/](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/third_party/mh_100k/)
- **File Size:** 39.30 MB | **Format:** CSV / GZ
- **Contents:** 100,000 Android application records with VirusTotal detection ratios, family classifications (Trojan, Adware, Spyware, Ransomware), and multi-engine consensus labels.
- **Why It Is Inactive at Runtime:**
  - Designed as an offline benchmark dataset; too large for in-memory JavaScript loading without database indexing.
- **Security Potential:** Provides pre-computed hash lookup for SHA-256 APK signatures. If a user uploads an APK matching an MH-100K malicious hash, VERTEX can return a confirmed threat verdict with zero ML latency.

---

### 2.4 Drebin-215, TUANDROMD & NaticusDroid Academic Corpora
- **File Locations:**
  - [datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv) (6.36 MB, 15,036 rows)
  - [ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv) (2.15 MB, 4,465 rows)
  - [ml_engine/data/raw/naticusdroid_genuine_android_permissions.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/naticusdroid_genuine_android_permissions.csv) (5.01 MB, 29,333 rows)
- **Contents:** Canonical academic benchmarks containing broad feature spaces (215 to 241 manifest features including intent filters, hardware features, broadcast receivers, and API calls).
- **Why They Are Inactive at Runtime:**
  - The current V1 Android model (`ml_engine/models/production/android_malware/`) was constrained to a 26-permission feature schema (`feature_schema.json`), ignoring the remaining 189+ features in these datasets.
- **Security Potential:** Essential training data for training the V2 Android Malware model to detect advanced obfuscation and evasive malicious components.

---

### 2.5 Authentic Indian SMS Telemetry (`scam_hum_india.csv`)
- **File Location:** [datasets/sms_spam/scam_hum_india.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/sms_spam/scam_hum_india.csv)
- **File Size:** 1.31 MB | **Format:** CSV (2,272 rows)
- **Contents:** Real Indian SMS messages covering UPI fraud, electricity bill disconnection threats, KYC expiry panics, and instant loan approvals.
- **Why It Is Inactive at Runtime:**
  - The V1 SMS model was trained exclusively on the 2012 UK/Singapore UCI SMS Spam Collection.
- **Security Potential:** Primary training candidate for the V2 Indian SMS & Smishing Model.

---

### 2.6 Regulatory & Grievance Knowledge Base (Unindexed Markdown)
- **File Location:** [knowledge_base/](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/knowledge_base/) (15 Markdown files)
- **Contents:** RBI Digital Lending Directions (2022), Recovery Harassment Guidelines, National Cybercrime Reporting Portal procedures, legal notice templates, and DLA disclosure requirements.
- **Why It Is Inactive at Runtime:**
  - No vector database (Chroma, Pinecone, FAISS) or embeddings exist in the repository.
  - The AI Chatbot (`backend/routes/chatRoutes.js`) calls external LLMs with system prompts without dynamic document retrieval.
- **Security Potential:** High-fidelity source documents for a local SQLite FTS5 or vector-based Retrieval-Augmented Generation (RAG) system.

---

## 3. Operationalization Roadmap & Integration Priority

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                 OPERATIONALIZATION ROADMAP BY PRIORITY                                 │
├──────┬───────────────────────────────┬───────────────────────────────────┬─────────────────────────────┤
│ Tier │ Target Dataset                │ Proposed Integration Mechanism    │ Target Subsystem            │
├──────┼───────────────────────────────┼───────────────────────────────────┼─────────────────────────────┤
│ P0   │ `findroid.db` (311 APK IOCs)  │ Ingest package names & SHA256     │ `lenderVerificationEngine.js│
│      │                               │ into `data/loanguard.db` table    │ (Tier 1 Blacklist Check)    │
│ P0   │ `scam_hum_india.csv` (2,272)  │ Mask PII and fine-tune V2 SMS     │ `ml_engine/candidate/`      │
│      │                               │ classification pipeline           │ (V2 SMS Scam Model)         │
│ P1   │ `killerloanapps_storefront`   │ Store developer emails & privacy  │ `appIdentityMatcher.js`     │
│      │                               │ domains in SQLite table           │ (Developer Threat Scoring)  │
│ P1   │ `knowledge_base/*.md` (15 doc)│ Ingest into SQLite FTS5 table for │ `backend/routes/chatRoutes` │
│      │                               │ zero-dependency hybrid RAG        │ (Grounded Legal Answers)    │
│ P2   │ `drebin_215` & `TUANDROMD`    │ Expand manifest feature extractor │ `ml_engine/candidate/`      │
│      │                               │ from 26 permissions to 64 features│ (V2 Android APK Model)      │
│ P2   │ `mh_100k_labels.csv` (100K)   │ Export SHA-256 hash bloom filter  │ APK Signature Verifier      │
└──────┴───────────────────────────────┴───────────────────────────────────┴─────────────────────────────┘
```

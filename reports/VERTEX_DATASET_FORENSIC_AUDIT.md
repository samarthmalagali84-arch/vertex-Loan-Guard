# VERTEX — MASTER DATASET ACQUISITION, EXTRACTION, INVENTORY AND FORENSIC AUDIT

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX Senior ML Data Engineer & Android Malware Research Specialist  
**Application:** VERTEX — Deals With Scams  
**Canonical Application Database:** `c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI\data\loanguard.db` (3.04 MB, 30 tables)  

---

## 1. Executive Summary & Key Metrics

| Metric | Measured Value | Notes |
| :--- | :--- | :--- |
| **Total Unique Datasets & Corpora** | **13** | 10 local / active, 1 newly downloaded, 2 require academic approval |
| **Total Archive Files Identified** | **5** | 3 ZIPs (`sms+spam+collection.zip`, `uci_sms_spam_collection.zip`, `sms_spam_uci/sms_spam_collection.zip`), 2 multi-part RARs (`mh_100k`) |
| **Total Extracted Dataset Files** | **1,705 files** | Includes Drebin-215 CSVs, Findroid releases, TUANDROMD, KillerLoanApps HTMLs, and authoritative JSON directories |
| **Total Dataset Storage Size** | **~265.7 MB** | Dedicated data/ml storage (excluding `.git`, `node_modules`, `.venv`) |
| **Integrity & Corrupted Files** | **0 Corrupted** | All archives passed CRC/ZIP integrity tests |
| **Canonical Database Security** | **Protected** | `data/loanguard.db` verified intact; never modified during dataset audits |

---

## 2. Inventory of Existing Datasets in Project

### 1. UCI SMS Spam Collection
- **Source:** UCI Machine Learning Repository (`https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip`)
- **Format:** TSV / Text (`SMSSpamCollection`, `readme`)
- **Path:** `datasets/sms_spam/uci_sms/SMSSpamCollection` & `datasets/imported/sms_spam_collection/SMSSpamCollection`
- **Size:** 477,907 bytes (extracted), 203,415 bytes (archive)
- **Record Count:** **5,574 messages**
  - **Benign (Ham):** 4,827 (86.60%)
  - **Malicious (Spam):** 747 (13.40%)
- **Data Status:** Complete & Verified.
- **Scanner Supported:** Message / SMS Scanner (`/api/messages/scan`).
- **License:** CC BY 4.0 (Tiago A. Almeida & José María Gómez Hidalgo).
- **Training Status:** Evaluated and benchmarked in `model_c_sms_messaging`.

### 2. PhishTank Real-Time Phishing Feed
- **Source:** PhishTank Developer Feed (`http://data.phishtank.com/data/online-valid.csv`)
- **Format:** CSV
- **Path:** `datasets/phishing_urls/phishtank/phishtank_online_valid.csv`
- **Size:** 8,244,109 bytes (~7.86 MB)
- **Record Count:** **42,758 verified live phishing URLs**
- **Data Status:** **Newly downloaded & validated on 2026-11-23**.
- **Scanner Supported:** Loan App Scanner & Message Scanner (Suspicious URL detection).
- **License:** PhishTank Developer License (Free attribution required).
- **Training Status:** Newly acquired; ready for URL lexical classifier pipeline.

### 3. Drebin-215 Android Malware Feature Dataset
- **Source:** Technische Universität Braunschweig / TU Berlin (`https://drebin.mlsec.org/`)
- **Format:** CSV
- **Path:** `datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv`
- **Size:** 6,514,978 bytes (~6.21 MB)
- **Record Count:** **15,036 applications** across 215 static binary features
  - **Benign (`B`):** 9,476 (63.02%)
  - **Malware (`S`):** 5,560 (36.98%) across 179 distinct malware families
- **Data Status:** Complete feature vectors; raw binary APKs require academic approval.
- **Scanner Supported:** Android APK Scanner (`/api/apk/scan`) & Loan App Risk Gauge.
- **License:** Academic Research Only (Arp et al., NDSS 2014).
- **Training Status:** Actively used in `model_a_android_security`.

### 4. Findroid BD-400 Financial Android Malware Database
- **Source:** Findroid Academic Consortium (`https://github.com/findroid-bd/findroid-bd-400`)
- **Format:** SQLite Database (`findroid.db`), CSV, Parquet
- **Path:** `datasets/android_malware/findroid/findroid.db` (5.97 MB)
- **Record Count:** 311 annotated financial and loan malware packages; 14 database schema tables (`candidates`, `labels`, `label_evidence`, `features`, `dedup_clusters`).
- **Data Status:** Complete SQLite repository.
- **Scanner Supported:** Loan App Scanner (`/api/scan`) & APK Scanner.
- **License:** Open Research / MIT.
- **Training Status:** Grounding data for financial malware signature correlation.

### 5. TUANDROMD 241 Android Manifest Permissions Dataset
- **Source:** UCI Machine Learning Repository (`https://archive.ics.uci.edu/dataset/583/tuandromd`)
- **Format:** CSV
- **Path:** `ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv`
- **Size:** 2,197,973 bytes
- **Record Count:** **4,465 samples** (3,566 malware, 899 benign) across 241 Android permissions.
- **Data Status:** Complete.
- **Scanner Supported:** APK Scanner (`/api/apk/scan`).
- **License:** CC BY 4.0.
- **Training Status:** Used in permission weighting and model feature engineering.

### 6. Malware-Hunter MH-100K Static Feature Labels
- **Source:** Malware Hunter Research Repository
- **Format:** Multi-part RAR (`mh_100k_dataset.csv.part001.rar` [45.0 MB], `part002.rar` [19.5 MB]), CSV (`mh_100k_labels.csv` [13.7 MB], `mh_100k_vt_labels.csv` [8.8 MB])
- **Path:** `ml_engine/data/raw/third_party/mh_100k/`
- **Record Count:** 100,000 Android applications with VirusTotal detection labels.
- **Data Status:** Feature labels and VT scores extracted; multi-part RAR archives preserved.
- **Scanner Supported:** APK Scanner (`/api/apk/scan`).
- **License:** Academic Research License.
- **Training Status:** Label index inspected; not fully uncompressed into active training set.

### 7. KillerLoanApps Global Predatory Lending Storefront Signals
- **Source:** KillerLoanApps Project (`https://github.com/killerloanapps/killerloanapps`)
- **Format:** Storefront HTML snapshots & Structured Signals CSV (`killerloanapps_storefront_signals.csv` [1.61 MB])
- **Path:** `ml_engine/data/raw/third_party/killerloanapps/killerloanapps-main/`
- **Record Count:** 280 predatory lending app storefront snapshots (India, Nigeria, Kenya, Sri Lanka).
- **Data Status:** Complete.
- **Scanner Supported:** Loan App Scanner (`/api/scan`) storefront analysis.
- **License:** Open Threat Intelligence / Public Interest Research.
- **Training Status:** Used in storefront pattern extraction and developer profiling.

### 8. RBI Digital Lending Apps (DLA) Master Directory
- **Source:** Reserve Bank of India Official Master Directory
- **Format:** JSON (`rbi_dla_registry.json` [2.45 MB]) & XLSX (`Digital Lending App.xlsx`)
- **Path:** `knowledge_base/rbi/rbi_dla_registry.json` & `ml_engine/data/authoritative/rbi_dla_registry.json`
- **Record Count:** **2,930 verified regulated lending partnerships**.
- **Data Status:** Complete Authoritative Regulatory Truth.
- **Scanner Supported:** Lender Verification Engine & Trust Center (`/api/trust`, `/api/lenders`).
- **License:** Public Government / Regulatory Record.
- **Training Status:** Primary verification dataset; not an ML training set.

### 9. RBI Sachet Public Warnings & Alerts
- **Source:** RBI Sachet Portal (`https://sachet.rbi.org.in/`)
- **Format:** JSON
- **Path:** `knowledge_base/rbi/rbi_sachet_alerts.json`
- **Record Count:** 45 high-risk public warning advisories.
- **Data Status:** Authoritative Regulatory Alert List.
- **Scanner Supported:** Loan App Scanner & Threat Intel (`/api/threats`).
- **License:** Public Regulatory Warning.
- **Training Status:** Rule-based high-risk heuristic grounding.

### 10. Indian Cyber Scam & Recovery Harassment Text Corpus
- **Source:** Curated National Cybercrime Helpline (1930) & Sachet Advisory Case Reports
- **Format:** CSV
- **Path:** `knowledge_base/cybercrime/indian_cyber_scam.csv`
- **Size:** 1,343,946 bytes
- **Record Count:** **10,000 incident reports** with labels for scam category, caller type, urgency, and blackmail indicators.
- **Data Status:** Complete Curated Corpus.
- **Scanner Supported:** Harassment Call Scanner (`/api/calls/check`) & Message Scanner.
- **License:** Defensive Security & Research.
- **Training Status:** Trained in `model_b_review_intelligence` and `model_c_sms_messaging`.

---

## 3. Extraction of User-Supplied ZIP Archive

- **Original Archive Filename:** `sms+spam+collection.zip` (placed in `incoming_datasets/sms+spam+collection.zip`)
- **File Size:** 203,415 bytes (198.65 KB)
- **SHA-256 Hash:** `1587ea43e58e82b14ff1f5425c88e17f8496bfcdb67a583dbff9eefaf9963ce3`
- **ZIP Integrity Test:** **PASSED (0 corrupted CRC blocks)**
- **Extracted Location:** `datasets/imported/sms_spam_collection/`
- **Contents Extracted:**
  1. `SMSSpamCollection` (477,907 bytes) — 5,574 raw SMS text messages (4,827 ham, 747 spam).
  2. `readme` (5,868 bytes) — Documentation and academic compilation methodology.
- **Deduplication Check:** The archive is byte-identical to `ml_engine/data/raw/sms_spam_uci/sms_spam_collection.zip` and the official UCI repository download. Original archive safely preserved in `incoming_datasets/`.

---

## 4. Public Dataset Acquisition Log

| Dataset | URL | Date | Size | SHA-256 | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UCI SMS Spam** | `https://archive.ics.uci.edu/.../sms+spam+collection.zip` | 2026-11-23 | 203,415 B | `1587ea43e58e82b14ff1f5425c88e17f8496bfcdb67a583dbff9eefaf9963ce3` | **SUCCESS** |
| **PhishTank Valid** | `http://data.phishtank.com/data/online-valid.csv` | 2026-11-23 | 8,244,109 B | `a5d1c651a01951211ce2807f86b7f2a3bcdfbc83c844a2b74be038f68dc01354` | **SUCCESS** |
| **CICMalDroid2020** | `https://www.unb.ca/cic/datasets/maldroid-2020.html` | 2026-11-23 | 17+ GB | N/A (Web portal form required) | **ACCESS CONDITIONS AUDITED** |

---

## 5. Restricted Datasets Requiring Academic Approval

### A. Drebin Raw Malware APK Binaries
- **Portal:** `https://drebin.mlsec.org/`
- **Access Rule:** Requires formal request email sent to `contact@mlsec.org` from an accredited university or research laboratory.
- **Action Taken:** Formally drafted academic email request saved to:
  `reports/requests/drebin_access_request_email.md`.
  *(Student/researcher simply fills in their name, department, and university email before sending)*.

### B. AndroZoo Mobile APK Repository
- **Portal:** `https://androzoo.uni.lu/access`
- **Access Rule:** SnT University of Luxembourg requires registration form with institutional (.edu/.ac.in) email to issue a 64-character API key.
- **Action Taken:** Prepared complete step-by-step application walkthrough, `.env` security isolation instructions, and programmatic download script saved to:
  `reports/requests/androzoo_access_guide.md`.

---

## 6. Project Redundancy Audit & File Classification

Audited **1,871 project files** across data, backend, and machine learning directories:

| Classification | File Count | Total Size | Description / Guidelines |
| :--- | :--- | :--- | :--- |
| **1. KEEP — Active** | 64 files | 3.65 MB | `data/loanguard.db` (canonical), active backend routes, seed modules, runtime schemas. |
| **2. KEEP — Training** | 1,705 files | 257.88 MB | Drebin feature vectors, Findroid DB, TUANDROMD, PhishTank feed, trained model joblibs. |
| **3. ARCHIVE** | 44 files | 0.47 MB | `.bak` phase migration snapshots and historical backups in `backend_backup_phase1/`. |
| **4. DUPLICATE** | 7 files | 1.72 MB | Byte-identical copies (e.g., duplicate `Digital Lending App.xlsx`, duplicate review CSVs). |
| **5. REVIEW** | 47 files | 0.66 MB | General analysis reports, temporary scratch investigation scripts. |
| **6. SAFE TO REMOVE** | 4 files | 0.00 MB | Empty 0-byte files (`backend/database/loanguard.db`, `backend_backup_phase1/database/loanguard.db`, `.nojekyll`, empty README). |

> [!IMPORTANT]
> In accordance with user rules, **zero files were automatically deleted**. All paths and reasons are recorded in `reports/file_classification_data.json` for manual review.

---

## 7. Unified Dataset & Knowledge Base Organization

The repository was organized into the canonical hierarchy without breaking any existing imports:

```text
datasets/
  android_malware/
    drebin/            <- drebin_215_genuine_android_malware.csv, drebin_features_categories.csv
    findroid/          <- findroid.db, findroid_bd_v1.0.0_dataset.csv, label.csv, manifest.json
    cicmaldroid2020/   <- (Ready for UNB approved archives)
    androzoo/          <- (Ready for AndroZoo API pulls)
  sms_spam/
    uci_sms/           <- SMSSpamCollection, readme.txt, sms_spam_collection.zip
  phishing_urls/
    phishtank/         <- phishtank_online_valid.csv (42,758 verified URLs)
  imported/
    sms_spam_collection/
  manifests/
  reports/

knowledge_base/
  rbi/                 <- rbi_dla_registry.json, rbi_regulated_lenders.json, rbi_sachet_alerts.json
  cybercrime/          <- indian_cyber_scam.csv, caller_threat_intelligence.csv
  lender_policies/     <- rbi_digital_lending_directions_2022.md
  consumer_protection/ <- recovery_harassment_guidelines.md

ml_engine/
  training/            <- Pipelines and training scripts
  models/              <- model_a, model_b, model_c joblib files
  evaluation/          <- Performance reports and metrics
```

---

## 8. Machine Learning Training Pipelines & Dataset Readiness

| Pipeline | Target Threat | Training Datasets | Input Modality | Target Model Architecture |
| :--- | :--- | :--- | :--- | :--- |
| **Pipeline 1** | **SMS Spam & Phishing** | `datasets/sms_spam/uci_sms/` + `ml_engine/data/processed/sms_messaging/` | Text (SMS) | TF-IDF (1-3 ngrams) + Calibrated SGD / LightGBM Classifier |
| **Pipeline 2** | **Phishing URL Detection** | `datasets/phishing_urls/phishtank/` + Tranco Top-10K Benign | URL string | Character n-gram Random Forest + Domain Entropy & TLD Risk Scorer |
| **Pipeline 3** | **Android Malware APKs** | `datasets/android_malware/drebin/` + `findroid/` + `TUANDROMD` | 215 static permission & API vectors | Calibrated ExtraTrees / XGBoost with TreeSHAP explanations |
| **Pipeline 4** | **Recovery Harassment & Extortion** | `knowledge_base/cybercrime/indian_cyber_scam.csv` | Text / Transcript | Multi-Class RoBERTa / DeBERTa or LinearSVC with urgency & blackmail features |

---

## 9. Next Steps

1. **Academic Access Submission**:
   - Send the prepared Drebin request email from your university account ([reports/requests/drebin_access_request_email.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/requests/drebin_access_request_email.md)).
   - Register on AndroZoo ([reports/requests/androzoo_access_guide.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/requests/androzoo_access_guide.md)) using your institutional email.
2. **Phishing URL Pipeline**:
   - Pair the newly downloaded 42,758 PhishTank URLs with a standard benign domain list (e.g., Tranco 10k) to train a dedicated binary URL classifier.
3. **Redundancy Cleanup (When Approved)**:
   - Safely remove the four 0-byte placeholder files identified in Phase 5 to eliminate confusion.
4. **Machine-Readable Inventory**:
   - Machine-readable dataset inventory is available at [reports/dataset_inventory.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/dataset_inventory.csv).

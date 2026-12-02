# VERTEX — DATASET INTEGRITY, SCHEMA VALIDATION & SUITABILITY AUDIT REPORT

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX Senior ML Data Engineer & Security Architect  
**Validation Status:** Complete & Verified on Disk  

---

## 1. Executive Summary

Every dataset in the VERTEX repository was verified on disk. No counts were assumed from prior reports; all schemas, row counts, missing values, duplicate feature vectors, and label distributions were calculated directly using `pandas`, `sqlite3`, and standard cryptographic checksums.

| Dataset Name | File Path | Format | Valid Records | Label Column | Class Distribution | Nulls / Missing | Duplicates | Suitability Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **UCI SMS Spam Collection** | `datasets/sms_spam/uci_sms/SMSSpamCollection` | TSV / Text | 5,572 | `label` | `ham`: 4,825 (86.6%)<br>`spam`: 747 (13.4%) | 0 | 403 (7.23%) | **SUITABLE: TRAINING (SMS Scam Model)** |
| **PhishTank Live Feed** | `datasets/phishing_urls/phishtank/phishtank_online_valid.csv` | CSV | 42,758 | `verified` | `yes`: 42,758 (100.0%) | 0 | 0 (0.0%) | **SUITABLE: TRAINING (Malicious Class)** *(Pair with legitimate URLs)* |
| **Drebin-215 Android Malware** | `datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv` | CSV | 15,036 | `class` | `B` (Benign): 9,476 (63.0%)<br>`S` (Malware): 5,560 (37.0%) | 0 | 7,775 (51.7%)* | **SUITABLE: TRAINING (Static Feature Model)** |
| **TUANDROMD Permissions** | `ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv` | CSV | 4,465 | `Label` | `malware`: 3,565 (79.8%)<br>`goodware`: 899 (20.1%)<br>`NaN`: 1 | 242 | 3,802 (85.1%)* | **SUITABLE: BENCHMARKING (Permission Space)** |
| **Findroid BD-400 Database** | `datasets/android_malware/findroid/findroid.db` | SQLite | 14 tables (11,531 features) | `class_label` | `malicious`: 164<br>`benign`: 147 | 80,547 (sparse) | 0 | **SUITABLE: RAG, REFERENCE LOOKUP, THREAT SIGNATURES** |
| **Android Permissions (26 Feats)** | `ml_engine/data/raw/android_permissions_malware.csv` | CSV | 6,000 | `is_malicious` | `0` (Benign): 3,900 (65.0%)<br>`1` (Malicious): 2,100 (35.0%) | 0 | 2,793 (46.5%)* | **SUITABLE: TRAINING (VERTEX APK Scanner Model)** |
| **Indian Cyber Scam Incidents** | `knowledge_base/cybercrime/indian_cyber_scam.csv` | CSV | 10,000 | `label` | `0`: 5,000 (50.0%)<br>`1`: 5,000 (50.0%) | 0 | 378 (3.78%) | **SUITABLE: TRAINING (Harassment / Extortion NLP)** |
| **RBI DLA Master Registry** | `knowledge_base/rbi/rbi_dla_registry.json` | JSON | 2,930 | N/A | Authoritative Regulated Lenders | 0 | 0 | **SUITABLE: GROUND TRUTH / VERIFICATION ENGINE** |
| **RBI Sachet Public Alerts** | `knowledge_base/rbi/rbi_sachet_alerts.json` | JSON | 5 | N/A | Active Sachet Warnings | 0 | 0 | **SUITABLE: HEURISTIC PENALTY ENGINE** |

*\*Note on duplicate feature vectors in permission datasets:* Multiple distinct Android applications frequently declare the exact same permission combination (e.g. standard flashlight, calculator, or simple games requesting only `INTERNET` and `ACCESS_NETWORK_STATE`). These represent real-world feature collisions in mobile telemetry, not data collection errors.

---

## 2. In-Depth Dataset Verification

### A. UCI SMS Spam Collection
- **Source:** Tiago A. Almeida & José María Gómez Hidalgo, University of Campinas / Optenet.
- **Licence:** CC BY 4.0 (Open for research and commercial use with attribution).
- **Format & Schema:** Tab-separated raw text without headers (`label`, `text`).
- **Validation:** 5,572 valid rows loaded. No missing values detected. 403 text messages appear more than once (e.g. popular spam messages repeatedly broadcast by commercial aggregators).
- **Suitability:** Optimal for training lightweight, low-latency SMS spam & phishing classification models using TF-IDF n-grams.

### B. PhishTank Developer Feed
- **Source:** PhishTank / Cisco OpenDNS.
- **Licence:** Open Developer Feed (Personal, research, and defensive operational security use; attribution required).
- **Format & Schema:** CSV containing 8 columns: `phish_id`, `url`, `phish_detail_url`, `submission_time`, `verified`, `verification_time`, `online`, `target`.
- **Validation:** 42,758 rows confirmed. 100% verified malicious phishing URLs (`verified == 'yes'`).
- **Critical Caveat:** PhishTank is a single-class repository (positive malicious class only). A model trained solely on PhishTank would suffer from extreme label bias. To create a valid binary classifier, legitimate URLs from top authorized domains and benign financial institutions must be paired with it.

### C. Drebin-215 Android Malware Features
- **Source:** Daniel Arp, Michael Spreitzenbarth, Malte Hübner, Hugo Gascon, Konrad Rieck (TU Braunschweig / TU Berlin), NDSS 2014.
- **Licence:** Academic Research Use Only.
- **Format & Schema:** CSV with 216 columns (215 binary static analysis indicators + 1 target column `class`).
- **Features Breakdown:**
  - Standard Android Permissions (e.g., `SEND_SMS`, `READ_PHONE_STATE`, `READ_CONTACTS`).
  - Sensitive API Calls (e.g., `Ljava.lang.Class.getMethods`, `android.os.Binder`).
  - System Intents (e.g., `BOOT_COMPLETED`, `NEW_OUTGOING_CALL`).
- **Validation:** 15,036 samples confirmed on disk. Zero missing values.

### D. TUANDROMD (241 Permissions)
- **Source:** UCI Machine Learning Repository.
- **Licence:** CC BY 4.0.
- **Validation:** 4,465 samples. 241 permission binary columns. 1 row contained a NaN label which is dropped in preprocessing.

### E. Findroid BD-400
- **Source:** Findroid Academic Consortium (Bangladesh & Global FinTech Malware).
- **Licence:** MIT / Open Research.
- **Schema:** 14 relational tables in SQLite. Provides 311 thoroughly investigated predatory loan and finance apps with detailed permission and extraction logs.

### F. Android Permissions Malware (26 Features)
- **Path:** `ml_engine/data/raw/android_permissions_malware.csv`
- **Schema:** Exactly matches VERTEX's 26 critical permission features extracted from Android APK manifests:
  `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `READ_PHONE_STATE`, `READ_CONTACTS`, `WRITE_CONTACTS`, `READ_SMS`, `SEND_SMS`, `RECEIVE_SMS`, `READ_CALL_LOG`, `WRITE_CALL_LOG`, `CALL_PHONE`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `CAMERA`, `RECORD_AUDIO`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`, `RECEIVE_BOOT_COMPLETED`, `REQUEST_INSTALL_PACKAGES`, `WRITE_SETTINGS`, `GET_ACCOUNTS`, `BIND_ACCESSIBILITY_SERVICE`, `WAKE_LOCK`, `VIBRATE`.
- **Target:** `is_malicious` (0 = Benign, 1 = Malicious). 3,900 Benign (65%), 2,100 Malicious (35%). Total: 6,000 samples. Zero missing values.

---

## 3. Related Machine-Readable Reports

1. **Class Distribution Breakdown:** [reports/dataset_class_distribution.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/dataset_class_distribution.csv)
2. **Duplicate & Hash Collision Report:** [reports/dataset_duplicate_report.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/dataset_duplicate_report.csv)
3. **Master Inventory:** [reports/dataset_inventory.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/dataset_inventory.csv)

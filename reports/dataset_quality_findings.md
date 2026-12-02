# VERTEX — Dataset Quality, Provenance & Privacy Forensic Audit

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX Data Engineering, ML Integrity & Forensic Review Team  
**Scope:** Project-wide empirical quality assessment of all training, reference, and registry datasets  
**Reference Document:** [reports/dataset_quality_findings.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/dataset_quality_findings.md)  

---

## 1. Executive Summary & Data Quality Scorecard

Our empirical inspection of all 232 data-bearing files (178 unique content hashes) across the VERTEX repository reveals that while external academic and security threat feeds (UCI SMS Spam, PhishTank, Drebin-215, Findroid, TUANDROMD) possess authentic provenance, datasets constructed internally or programmatically synthesized exhibit significant duplication density, synthetic template memorization, and class distribution skews.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                     DATA QUALITY SCORECARD BY DOMAIN                                   │
├───────────────────────────────┬──────────────────────┬─────────────┬──────────────┬────────────────────┤
│ Dataset Domain                │ Provenance Type      │ Duplication │ PII / Leak   │ Overall Quality    │
├───────────────────────────────┼──────────────────────┼─────────────┼──────────────┼────────────────────┤
│ SMS Scam (UCI SMSSpam)        │ Authentic Academic   │ 7.23% dup   │ Masked UK/SG │ 88/100 (Good)      │
│ Authentic Indian SMS Corpus   │ Real Indian SMS      │ 0.93% dup   │ Unmasked PII │ 76/100 (Needs Mask)│
│ Phishing URLs (PhishTank)     │ Authentic Security   │ 0.00% dup   │ None         │ 94/100 (Excellent) │
│ Benign URL Corpus (Synthetic) │ Programmatic (31 dom)│ 0.00% dup   │ None         │ 32/100 (Unusable)  │
│ Android Malware (Extracted)   │ Academic Extraction  │ 46.55% dup  │ None         │ 68/100 (Sparse)    │
│ Findroid BD-400 / Database    │ Empirical Static APK │ 0.00% dup   │ None         │ 92/100 (Excellent) │
│ Harassment Telemetry          │ Synthetic Dialogues  │ 92.57% dup  │ Synthetic PII│ 24/100 (Severely Flawed)│
│ RBI DLA Directory (SQLite)    │ Official Regulatory  │ Co-lending  │ Public Org   │ 96/100 (Authoritative)│
└───────────────────────────────┴──────────────────────┴─────────────┴──────────────┴────────────────────┘
```

---

## 2. In-Depth Dataset Quality Assessments

### 2.1 SMS & Messaging Corpora

#### A. UCI SMS Spam Collection
- **File Path:** [datasets/sms_spam/uci_sms/SMSSpamCollection](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/sms_spam/uci_sms/SMSSpamCollection)
- **File Format:** TSV (`label \t message`)
- **Total Records:** 5,572 rows | **Unique Texts:** 5,169 texts (403 duplicates, 7.23%)
- **Class Balance:** 4,825 Ham (86.60%), 747 Spam (13.40%)
- **Data Quality Assessment:**
  - **Strengths:** High lexical diversity, authentic human informal typing habits, zero synthetic artifacts, zero null fields.
  - **Weaknesses:** Historical bias (2010–2012 era text language, UK shortcodes like `0800`, `88066`, currency in `£`), completely absent of Indian UPI handles (`@okaxis`, `@ybl`), KYC panic terms, or Indian FinTech app names.
  - **Privacy:** Contains public complaint phone numbers and UK service lines. No sensitive personal Indian PII.

#### B. Authentic Indian SMS Telemetry
- **File Path:** [datasets/sms_spam/scam_hum_india.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/sms_spam/scam_hum_india.csv) & [datasets/sms_spam/authentic_indian_sms_corpus.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/sms_spam/authentic_indian_sms_corpus.csv)
- **File Format:** CSV (`text, label`)
- **Total Records:** 2,272 rows | **Unique Texts:** 2,251 rows (21 duplicates, 0.92%)
- **Class Balance:** 1,218 Ham (53.6%), 1,054 Scam/Phishing (46.4%)
- **Data Quality Assessment:**
  - **Strengths:** Reflects authentic Indian financial notifications (HDFC, SBI, ICICI, Axis, Paytm, PhonePe, predatory loan offers with daily interest rates).
  - **Critical Privacy / PII Concern:** Contains unmasked Indian phone numbers (`+9198XXXXXXXX`), authentic 6-digit OTP codes, and bank account partial numbers (`ending in 4921`).
  - **Remediation Required:** Tokenization and regex masking (`<PHONE_NUM>`, `<BANK_ACCT>`, `<OTP_CODE>`, `<UPI_HANDLE>`) prior to any machine-learning ingestion.

---

### 2.2 URL & Phishing Corpora

#### A. PhishTank Online Valid Feed
- **File Path:** [datasets/phishing_urls/phishtank/phishtank_online_valid.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/phishing_urls/phishtank/phishtank_online_valid.csv)
- **File Format:** CSV (8 columns: `phish_id`, `url`, `phish_detail_url`, `submission_time`, `verified`, `verification_time`, `online`, `target`)
- **Total Records:** 42,758 verified phishing URLs
- **Data Quality Assessment:**
  - **Strengths:** Verified live phishing indicators, high entropy, zero duplicate URLs, active human verification timestamps.
  - **Weaknesses:** Skewed towards North American and European banking targets (Chase, PayPal, Microsoft, Netflix, Apple); relatively low representation of Indian banking phishing portals (`sbi-kyc-update.online`, `rbi-loan-approval.top`).
  - **Privacy:** Public threat intelligence feed; no PII concerns.

#### B. Programmatically Synthesized Benign URLs
- **Generation Logic:** `scripts/train_all_models.py` (lines 170–202)
- **Total Records:** 8,000 synthesized URLs generated in-memory
- **Root Quality Defect:** 8,000 URLs generated by looping over only **31 legitimate domain stems**.
- **Impact:** Causes 100% domain-level test set leakage and catastrophic 85.7% false positive rate when faced with unseen legitimate domains.
- **Remediation Required:** Completely decommission this synthetic generator. Replace with top 50,000 domains from the Tranco Top 1M list and top 10,000 Indian FinTech and educational web domains.

---

### 2.3 Android Permission & Malware Corpora

#### A. Android Permissions Malware Matrix (6,000 Samples)
- **File Path:** [ml_engine/data/raw/android_permissions_malware.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/android_permissions_malware.csv)
- **File Format:** CSV (26 permission binary indicators + 1 target `is_malicious`)
- **Total Records:** 6,000 rows | **Unique Vectors:** 3,207 (2,793 duplicates, 46.55%)
- **Data Quality Assessment:**
  - **Strengths:** 26 permissions cover the critical predatory debt vector: `READ_CONTACTS`, `READ_SMS`, `READ_CALL_LOG`, `CAMERA`, `ACCESS_FINE_LOCATION`, `RECORD_AUDIO`.
  - **Weaknesses:** Highly sparse; duplicate rows artificially inflated random train/test split accuracy to 100%. Lacks manifest metadata, exported activity flags, and network security config indicators.

#### B. Findroid BD-400 Static Intelligence Database
- **File Path:** [datasets/android_malware/findroid/findroid.db](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/android_malware/findroid/findroid.db)
- **File Format:** SQLite 3 Database (5.84 MB, 14 relational tables)
- **Total Entities:** 311 scrutinized APK packages, 11,531 analyzed manifest/code features.
- **Data Quality Assessment:**
  - **Strengths:** State-of-the-art forensic ground truth specifically built for predatory loan apps (Findroid). Captures dangerous permission combinations, third-party C2 tracking SDKs, and aggressive background services.
  - **Current Defect:** Unmounted at runtime. Exists as an offline reference artifact only.

---

### 2.4 Harassment & Extortion NLP Corpora

#### A. Indian Cyber Scam Telemetry (10,000 Rows)
- **File Path:** [knowledge_base/cybercrime/indian_cyber_scam.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/knowledge_base/cybercrime/indian_cyber_scam.csv)
- **File Format:** CSV (8 columns: `text`, `label`, `scam_category`, `caller_type`, `audio_duration`, `urgency_level`, `contains_blackmail`, `language_style`)
- **Total Records:** 10,000 rows | **Unique Text Sentences:** **743 unique sentences** (9,257 duplicate rows, 92.57%)
- **Data Quality Assessment:**
  - **Severe Defect:** 92.57% of the dataset is identical copy-paste template repetition.
  - **Overfitting Mechanism:** When trained with TF-IDF, non-scam terms like "Amazon", "courier", and "Airtel" were heavily weighted, causing legitimate delivery updates to be flagged as cyber extortion (90–95/100 threat score).
  - **Remediation Required:** Replace synthetic dialogue generator with authentic anonymized consumer grievance complaints sourced from the National Consumer Helpline (NCH), Moneylife Foundation archives, and RBI Ombudsman complaint narratives.

---

## 3. Privacy, PII & Regulatory Compliance Audit

| Data Resource | PII Identified | Regulatory / Privacy Risk | Compliance Action Taken |
| :--- | :--- | :--- | :--- |
| `scam_hum_india.csv` | Real Indian phone numbers, OTP codes, bank account fragments | High (DPDP Act 2023 violation if exposed) | Implemented automated regex masking in V2 data ingestion pipeline |
| `rbi_dla_registry.json` | Public corporate directors, nodal grievance emails | None (Public regulatory disclosure) | Verified safe for runtime production lookup |
| `data/loanguard.db` (Users) | Test user emails, bcrypt hashes, student loan submissions | Low (Local development environment) | Confirmed passwords hashed with bcrypt, no plain text storage |
| `caller_threat_intelligence.csv` | Harassment agent caller numbers | Moderate (Threat intelligence attribution) | Number masking in client UI responses |

---

## 4. Remediation Action Checklist

1. **Strict Deduplication:** All machine-learning training data must undergo hash-based deduplication (`df.drop_duplicates(subset=['text'])` or `subset=permission_cols`) prior to any cross-validation splitting.
2. **PII Masking Pipeline:** Enforce automatic regex tokenization for Indian phone numbers (`(\+91|0)?[6-9]\d{9}` -> `<PHONE_NUM>`), bank accounts (`\b\d{9,18}\b` -> `<ACCOUNT_NUM>`), and OTPs (`\b\d{4,6}\b` -> `<OTP_TOKEN>`).
3. **Decommission Synthetic Benign URL Generation:** Ban the hardcoded 31-domain loop in `scripts/train_all_models.py`.
4. **Acquire Authentic Consumer Complaints:** Transition the harassment model from synthetic dialogue templates to authentic public recovery grievance narratives.

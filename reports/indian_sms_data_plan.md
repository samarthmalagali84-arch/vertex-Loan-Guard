# VERTEX — Indian SMS & Mobile Threat Dataset Acquisition & Annotation Plan

**Plan Version:** 2.0.0  
**Target Subsystem:** SMS & Messaging Threat Intelligence Engine (Model A Candidate V2)  
**Author:** VERTEX NLP & Cyber Fraud Research Group  
**Reference Document:** [reports/indian_sms_data_plan.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/indian_sms_data_plan.md)  

---

## 1. Problem Statement & Motivation

The Phase 3 Independent ML Audit demonstrated that the V1 SMS Scam Model (`ml_engine/models/production/sms_scam/`), while achieving 0.94 F1 on historical UK/Singapore datasets (UCI SMS Spam Collection), possesses a critical geographical and temporal blind spot:
1. **Zero Exposure to Indian Payment Rails:** The UCI corpus contains no instances of UPI handles (`@okaxis`, `@ybl`), IFSC codes, or mobile wallet recharge fraud.
2. **Lacks Hinglish / Romanized Hindi Patterns:** Common Indian fraud hooks (`"Aapka loan pass ho gaya"`, `"Bijli connection kaat diya jayega"`, `"Turant sampark karein"`) are treated as out-of-vocabulary random tokens.
3. **Outdated Regulatory Framework:** Historical spam was largely marketing-focused (ringtone downloads, sweepstakes); modern Indian mobile threats center on predatory loan entrapment, digital arrest extortion, and KYC phishing.

---

## 2. Indian Threat Taxonomy & Ingestion Schema

To train the V2 candidate model, we define a 6-category threat taxonomy reflecting active scam patterns reported to the National Cybercrime Reporting Portal (NCRP) and CERT-In:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   INDIAN SMS SCAM TAXONOMY & CORPUS QUOTAS                             │
├──────────────────────────┬─────────────────────────────────────────────────────────┬───────────────────┤
│ Threat Category          │ Real-World Behavioral Indicators                        │ Target Sample Size│
├──────────────────────────┼─────────────────────────────────────────────────────────┼───────────────────┤
│ 1. Predatory Loan Smish  │ No CIBIL check, 5-minute disbursement, daily interest,  │ 1,500 samples     │
│                          │ links to untrusted `.apk` or bit.ly shorteners          │                   │
├──────────────────────────┼─────────────────────────────────────────────────────────┼───────────────────┤
│ 2. KYC / Account Freeze  │ "Account blocked in 24 hrs", PAN/Aadhaar update link,   │ 1,200 samples     │
│                          │ impersonating SBI, HDFC, ICICI, PNB, or RBI             │                   │
├──────────────────────────┼─────────────────────────────────────────────────────────┼───────────────────┤
│ 3. Utility Disconnection │ Electricity / gas disconnection threats at 9:30 PM,     │ 1,000 samples     │
│                          │ spoofed state electricity board (BESCOM, MSEDCL, UPPCL) │                   │
├──────────────────────────┼─────────────────────────────────────────────────────────┼───────────────────┤
│ 4. UPI Collect / Cashback│ Scratch card rewards, UPI collect request disguised as  │ 1,000 samples     │
│                          │ incoming credit, "Enter PIN to receive money"           │                   │
├──────────────────────────┼─────────────────────────────────────────────────────────┼───────────────────┤
│ 5. Fake Job / Telegram   │ YouTube video like/rating tasks, Rs 3,000-5,000 daily,  │ 800 samples       │
│                          │ redirect to Telegram handling channels                  │                   │
├──────────────────────────┼─────────────────────────────────────────────────────────┼───────────────────┤
│ 6. Legitimate Ham (India)│ Real bank OTPs, delivery updates (Amazon, Flipkart),    │ 5,500 samples     │
│                          │ telecom alerts (Jio, Airtel), Gov CoWIN/DigiLocker      │                   │
└──────────────────────────┴─────────────────────────────────────────────────────────┴───────────────────┘
```

---

## 3. Data Schema & Annotation Specification

Each record in the V2 candidate dataset (`ml_engine/data/processed/indian_sms_v2.csv`) adheres to the following strict relational schema:

```csv
id,text_raw,text_sanitized,label,threat_category,language_code,has_url,has_phone,has_upi,source_provenance,annotator_consensus
```

### Field Definitions:
- `id`: Unique UUIDv4 string.
- `text_raw`: Original collected text (stored in an encrypted, access-restricted staging store).
- `text_sanitized`: PII-stripped text used for feature extraction and training.
- `label`: Binary classification target: `0` (Legitimate/Ham) or `1` (Scam/Phishing/Predatory).
- `threat_category`: Enumerated value: `[PREDATORY_LOAN, KYC_PANIC, UTILITY_DISCONNECT, UPI_FRAUD, PART_TIME_JOB, GENERAL_SPAM, LEGIT_TRANSACTION, LEGIT_NOTIFICATION]`.
- `language_code`: `[en, hi, hinglish]`.
- `has_url`: Binary indicator (`1` if text contains standard URL or shortlink).
- `has_phone`: Binary indicator (`1` if text contains callback phone number).
- `has_upi`: Binary indicator (`1` if text contains `@upi`, `@paytm`, `@okaxis`, etc.).
- `source_provenance`: Origin identifier (`[NCH_COMPLAINTS, CERT_IN_ADVISORY, CHAKSHU_TELEMETRY, UCI_DEDUPLICATED, SYNTHETIC_VERIFIED]`).
- `annotator_consensus`: Inter-annotator agreement score (minimum 2 independent annotator confirmations; Cohen's Kappa >= 0.85).

---

## 4. Privacy, PII Sanitization & DPDP Act 2023 Compliance Protocol

In compliance with India's Digital Personal Data Protection (DPDP) Act 2023, no personal consumer data will enter the model training pipeline:

1. **Phone Number Masking:**
   - Any 10-digit Indian mobile number matching regex `(?:(?:\+?91[\-\s]?)?[6-9]\d{9})` is converted to `<INDIAN_PHONE_TOKEN>`.
2. **Bank Account Number Masking:**
   - Any 9 to 18-digit sequence matching bank account patterns is converted to `<ACCOUNT_TOKEN>`.
3. **One-Time Password (OTP) Masking:**
   - 4 to 6-digit numeric codes following tokens "OTP", "code", "PIN" are converted to `<OTP_TOKEN>`.
4. **UPI ID Sanitization:**
   - Real usernames in VPA strings (e.g., `rahul.sharma@okhdfcbank`) are sanitized to `<VPA_HANDLE>@okhdfcbank`.
5. **Names & Addresses:**
   - Extracted using Named Entity Recognition (NER) and replaced with `<PERSON_NAME>` and `<CITY_NAME>`.

---

## 5. Training, Validation & Anti-Leakage Strategy

To prevent the data leakage issues identified in the Phase 3 audit:
1. **Hash-Based Deduplication:** All texts must be lowercased and deduplicated by SHA-256 hash before splitting.
2. **Stratified Group Splitting:** Grouped by threat category and language to prevent over-representation.
3. **Train / Val / Test Ratio:** 70% Train (7,700 samples), 15% Validation (1,650 samples), 15% Test (1,650 samples).
4. **Unseen Temporal Holdout Set:** A dedicated set of 500 recently captured scam SMS from Q4 2026 will be held out completely until final acceptance testing to ensure zero temporal leakage.

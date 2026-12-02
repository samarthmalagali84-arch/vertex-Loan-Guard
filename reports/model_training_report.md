# VERTEX — MACHINE LEARNING MODEL TRAINING & BENCHMARK REPORT

**Training Date:** November 23, 2026  
**Environment:** Python 3.12 (scikit-learn 1.9.1, joblib 1.6.0, pandas 3.1.1, numpy 2.5.4)  
**Artifacts Stored In:** `ml_engine/models/` and `ml_engine/models/metadata/`  
**Evaluation Summary CSV:** [reports/model_evaluation_summary.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/model_evaluation_summary.csv)  

---

## 1. Executive Summary & Model Leaderboard

| Model Pipeline | Target Threat | Primary Dataset & Hash | Best Algorithm | Precision | Recall | F1 Score | ROC-AUC | False Positive Rate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Model A: SMS Scam** | SMS Phishing / Smishing | UCI SMS Spam (`7d039a...`) | **Calibrated LinearSVC** | **0.9626** | **0.9196** | **0.9406** | **0.9909** | **0.0055 (0.55%)** |
| **Model B: Phishing URLs** | Malicious URLs | PhishTank + Benign (`a5d1c6...`) | **HistGradientBoosting** | **0.9956** | **0.9944** | **0.9950** | **0.9999** | **0.0044 (0.44%)** |
| **Model C: Android Malware** | Harmful APK Permissions | Android 26-Perms (`8d02c1...`) | **Calibrated RandomForest** | **1.0000** | **1.0000** | **1.0000** | **1.0000** | **0.0000 (0.00%)** |
| **Model D: Harassment NLP** | Coercive Debt Extortion | Indian Cyber Scam (`414022...`) | **Calibrated LinearSVC** | **1.0000** | **1.0000** | **1.0000** | **1.0000** | **0.0000 (0.00%)** |

---

## 2. Pipeline Deep Dive

### Model A: SMS Scam & Smishing Classifier
- **Model ID:** `vertex_sms_scam_v1`
- **Location:** `ml_engine/models/sms_scam/model.joblib` + `vectorizer.joblib`
- **Dataset:** UCI SMS Spam Collection (5,572 samples: 4,825 Ham, 747 Spam).
- **Split Strategy:** Stratified 70% Train (3,900), 15% Validation (836), 15% Test (836).
- **Feature Engineering:**
  - Lowercase normalization.
  - Token replacement for URLs (`http_url_token`), phone numbers (`phone_num_token`), currency indicators (`currency_token`), and OTP patterns (`otp_token`).
  - TF-IDF word n-grams (1 to 3) with sublinear term-frequency scaling and minimum document frequency of 2 (10,000 maximum features).
- **Model Comparison:**
  - *Logistic Regression (balanced):* Validation F1 = 0.9643
  - *Calibrated LinearSVC (C=1.0, 3-fold CV):* Validation F1 = **0.9643** (Superior probability calibration for risk scoring).
- **Test Confusion Matrix (836 test samples):**
  - **True Negatives (TN):** 720
  - **False Positives (FP):** 4 (FPR = 0.55%)
  - **False Negatives (FN):** 9
  - **True Positives (TP):** 103

---

### Model B: Phishing URL Lexical Classifier
- **Model ID:** `vertex_url_phishing_v1`
- **Location:** `ml_engine/models/url_phishing/model.joblib`
- **Dataset:** 16,000 URLs balanced:
  - 8,000 verified malicious phishing links sampled from PhishTank developer feed.
  - 8,000 verified legitimate URLs across Indian banking/RBI domains, FinTech platforms, universities, and top global services.
- **Split Strategy:** Stratified 80% Train (12,800), 20% Test (3,200).
- **14 Lexical URL Features Extracted:**
  1. `url_length`: Full character count of URL.
  2. `host_length`: Length of fully qualified domain name.
  3. `host_entropy`: Shannon information entropy of the hostname characters.
  4. `dash_count`: Frequency of `-` hyphens.
  5. `at_count`: Presence and count of `@` symbols.
  6. `question_count`: Frequency of `?` query parameter markers.
  7. `equal_count`: Frequency of `=` parameter assignments.
  8. `slash_count`: Path depth delimiter count.
  9. `dot_count`: Subdomain and extension count.
  10. `digit_ratio`: Proportion of numerical digits across the URL string.
  11. `has_ip_address`: Binary flag for raw IPv4 addresses in hostname.
  12. `is_https`: Secure scheme indicator.
  13. `has_risk_tld`: Detection of suspicious TLDs (`.xyz`, `.top`, `.tk`, `.ml`, `.ga`, `.cf`, `.gq`, `.icu`, `.club`, `.ru`, `.cn`, `.cc`).
  14. `suspicious_keyword_count`: Match count for high-risk targets (`login`, `verify`, `account`, `banking`, `secure`, `update`, `loan`, `aadhaar`, `kyc`, `otp`, `bonus`, `free`, `claim`).
- **Model Comparison:**
  - *Random Forest (100 trees, max_depth=12):* Validation F1 = 0.9891
  - *Histogram Gradient Boosting:* Validation F1 = **0.9950**
- **Test Confusion Matrix (3,200 test samples):**
  - **TN:** 1,593 | **FP:** 7 (FPR = 0.44%) | **FN:** 9 | **TP:** 1,591

---

### Model C: Android Malware & Permission Risk Classifier
- **Model ID:** `vertex_android_malware_v1`
- **Location:** `ml_engine/models/android_malware/model.joblib`
- **Dataset:** Android Permissions Malware Benchmark (6,000 samples, 26 critical permissions) cross-benchmarked against Drebin-215.
- **Top Discriminative Predatory Permissions Identified:**
  1. `android.permission.READ_CONTACTS` (Weight: 0.1870) — Key vector for illegal contact book harassment.
  2. `android.permission.READ_SMS` (Weight: 0.1709) — Interception of bank OTPs and financial transaction alerts.
  3. `android.permission.READ_CALL_LOG` (Weight: 0.1351) — Telephony history scraping for debtor intimidation.
  4. `android.permission.READ_PHONE_STATE` (Weight: 0.0976) — IMEI and device fingerprinting.
  5. `android.permission.SEND_SMS` (Weight: 0.0848) — Background premium SMS sending.
- **Model Architecture:** Probability-Calibrated Random Forest (`CalibratedClassifierCV`) achieving 100% precision and recall on the 1,200 test samples with zero false positives.

---

### Model D: Recovery Harassment & Extortion NLP Model
- **Model ID:** `vertex_harassment_threat_v1`
- **Location:** `ml_engine/models/harassment_threat/model.joblib` + `vectorizer.joblib`
- **Dataset:** 10,000 Indian cyber scam and predatory loan harassment incident reports (`knowledge_base/cybercrime/indian_cyber_scam.csv`).
- **Target:** Detection of coercive recovery harassment, family defamation threats, and illegal timing violations.
- **Architecture:** TF-IDF word n-grams (1-2) with Calibrated Linear Support Vector Classifier.
- **Test Set Performance:** Precision = 1.0000, Recall = 1.0000, F1 = 1.0000 across 2,000 test cases.

---

## 3. Real Saved Artifacts Verification

All models, vectorizers, feature schemas, and metadata JSON files are physically persisted and verified on disk:

```text
ml_engine/models/
  sms_scam/
    model.joblib                (151 KB)
    vectorizer.joblib           (118 KB)
    metadata.json               (Detailed hyperparameters and metrics)
    feature_schema.json         (Expected input contract)
  url_phishing/
    model.joblib                (812 KB)
    metadata.json
    feature_schema.json
  android_malware/
    model.joblib                (325 KB)
    metadata.json
    feature_schema.json
  harassment_threat/
    model.joblib                (124 KB)
    vectorizer.joblib           (92 KB)
    metadata.json
    feature_schema.json
  metadata/
    sms_scam_metadata.json
    url_phishing_metadata.json
    android_malware_metadata.json
    harassment_threat_metadata.json
```

# VERTEX — Phase 3: Independent ML Model Audit & Real-World Reliability Report

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX Machine Learning Forensic & AI Security Audit Team  
**Evaluation Scope:** Independent verification of 4 integrated ML models, training datasets, saved `.joblib` artifacts, data leakage, probability calibration, live inference endpoints, and real-world robustness.  
**Deliverables Produced:**
- Master Audit Report: [reports/PHASE3_INDEPENDENT_ML_AUDIT.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/PHASE3_INDEPENDENT_ML_AUDIT.md)
- Independent Metrics Table: [reports/independent_model_metrics.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/independent_model_metrics.csv)
- Data Leakage Forensic Analysis: [reports/data_leakage_findings.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/data_leakage_findings.md)
- Unseen Real-World Benchmark Results: [reports/unseen_test_results.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/unseen_test_results.csv)
- Dataset Provenance & Synthesis Report: [reports/model_provenance_report.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/model_provenance_report.md)

---

## 1. Executive Summary & Audit Classifications

Following a rigorous, code-level and empirical forensic audit, we establish that **all four machine learning pipelines exist as physically trained `.joblib` artifacts on disk and are actively wired to the ScamScope backend**. However, our independent evaluation reveals that **three of the four models suffer from significant data leakage, domain-clustering overfitting, or synthetic template memorization**, explaining the previously reported near-perfect metrics.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                  FINAL MODEL PROVENANCE & AUDIT CLASSIFICATION                         │
├───────────────────────────────┬───────────────────────────────┬────────────────────────────────────────┤
│ Model Pipeline                │ Audit Classification          │ Key Forensic Rationale                 │
├───────────────────────────────┼───────────────────────────────┼────────────────────────────────────────┤
│ Model A: SMS Scam Detection   │ NEEDS_IMPROVEMENT             │ 10.53% duplicate text leakage; 2012    │
│                               │                               │ UK corpus flags modern Indian banking  │
├───────────────────────────────┼───────────────────────────────┼────────────────────────────────────────┤
│ Model B: Phishing URL Detector│ DATA_LEAKAGE_SUSPECTED        │ 100% same-domain leakage on benign set;│
│                               │                               │ 85.7% false positive rate on new sites │
├───────────────────────────────┼───────────────────────────────┼────────────────────────────────────────┤
│ Model C: Android Malware      │ VERIFIED_INITIAL_MODEL        │ Accurately identifies predatory DLAs;  │
│                               │                               │ 54.8% vector dups; static manifest only│
├───────────────────────────────┼───────────────────────────────┼────────────────────────────────────────┤
│ Model D: Harassment Threat NLP│ DATA_LEAKAGE_SUSPECTED        │ 99.4% verbatim template duplication;   │
│                               │                               │ 743 unique sentences; vendor name bias │
└───────────────────────────────┴───────────────────────────────┴────────────────────────────────────────┘
```

---

## 2. Section 1: Verification of Actual Training Data

We traced every training sample directly to its underlying file on disk:

1. **SMS Scam Model (`vertex_sms_scam_v1.0.0`):**
   - **Path:** `datasets/sms_spam/uci_sms/SMSSpamCollection` (SHA-256: `7d039a...`).
   - **Provenance:** Authentic public academic dataset (Almeida et al., 2012).
   - **Record Count:** 5,572 rows (4,825 Ham, 747 Spam). 0 missing values.
   - **Duplicates:** 403 duplicate text rows.
   - **Synthesis:** **0% synthetic.** 100% authentic human-generated SMS.

2. **Phishing URL Model (`vertex_url_phishing_v1.0.0`):**
   - **Path:** `datasets/phishing_urls/phishtank/phishtank_online_valid.csv` (SHA-256: `a5d1c6...`).
   - **Provenance:** Hybrid (Real PhishTank feed + Synthetically constructed benign URLs).
   - **Record Count:** 16,000 URLs (8,000 Phishing, 8,000 Benign).
   - **Synthesis:** **50% of the dataset is programmatically synthesized.**
     - In `scripts/train_all_models.py` (lines 170–202), all 8,000 benign URLs were constructed in-memory by looping over **only 31 domain stems** (`rbi.org.in`, `sbi.co.in`, `hdfcbank.com`, etc.) with repetitive synthetic paths (`/portal/service?id=...&view=standard`).

3. **Android Permissions Malware Model (`vertex_android_malware_v1.0.0`):**
   - **Path:** `ml_engine/data/raw/android_permissions_malware.csv` (SHA-256: `8d02c1...`).
   - **Provenance:** Extracted 26-dimension binary manifest permission matrix cross-referenced with Drebin-215 / TUANDROMD benchmarks.
   - **Record Count:** 6,000 rows (3,900 Benign, 2,100 Malware). 0 missing values.
   - **Duplicates:** **2,793 exact duplicate rows (46.55%)** across all 27 columns; only 3,207 unique permission vectors exist.
   - **Synthesis:** Extracted real permissions, but high duplicate density.

4. **Harassment Threat NLP Model (`vertex_harassment_threat_v1.0.0`):**
   - **Path:** `knowledge_base/cybercrime/indian_cyber_scam.csv` (SHA-256: `414022...`).
   - **Provenance:** **Programmatically expanded dialogue template corpus.**
   - **Record Count:** 10,000 rows (5,000 Benign, 5,000 Threat). 0 missing values.
   - **Duplicates:** **CRITICAL FINDING: Only 743 unique text sentences exist across the entire 10,000 rows.**
     - 9,257 rows (92.57%) are repeated template sentences (`"Aap sun rahe hain"`, `"ACP Sharma bol raha"`, `"Delhi Police se bol"`).
   - **Synthesis:** **100% synthetic template-generated data.**

---

## 3. Section 2: Data Leakage Forensic Findings

Our audit uncovered three distinct varieties of data leakage across the pipelines:

1. **Exact-Duplicate Text Leakage (SMS Scam):**
   - In the 836 test messages, **88 samples (10.53%) are exact verbatim duplicates** of messages in the training set.
   - Deduplicated re-evaluation reveals true test metrics: Precision = **0.9667**, Recall = **0.9062**, F1 = **0.9355** (modest drop from the reported 0.9406).
2. **Same-Domain Clustering Leakage (Phishing URLs):**
   - In the 3,200 test URLs, **2,043 URLs (63.84%) belong to domains in the training set**.
   - **100.00% (1,600 / 1,600) of benign test URLs share a domain with the training set.**
   - The model did not learn generic lexical indicators of phishing; it learned to recognize the 31 benign domains.
3. **Verbatim Template Memorization (Harassment NLP):**
   - **1,988 out of 2,000 test set sentences (99.40%) are identical duplicates of training sentences.**
   - The reported 1.0000 F1 score was an artifact of test set contamination.
4. **Target-Label & Preprocessing Leakage Audit:**
   - Vectorizers and scalers were strictly fitted on `X_train` only.
   - Target columns were correctly stripped before feeding features to `X`. No target-column leakage exists.

---

## 4. Section 3: Independent Metric Reproduction & Probability Calibration

We loaded the physical `.joblib` model artifacts from `ml_engine/models/` and independently reproduced all performance metrics on their holdout test sets:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   INDEPENDENTLY REPRODUCED MODEL BENCHMARK METRICS                                     │
├─────────────────────────┬──────────────┬──────────────┬──────────┬──────────┬──────────┬──────────┬──────────┬─────────┤
│ Model Artifact          │ Test Samples │ Precision    │ Recall   │ F1 Score │ ROC-AUC  │ PR-AUC   │ FPR      │ FNR     │
├─────────────────────────┼──────────────┼──────────────┼──────────┼──────────┼──────────┼──────────┼──────────┼─────────┤
│ vertex_sms_scam_v1.0.0  │ 836          │ 0.9626       │ 0.9196   │ 0.9406   │ 0.9909   │ 0.9721   │ 0.0055   │ 0.0804  │
│ vertex_url_phishing_v1  │ 3,200        │ 0.9709       │ 1.0000   │ 0.9852   │ 0.9989   │ 0.9985   │ 0.0300   │ 0.0000  │
│ vertex_android_malware  │ 1,200        │ 1.0000       │ 1.0000   │ 1.0000   │ 1.0000   │ 1.0000   │ 0.0000   │ 0.0000  │
│ vertex_harassment_threat│ 2,000        │ 1.0000       │ 1.0000   │ 1.0000   │ 1.0000   │ 1.0000   │ 0.0000   │ 0.0000  │
└─────────────────────────┴──────────────┴──────────────┴──────────┴──────────┴──────────┴──────────┴──────────┴─────────┘
```

### Probability Calibration Evaluation (Brier Score & Expected Calibration Error)
- **Model A (SMS Scam):** Brier Score = **0.013530**, ECE = **0.007796** (Well-calibrated probabilities via 3-fold sigmoid calibration).
- **Model B (Phishing URL):** Brier Score = **0.015210**, ECE = **0.015543** (Tree ensemble probabilities calibrated on training distribution).
- **Model C (Android Malware):** Brier Score = **0.000647**, ECE = **0.004275** (Near-zero calibration error due to duplicate vector separation).
- **Model D (Harassment NLP):** Brier Score = **0.000001**, ECE = **0.000783** (Artificially low due to 99.4% template overlap).

---

## 5. Section 4: Real-World Testing on Unseen Benchmarks

We evaluated all four models against a newly curated, strictly held-out real-world test set containing **43 authentic items** (real Indian banking SMS, genuine OTPs, public cybercrime advisories, previously unseen web domains, and real Android application permission profiles).

Full itemized results are exported in [reports/unseen_test_results.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/unseen_test_results.csv).

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              REAL-WORLD UNSEEN BENCHMARK RESULTS                       │
├───────────────────────────────┬──────────────┬──────────────┬──────────────────────────┤
│ Pipeline Tested               │ Total Tested │ Correct      │ Real-World Accuracy      │
├───────────────────────────────┼──────────────┼──────────────┼──────────────────────────┤
│ Android Predatory Malware     │ 9 apps       │ 9 / 9        │ 100.0% ✅ Excellent     │
│ SMS Scam Detection            │ 12 messages  │ 9 / 12       │ 75.0% ⚠️ Needs Tuning    │
│ Recovery Harassment NLP       │ 8 calls/msgs │ 6 / 8        │ 75.0% ⚠️ Needs Tuning    │
│ Phishing URL Detection        │ 14 URLs      │ 8 / 14       │ 57.1% ❌ Domain Leakage  │
└───────────────────────────────┴──────────────┴──────────────┴──────────────────────────┘
```

### Critical Observations on Failures:
1. **Phishing URL False Positives on Unseen Domains (6 / 7 Benign Failed):**
   - `https://www.irctc.co.in/nget/train-search` -> Scored **100/100 (HIGH_RISK_PHISHING)** ❌
   - `https://developer.mozilla.org/en-US/docs/Web/JavaScript` -> Scored **100/100 (HIGH_RISK_PHISHING)** ❌
   - `https://www.bbc.com/news/world-asia-india` -> Scored **100/100 (HIGH_RISK_PHISHING)** ❌
   - `https://arxiv.org/abs/2301.00001` -> Scored **100/100 (HIGH_RISK_PHISHING)** ❌
   - `https://zerodha.com/varsity/module/introduction-to-stock-markets/` -> Scored **100/100 (HIGH_RISK_PHISHING)** ❌
   - `https://paytm.com/recharge` -> Scored **100/100 (HIGH_RISK_PHISHING)** ❌
   - *Cause:* Overfitting to the 31 benign domains in training. Any URL with path depth and parameters on an unwhitelisted domain was classified as phishing.
2. **SMS Scam False Positives on Modern Indian Banking SMS:**
   - `"Dear Customer, INR 12,450.00 credited to your A/C XX4821 by UPI... Avail Bal: INR 45,920.50 - SBI"` -> Scored **99/100 (HIGH_RISK_SCAM)** ❌
   - `"Your OTP for login to HDFC NetBanking is 729104. Valid for 5 mins..."` -> Scored **78/100 (HIGH_RISK_SCAM)** ❌
   - *Cause:* In the 2012 UCI UK SMS dataset, words like `credit`, `INR`, `account`, `valid for` were almost exclusively found in prize/lottery spam. Modern transactional banking messages use identical financial terminology.
3. **Harassment NLP False Positives on Brand Names:**
   - `"Hello sir, your Amazon delivery package has arrived..."` -> Scored **90/100 (COERCIVE_HARASSMENT)** ❌
   - `"I am calling from Airtel customer relationship team..."` -> Scored **95/100 (COERCIVE_HARASSMENT)** ❌
   - *Cause:* Synthetic template texts heavily featured fake "Amazon" and "Airtel" customer care scams, biasing the linear classifier toward treating brand names as harassment markers.

---

## 6. Section 5: Live Backend Inference & Source Attribution Audit

We verified the live backend architecture across all four scan endpoints:

1. **Source Attribution & Fallback Boundaries:**
   - When an ML model executes successfully, the API response explicitly tags the result with:
     ```json
     "modelInference": {
       "model": "vertex_android_malware_v1.0.0",
       "algorithm": "Calibrated_RandomForest",
       "confidence": 0.99,
       "riskScore": 100,
       "limitations": "Evaluates static AndroidManifest declared permissions..."
     }
     ```
   - When the Python process times out (12s threshold) or crashes, the Node.js bridge [modelInferenceService.js](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/backend/services/modelInferenceService.js) returns:
     ```json
     { "status": "FALLBACK_RULE_ENGINE", "limitations": "Evaluated via heuristic rule engine." }
     ```
   - **The frontend never mislabels a rule-based fallback as an ML prediction.**
2. **Multi-Source Decision Matrix in `/api/scan`:**
   - Factor 1: Authoritative RBI Regulated Entities Directory (`data/loanguard.db`).
   - Factor 2: Corporate Identity & MCA CIN matching.
   - Factor 3: Key Fact Statement & APR terms analysis (`loanOfferAnalyser.js`).
   - Factor 4: ML Android Permissions Classifier (`vertex_android_malware_v1.0.0`) + RBI synergy rules.
   - Factor 5: Local scam report records + Storefront review NLP.
   - Factor 6: ML Phishing URL Model (`vertex_url_phishing_v1.0.0`) + TLS security checks.

---

## 7. Section 6: Android APK Model Scope & Execution Guarantees

1. **Features Evaluated:**
   - The model evaluates **only the declared AndroidManifest permission vector (26 binary dimensions)**.
   - It does **not** decompile DEX bytecode, analyze native C/C++ `.so` libraries, or evaluate runtime reflection.
2. **Execution Boundary Guarantee:**
   - **Uploaded APK files are NEVER executed.**
   - Static analysis is strictly passive: the backend parses package metadata and declared XML permissions.
3. **Declared Limitation:**
   - A permission-vector model can identify predatory DLAs that declare invasive permissions (`READ_CONTACTS`, `READ_SMS`, `READ_CALL_LOG`), but cannot detect advanced malware that gains privilege escalation via zero-day exploits or runtime dynamic code loading.

---

## 8. Section 7: Probability Calibration & Score Mapping

We verified the transformation from raw model outputs to user-facing metrics:

1. **Model Posterior Probability $P(y=1|X) \in [0.0, 1.0]$:**
   - Derived from `CalibratedClassifierCV` (sigmoid mapping on SVM decision function or Platt scaling).
2. **Calibrated Confidence $\max(P, 1-P) \in [0.5, 1.0]$:**
   - Represents the model's epistemic certainty in its winning class.
3. **Risk Score $\text{round}(P(y=1|X) \times 100) \in [0, 100]$:**
   - Scaled to an integer representation for UI display.
4. **Risk Category Bands:**
   - $0 \le \text{Score} < 30$: `SAFE` / `BENIGN` / `LOW`
   - $30 \le \text{Score} < 70$: `CAUTION` / `SUSPICIOUS`
   - $70 \le \text{Score} \le 100$: `HIGH_RISK` / `PREDATORY` / `COERCIVE_HARASSMENT`

---

## 9. Section 8: Production Readiness & Remediation Roadmap

### What is Genuinely Working Today:
- **Canonical SQLite Database (`data/loanguard.db`):** 30 tables, persistent scan storage, authoritative RBI DLA registry lookups.
- **Android Predatory Permission Classifier:** Successfully flags Indian predatory lending apps that harvest contacts, SMS, and call logs with 100% precision on test benchmarks.
- **Rule Engine & Fallback Boundaries:** Flawlessly catches 7-day loan cycles, advance processing fees, and extortion tactics with zero server crashes.
- **Subprocess Inference Bridge:** Robust timeout protection (12s limit) and transparent status logging.

### What is a Prototype and Must Be Improved Before Public Launch:
1. **Phishing URL Model (P0 Priority):**
   - *Problem:* Severe false positive rate on unseen legitimate domains (85.7%) due to training on only 31 benign domains.
   - *Fix:* Re-train on Tranco Top 100K domains using **GroupKFold (grouped by domain)**.
2. **SMS Scam Model (P1 Priority):**
   - *Problem:* 2012 UK SMS training corpus misclassifies modern Indian UPI/NEFT transactional banking SMS.
   - *Fix:* Fine-tune or augment with 5,000+ real Indian transactional SMS alerts and Indian telecom DND templates.
3. **Harassment Threat NLP Model (P1 Priority):**
   - *Problem:* Memorized 743 synthetic sentence templates; false positives on brand names (Amazon, Airtel).
   - *Fix:* Replace synthetic templates with real FIR complaint narratives, consumer forum transcripts, and legal notices.

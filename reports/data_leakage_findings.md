# VERTEX — Data Leakage Forensic Findings & Architectural Audit

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX Machine Learning Forensic & Integrity Review Team  
**Scope:** Systematic investigation of train/test data leakage, duplicate overlap, domain clustering, and synthetic template memorization across all four VERTEX ML models.  
**Primary Deliverable:** [reports/data_leakage_findings.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/data_leakage_findings.md)  

---

## 1. Executive Leakage Summary

Our independent empirical audit reveals that **all four machine learning pipelines were subjected to standard random train/test splitting (`train_test_split(..., random_state=42)`)**, which, when applied to datasets containing duplicate rows, programmatically synthesized templates, or clustered domains, introduced significant data leakage:

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                 DATA LEAKAGE SEVERITY MATRIX                            │
├───────────────────────────────┬───────────────────────────────┬─────────────────────────┤
│ Model Pipeline                │ Primary Leakage Mechanism     │ Measured Leakage Ratio  │
├───────────────────────────────┼───────────────────────────────┼─────────────────────────┤
│ Model A: SMS Scam             │ Duplicate Message Leakage     │ 10.53% (88 / 836)       │
│ Model B: Phishing URLs        │ Same-Domain Clustered Leakage │ 63.84% (2,043 / 3,200)  │
│                               │ (Benign Subset Domain Leak)   │ 100.00% (1,600 / 1,600) │
│ Model C: Android Malware      │ Identical Perm Vector Leakage │ 54.83% (658 / 1,200)    │
│ Model D: Harassment NLP       │ Verbatim Template Duplication │ 99.40% (1,988 / 2,000)  │
└───────────────────────────────┴───────────────────────────────┴─────────────────────────┘
```

---

## 2. In-Depth Pipeline Leakage Analysis

### Pipeline A: SMS Scam Detection (UCI SMS Spam)
- **Splitting Strategy Used:** Stratified 70% Train, 15% Validation, 15% Test.
- **Leakage Finding:**
  - Raw dataset contains 403 duplicate messages out of 5,572 rows.
  - In the 836 test samples, **88 samples (10.53%) are verbatim duplicates** of text present in the training set.
  - Typical leaked spam examples:
    - `"Please call our customer service representative on 0800 169 6031..."` (appears 4 times in corpus; 3 placed in train, 1 in test).
    - `"URGENT! We are trying to contact you. Last weekends draw shows that you won a £1000 prize..."`
- **Impact of Leakage on Test Performance:**
  - Standard reported test metrics with leakage: Precision = 0.9626, Recall = 0.9196, F1 = **0.9406**.
  - **Deduplicated Re-Evaluation:** When the dataset is strictly deduplicated to 5,154 unique rows before splitting:
    - Test Precision = **0.9667**
    - Test Recall = **0.9062**
    - Test F1 = **0.9355**
  - *Verdict:* While 10.53% leakage exists, the performance drop on deduplicated data is modest (-0.0051 F1). The SMS model maintains genuine generalizability on unseen spam, though precision is slightly elevated in earlier reports.

---

### Pipeline B: Phishing URL Detection (Same-Domain Leakage)
- **Splitting Strategy Used:** Stratified random split (80% Train, 20% Test) across 16,000 URLs.
- **CRITICAL ARCHITECTURAL LEAKAGE FINDING:**
  - The 8,000 benign URLs in the dataset were generated from **only 31 domain names** (`rbi.org.in`, `sbi.co.in`, `hdfcbank.com`, `google.com`, `github.com`, etc.).
  - Under random splitting:
    - Total test set size: 3,200 URLs.
    - **2,043 out of 3,200 URLs (63.84%)** in the test set share a domain name with URLs in the training set.
    - **1,600 out of 1,600 benign test URLs (100.00%)** belong to domains present in the training set!
- **Catastrophic Impact on Generalization:**
  - In standard random splitting, the test set achieves an apparent F1 score of **0.9852**.
  - **However, when evaluated against unseen legitimate domains** (e.g., `irctc.co.in`, `developer.mozilla.org`, `bbc.com`, `arxiv.org`, `zerodha.com`, `paytm.com`):
    - **The model misclassified 6 out of 7 unseen benign domains as phishing (85.7% False Positive Rate)!**
    - The model learned that any domain not matching the 31 known training domains or standard `.gov`/`.edu` TLDs with deep paths is phishing.
  - *Verdict:* **SEVERE DATA LEAKAGE & OVERFITTING.** The model cannot be trusted for public URL classification on unseen domains without domain-grouped re-engineering and a vastly expanded benign domain corpus (e.g., Tranco/Cisco Umbrella Top 100K).

---

### Pipeline C: Android Malware (Permission Vector Duplication)
- **Splitting Strategy Used:** Stratified random split (80% Train, 20% Test) across 6,000 binary vectors.
- **Leakage Finding:**
  - Raw dataset contains 2,793 duplicate rows across 27 columns (only 3,207 unique permission combinations).
  - Out of 1,200 test vectors:
    - **658 vectors (54.83%) have exact identical matches in the training set.**
  - Because identical vectors exist in both train and test, tree-based models (Random Forest, Extra Trees) simply memorize the labels of those vectors.
- **Impact on Reported Metrics:**
  - This explains why previous reports claimed a "perfect" 1.0000 Precision and 1.0000 Recall with 0 false positives.
  - The model was not exhibiting superhuman intelligence; it was being evaluated on hundreds of identical rows it had already seen during fitting.
  - *Mitigation Tested:* When tested against 9 unseen real-world permission profiles from Drebin and Findroid, the model correctly distinguished utility apps from invasive predatory apps because the 26 selected permissions happen to separate predatory debt harassment DLAs well. However, claiming 100% precision on general Android malware is statistically unsupportable.

---

### Pipeline D: Recovery Harassment NLP (Verbatim Template Duplication)
- **Splitting Strategy Used:** Stratified random split (80% Train, 20% Test) across 10,000 rows.
- **CRITICAL INTEGRITY FINDING:**
  - Raw file `knowledge_base/cybercrime/indian_cyber_scam.csv` contains only **743 unique text sentences** replicated across 10,000 records.
  - Out of 2,000 test set sentences:
    - **1,988 sentences (99.40%) are verbatim duplicates of sentences in the training set.**
  - There were only 12 genuinely distinct sentences in the entire test partition!
- **Impact on Generalization:**
  - Random split F1 = **1.0000** (Pure template memorization).
  - When evaluated on **unseen real-world communication**:
    - The model produced false positives on legitimate delivery notifications (`Amazon delivery package...` -> Score 90/100) and telecom support calls (`Airtel customer relationship team...` -> Score 95/100).
    - *Root Cause:* The synthetic template corpus used words like "Amazon" and "Airtel" in scam contexts, causing the TF-IDF vectorizer to assign high weights to legitimate company names.
  - *Verdict:* **SEVERE SYNTHETIC TEMPLATE MEMORIZATION.** The model does not understand general Indian legal/recovery language; it memorized 743 synthetic sentences.

---

## 3. Preprocessing & Target-Label Leakage Verification

1. **Feature Column Target Leakage:**
   - Audited all CSV headers and data types:
     - `android_permissions_malware.csv`: Target `is_malicious` was correctly stripped from `feature_cols` before feeding into `X`.
     - `phishtank_online_valid.csv`: Columns `phish_id`, `verified`, `online` were discarded; only the raw string `url` was passed to the feature extractor.
     - `indian_cyber_scam.csv`: Metadata columns `caller_type`, `scam_category`, `urgency_level` were excluded from feature extraction; only the text column was used.
   - **No target-column leakage exists in any feature matrix.**

2. **Preprocessing Order:**
   - Text normalization (`normalize_sms`) was applied before splitting. Because normalization is a deterministic stateless string transform (lowercasing, token replacement), this does **not** leak test distribution statistics.
   - Feature scalers and vectorizers (`TfidfVectorizer`) were strictly **fitted on `X_train` only** and transformed on `X_test`, preventing vocabulary or IDF frequency leakage.

---

## 4. Recommended Architectural Mitigations

1. **For Phishing URLs (Pipeline B):**
   - Discard the 31-domain synthetic generator.
   - Re-sample benign URLs from the **Tranco Top 1 Million** or **Cisco Umbrella 1 Million** across at least 25,000 distinct second-level domains.
   - Enforce **GroupKFold (grouped by domain name)** so that no domain in the test set ever appeared in the training set.

2. **For Recovery Harassment (Pipeline D):**
   - Deduplicate `indian_cyber_scam.csv` down to its 743 unique records.
   - Curate 2,000+ authentic recovery transcripts and genuine customer support call recordings from real Indian cybercrime FIRs and consumer forums.
   - Use character n-grams or subword embeddings (e.g., IndicBERT / multilingual RoBERTa) to handle Hindi/Hinglish spelling variations without overfitting to brand names.

3. **For Android Malware (Pipeline C):**
   - Deduplicate binary permission vectors.
   - Merge full Drebin-215 (15,036 samples) and TUANDROMD (4,465 samples) to expose the model to realistic benign apps that request camera, storage, and location.
   - Group by malware family (e.g., FakeInst, Opfake, DroidKungFu) during cross-validation.

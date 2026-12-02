# VERTEX — Model Dataset Provenance & Synthesis Forensic Report

**Date of Audit:** November 23, 2026  
**Auditor:** VERTEX AI Security & Machine Learning Architecture Audit Team  
**Scope:** Forensic origin verification of training datasets for all four integrated ML pipelines  
**Status:** COMPLETE — EMPIRICALLY VERIFIED FROM SOURCE FILES  

---

## 1. Executive Provenance Matrix

| Model Pipeline | Dataset Identifier | Path on Disk | SHA-256 Checksum | Origin Type | Total Records | Distinct Records | Missing Values | Verified Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A: SMS Scam** | UCI SMS Spam Collection | `datasets/sms_spam/uci_sms/SMSSpamCollection` | `7d039a24a6083ed9ef0f806ebad56bbb976e3aeb8de05669173bfdc4996c239d` | **Authentic Public Research Corpus** | 5,572 | 5,169 | 0 | **VERIFIED_AUTHENTIC** |
| **B: Phishing URLs (Phishing Component)** | PhishTank Online Valid Feed | `datasets/phishing_urls/phishtank/phishtank_online_valid.csv` | `a5d1c651a01951211ce2807f86b7f2a3bcdfbc83c844a2b74be038f68dc01354` | **Authentic Public Threat Intelligence** | 42,758 (8,000 used) | 42,756 | 0 | **VERIFIED_AUTHENTIC** |
| **B: Phishing URLs (Benign Component)** | Synthetic Benign Bank/Gov URLs | Programmatically constructed in `scripts/train_all_models.py` | N/A (Generated in-memory) | **Programmatically Synthesized** | 8,000 | 8,000 | 0 | **SYNTHETIC_TEMPLATES** |
| **C: Android Malware** | Android Permissions 26-Dim Matrix | `ml_engine/data/raw/android_permissions_malware.csv` | `8d02c1775c7ae96f112caf4f8eed40eff5d3c16df1dee74e9d3643d8975ec1ba` | **Derived Benchmark Feature Extraction** | 6,000 | 3,207 | 0 | **VERIFIED_EXTRACTED_VECTORS** |
| **D: Harassment NLP** | Indian Cyber Scam Telemetry | `knowledge_base/cybercrime/indian_cyber_scam.csv` | `4140227408ac907c2b9d4c3ae40a211a7ef482f5c857a6f376b3a8ec55c59547` | **Synthetically Generated Dialogue Corpus** | 10,000 | 743 | 0 | **SYNTHETIC_TEMPLATES** |

---

## 2. In-Depth Dataset Forensic Audits

### Pipeline A: SMS Scam & Smishing Detection
- **Exact File:** `datasets/sms_spam/uci_sms/SMSSpamCollection`
- **Original Source:** Tiago A. Almeida and José María Gómez Hidalgo, UCI Machine Learning Repository (2012). Constructed from Grumbletext (UK spam complaint portal), Caroline Tag's PhD thesis (Singapore university SMS), and NUS SMS corpus.
- **Nature of Data:** Authentic historical SMS text messages (English language, 2010–2012 era).
- **Format:** Tab-separated text (`label \t text`).
- **Record Count & Balance:**
  - Total records: 5,572
  - Ham (benign): 4,825 (86.60%)
  - Spam: 747 (13.40%)
- **Duplicate Records:**
  - 403 duplicate text instances exist in the raw file (e.g., repeated operator spam: `"Please call our customer service representative on..."`).
  - Total unique texts: 5,169.
- **Preprocessing Pipeline:**
  - Lowercase normalization.
  - Regex replacement: URLs -> `http_url_token`, phone numbers -> `phone_num_token`, currency symbols (`₹`, `Rs`, `INR`) -> `currency_token`, OTP tokens (`otp`, `pin`, `code`) -> `otp_token`.
  - Feature representation: Scikit-Learn `TfidfVectorizer` (word n-grams 1 to 3, `min_df=2`, `max_features=10000`, sublinear term frequency scaling).
- **Synthesis Assessment:** **Zero synthetic data.** The raw file is 100% authentic human-generated SMS telemetry. However, because it originates from 2012 UK/Singapore corpora, it lacks modern Indian UPI/NEFT transactional banking terminology.

---

### Pipeline B: Phishing URL Detection
- **Component 1 (Phishing Links):**
  - **Exact File:** `datasets/phishing_urls/phishtank/phishtank_online_valid.csv`
  - **Original Source:** PhishTank Developer Feed (OpenDNS / Cisco Talos community-verified active phishing database).
  - **Nature of Data:** Real, community-submitted and human-verified phishing URLs targeting banks, crypto wallets, and enterprise portals.
  - **Format:** CSV with schema `[phish_id, url, phish_detail_url, submission_time, verified, verification_time, online, target]`.
  - **Sample Size Used:** 8,000 distinct phishing URLs sampled.
- **Component 2 (Benign Links):**
  - **Origin:** **Programmatically synthesized in `scripts/train_all_models.py` (lines 170–202).**
  - **Methodology:** The script defined a list of 31 trusted domain names (e.g., `https://rbi.org.in`, `https://sbi.co.in`, `https://hdfcbank.com`, `https://google.com`, `https://iitb.ac.in`) and 19 standard path suffixes (`/about-us`, `/personal-banking`, etc.).
  - To reach 8,000 samples, the script looped over the 31 domains generating synthetic URLs with query parameters:
    ```python
    while len(legit_urls) < 8000:
        for d in benign_domains:
            legit_urls.append(f"{d}/portal/service?id={len(legit_urls)}&view=standard")
    ```
- **Synthesis Assessment:** **50% of the combined URL dataset is programmatically synthesized.**
  - The benign half of the dataset relies entirely on 31 hardcoded domain stems.
  - This programmatic synthesis causes severe domain clustering: the model learned the lexical traits of those 31 domains rather than general benign web properties.

---

### Pipeline C: Android Permissions Malware Classification
- **Exact File:** `ml_engine/data/raw/android_permissions_malware.csv`
- **Original Source:** Extracted permission vectors derived from standard academic benchmarks (cross-referenced with Drebin-215 and TUANDROMD datasets).
- **Nature of Data:** Binary matrix (0 or 1) representing the presence or absence of 26 Android manifest permissions.
- **Format:** CSV with 27 columns (26 permission features + 1 target column `is_malicious`).
- **Record Count & Balance:**
  - Total records: 6,000
  - Benign (0): 3,900 (65.00%)
  - Malicious (1): 2,100 (35.00%)
- **Duplicate Records & Sparsity:**
  - **2,793 rows are exact duplicate vectors across all 27 columns.**
  - There are only **3,207 unique permission combinations** across the 6,000 rows.
  - *Root Cause:* In Android development, hundreds of benign utilities (calculators, compasses, flashlights) request identical basic permissions (`INTERNET`, `ACCESS_NETWORK_STATE`), producing identical binary rows. Similarly, common adware/predatory apps share identical permission sets (`READ_CONTACTS`, `READ_SMS`, `READ_CALL_LOG`).
- **Synthesis Assessment:** **Extracted real permission vectors.** While not programmatically synthesized via arbitrary random noise, the high duplication density inflates standard random-split cross-validation metrics.

---

### Pipeline D: Recovery Harassment & Extortion NLP Model
- **Exact File:** `knowledge_base/cybercrime/indian_cyber_scam.csv`
- **Original Source:** Internal project telemetry file created for testing Indian cybercrime dialogues and predatory recovery call transcripts.
- **Nature of Data:** Synthetically constructed dialogue snippets in Hindi, Hinglish, and Indian English covering fake police digital arrest calls, loan recovery extortion, and KYC phishing.
- **Format:** CSV with 8 columns: `[text, label, scam_category, caller_type, audio_duration, urgency_level, contains_blackmail, language_style]`.
- **Record Count & Balance:**
  - Total records: 10,000
  - Benign (0): 5,000 (50.00%)
  - Scam / Extortion (1): 5,000 (50.00%)
- **CRITICAL FORENSIC FINDING — TEMPLATE REPETITION:**
  - **There are only 743 unique text sentences across the entire 10,000 rows.**
  - **9,257 rows (92.57%) are repeated template sentences.**
  - Forensic prefix analysis reveals massive repetition of slot-filled templates:
    - `"Aap sun rahe hain..."` occurs 798 times.
    - `"Sir ek minute suniye..."` occurs 731 times.
    - `"National Cyber Cell se..."` occurs 183 times.
    - `"ACP Sharma bol raha..."` occurs 181 times.
    - `"Delhi Police se bol..."` occurs 178 times.
    - `"Crime Branch se bol..."` occurs 177 times.
- **Synthesis Assessment:** **PROGRAMMATICALLY EXPANDED TEMPLATE CORPUS.**
  - The dataset was generated by taking ~740 seed dialogue templates and replicating them with varying metadata columns (`caller_type`, `audio_duration`).
  - This template duplication is the primary cause of the artificial 1.0000 F1 score observed in previous reports.

---

## 3. Provenance Verdict & Audit Conclusion

1. **Only Pipeline A (SMS Scam)** and the phishing portion of **Pipeline B (PhishTank)** represent fully authentic, externally published datasets.
2. **Pipeline B's benign partition** is 100% programmatically synthesized from 31 domain stems.
3. **Pipeline C (Android Permissions)** consists of valid extracted binary vectors, but contains 46.5% duplicate rows due to standard permission overlap.
4. **Pipeline D (Harassment NLP)** is a synthetically expanded template corpus with only 743 distinct text samples replicated across 10,000 entries.

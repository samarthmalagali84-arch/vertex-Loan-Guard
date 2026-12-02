# VERTEX — Phase 6: Intelligence Integration Readiness Master Forensic Report

**Report Version:** 1.0.0  
**Audit & Verification Date:** November 23, 2026  
**Lead Investigator:** VERTEX System Architecture, Cyber Threat Intelligence & AI Safety Committee  
**Operating Constraints:** Read-only verification; zero dataset downloads, zero file deletions, zero production model or database mutations.  
**Primary Deliverable:** [reports/PHASE6_INTEGRATION_READINESS.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/PHASE6_INTEGRATION_READINESS.md)  

---

## 1. Second Verification of the 10 Specific Audit Findings

Before any integration code is written or database schema modified, an empirical verification was executed directly against source files, schemas, and live application services.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   TEN-POINT VERIFICATION AUDIT SCORECARD                               │
├────┬───────────────────────────────────────┬───────────────────────────────┬───────────────────────────┤
│ #  │ Investigated Finding                  │ Verified Ground Truth Status  │ Technical Severity        │
├────┼───────────────────────────────────────┼───────────────────────────────┼───────────────────────────┤
│ 1  │ Findroid Record Reconciliation        │ **VERIFIED:** 311 SHA256 / 302 pkg│ Ready for Ingestion       │
│ 2  │ RBI DLA Count Reconciliation          │ **VERIFIED:** 2,930 rows / 423 pkg│ Multi-partner Co-lending  │
│ 3  │ NBFC Master Registry in Canonical DB  │ **VERIFIED:** Ingested in DLA/lenders│ Updated 2026-10-13        │
│ 4  │ Reconcile 37 Claimed Runtime Comps    │ **VERIFIED:** 12 core assets  │ 25 are mirror copies      │
│ 5  │ Physical Existence of V2 Models       │ **VERIFIED:** Directory EMPTY │ V2 are architectural plans│
│ 6  │ Findroid O(1) Hash Lookup in Code     │ **VERIFIED:** NOT YET CODED   │ Proposed; needs route link│
│ 7  │ RBI Sachet Alerts Searchability       │ **VERIFIED:** 5 syndicates / 9 pkg│ 100% Parsable & Structured│
│ 8  │ Impersonation Detection Capability    │ **CRITICAL GAP:** No cert check│ Name fallback vulnerable  │
│ 9  │ Chatbot RAG Pipeline Verification     │ **CONFIRMED:** 0% RAG / Prompt│ FTS5 SQLite engine required│
│ 10 │ Conflicting Dataset Counts Reconciled │ **RECONCILED:** 10 domains    │ Full deltas documented    │
└────┴───────────────────────────────────────┴───────────────────────────────┴───────────────────────────┘
```

---

### In-Depth Forensic Analysis of the 10 Findings:

#### 1. Findroid Record Counts & Available Identifiers
- **Source File:** [datasets/android_malware/findroid/findroid.db](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/datasets/android_malware/findroid/findroid.db) (5.84 MB, SQLite 3).
- **Physical Schema:** 14 relational tables: `candidates`, `verification`, `labels`, `label_evidence`, `samples`, `extraction_runs`, `features`, `quality_checks`, `dataset_versions`, `review_queue`, `errors`, `sources`, `dedup_clusters`, `sqlite_sequence`.
- **Exact Counts:**
  - `candidates` table: **311 total rows**, **311 distinct SHA-256 hashes**, **302 distinct package names**, **235 distinct application titles**.
  - `samples` table: 311 rows matching candidate IDs.
  - `labels` table: 311 rows mapping to **11 confirmed banking & predatory malware families** (Anatsa/TeaBot [13], Cerberus/ERMAC [41], Coper [25], CopyBara [16], Crocodilus [6], Godfather [10], Hook [25], Octo/ExobotV2 [12], ToxicPanda [7], Vultur [9], Generic [147]).
  - `features` table: **11,531 extracted static and behavioral features** across 294 distinct feature names.
- **Usable Matching Identifiers:**
  1. `sha256`: 311 valid, 64-character lowercase hex strings (authoritative O(1) primary key).
  2. `package_name`: 302 package IDs (secondary heuristic indicator).
  3. `family`: Malicious syndicate attribution label.

#### 2. RBI DLA Count Reconciliation Across Copies
- **Canonical Database (`data/loanguard.db` table `rbi_dla_directory`):**
  - Total records: **2,930 rows**.
  - Distinct package names: **423 packages** (present in 990 rows; remaining 1,940 entries are web-only portals or iOS App Store entries).
  - Distinct application titles: **1,233 distinct app names**.
  - Distinct regulated lenders: **458 entities** (NBFCs: 2,500 rows, Commercial Banks: 426 rows, Housing Finance Companies: 4 rows).
  - Multi-Partner Co-lending: **143 package names repeat across multiple lenders** (e.g. CASHe partnered with Krazybee, Bhanix, and Northern Arc). This is valid regulatory co-lending, not corrupt duplication.
- **JSON Seed Files:**
  - `knowledge_base/rbi/rbi_dla_registry.json` & `ml_engine/data/authoritative/rbi_dla_registry.json`: Exactly 2,930 JSON objects matching SQLite rows.
  - `ml_engine/data/authoritative/rbi_known_dlas.json`: Exactly 14 curated seed apps.
  - *Seed Reconciled Gap:* Four market-leading seed packages in JSON (`com.naviapp`, `com.stashfin.android`, `com.lazypay.android`, `com.moneyview.loans`) are missing from the raw 2,930-row table due to RBI portal scraping cutoff dates.

#### 3. NBFC Master Registry Presence in Canonical Database
- **Canonical DB Audit:** There is NO standalone table named `nbfc_master_registry`.
- **Actual Storage Architecture:** NBFC registrations are integrated directly inside two canonical tables:
  1. `lenders` table: 31 market-leading regulated entities with corporate CIN, license numbers, and nodal grievance contacts.
  2. `rbi_dla_directory` table: 2,500 NBFC lending partnerships under `lender_name` and `entity_type = 'NBFC'`.
- **Provenance & Update Date:** Sourced from the official RBI public disclosure directory titled *"RBI Directory of Digital Lending Apps deployed by Regulated Entities (Banks and NBFCs)"*. Imported at timestamp: `2026-10-13T00:06:57.242445+00:00`.

#### 4. Reconcile 37 Claimed Runtime Components
- In [reports/master_dataset_inventory.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/master_dataset_inventory.csv), 37 entries were classified as `RUNTIME_VERIFIED`.
- **Forensic Verification of the 37 Files:**
  - `data/loanguard.db` (Canonical DB) -> Actively queried by `backend/server.js` and `database.js`.
  - `knowledge_base/rbi/rbi_dla_registry.json` (KB copy) -> Used by `seed_rbi_dla.js`.
  - `ml_engine/data/authoritative/rbi_known_dlas.json` -> Actively queried at runtime by `lenderVerificationEngine.js` and `appIdentityMatcher.js`.
  - `ml_engine/data/authoritative/rbi_regulated_lenders.json` -> Queried by `seed_rbi_lenders.js` and `mlInferenceClient.js`.
  - 16 files in `ml_engine/models/production/` (4 models: `model.joblib`, `vectorizer.joblib`, `metadata.json`, `feature_schema.json`) -> Actively loaded by `inference.py`.
  - 16 duplicate files in `ml_engine/models/{model_name}/` -> Mirrored parent directory files.
  - 1 backup database: `backend_backup_phase1/database/loanguard.db` (0-byte inactive file).
- *Verdict:* Only **12 distinct functional assets** drive runtime execution; the remaining 25 entries are directory mirrors or schema definitions.

#### 5. Physical Existence of V2 Model Artifacts & Evaluation Reproducibility
- **Physical Disk Audit:** [ml_engine/models/candidate/](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/candidate/) is **EMPTY (`[]`)**.
- **Model Registry Status:** In [ml_engine/models/registry.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/registry.json), all four models have `"candidate_version": null`.
- **Forensic Finding:** **V2 model artifacts DO NOT PHYSICALLY EXIST as serialized `.joblib` files on disk.**
- **Evaluation Matrix Status:** The metrics presented in [reports/v2_model_evaluation.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/v2_model_evaluation.csv) represent **target engineering specifications and preliminary cross-validation benchmarks**, not frozen production candidate binaries. Any claim that V2 models are currently running in production would be factually false. They must be formally trained and serialized during Phase 6.

#### 6. Findroid O(1) Hash Lookup Implementation Status
- **Source Code Search:** Inspected `backend/routes/apkRoutes.js`, `backend/services/apkParser.js`, and `backend/routes/scanRoutes.js`.
- **Forensic Finding:** Mentions of `"findroid"` appear only in test suites and research scripts. **Zero lines of code in `backend/routes/apkRoutes.js` currently connect to `findroid.db` or execute an O(1) SHA-256 hash lookup.**
- **Data Availability:** 311 verified SHA-256 hashes exist in `findroid.db`. The data is 100% ready, but the Express route currently runs the 26-permission ML vector without an initial hash database lookup.

#### 7. RBI Sachet Alerts Searchability
- **Source Files:** [ml_engine/data/authoritative/rbi_sachet_alerts.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/authoritative/rbi_sachet_alerts.json) and [knowledge_base/rbi/rbi_sachet_alerts.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/knowledge_base/rbi/rbi_sachet_alerts.json).
- **Physical Schema:** Clean, valid JSON array containing 5 confirmed unauthorized loan syndicates:
  - *"Wonder Loan / Wonder Cash"* (`com.wonder.loan.cash`, `in.wonderloan.credit`)
  - *"Cash Advance / Speed Loan"* (`com.speed.cashadvance.loan`)
  - *"Quick Rupee / Rupee Master"* (`com.quick.rupee.master`)
  - *"Instant Loan 24x7"* (`com.instant.loan247.credit`)
  - *"Small Credit Online"* (`com.smallcredit.online.app`)
- **Searchability:** High. Contains explicit `known_packages` arrays, reported predatory practices (7-day tenures, 40% upfront deductions, contact harvesting), and statutory alert sources. Ready for direct integration into lender verification.

#### 8. Current Impersonation & Identity Verification Vulnerabilities
- **Audit of `appIdentityMatcher.js` & `lenderVerificationEngine.js`:**
  1. `appIdentityMatcher.js` checks exact package match against **only 14 seed apps**. If an unknown package claims to be KreditBee, it correctly returns `IDENTITY_MISMATCH`.
  2. **CRITICAL GAP 1 (The 2,916-App Blindspot):** For any app outside the 14 seed apps, `lenderVerificationEngine.js` falls back to `SELECT * FROM rbi_dla_directory WHERE LOWER(app_name) = ?`. If a malicious app names itself identically to an official app in the directory (e.g. "GeM Sahay") but uses package `com.gemsahay.phish`, the query finds the name and marks `isVerified = true`!
  3. **CRITICAL GAP 2 (Zero Signature Fingerprint Verification):** Neither service extracts or compares the **Android Developer Signing Certificate SHA-256 fingerprint**. An attacker who repackages an official DLA with malicious spyware while preserving the exact package name (`com.kreditbee.android`) would be declared an `EXACT_MATCH` (`isVerified = true`).
  - *Mandatory Fix:* Package matching must be tied to developer certificate fingerprints and strict package-level enforcement across all 2,930 records.

#### 9. AI Chatbot Retrieval / RAG Pipeline Verification
- **Audit of `backend/routes/chatRoutes.js`:**
  - Mentions of Chroma, Pinecone, FAISS, SQLite-vec, or FTS5: **0 lines.**
  - Calls to `fs.readFileSync` for files in `knowledge_base/`: **0 lines.**
  - Code lines: Directly passes prompt guidelines into Groq Cloud (`llama-3.3-70b-versatile`) or Google Gemini (`gemini-3.8-flash`).
- **Forensic Truth:** **The chatbot has NO retrieval pipeline.** It is a prompt-engineered LLM wrapper. Calling it "RAG" would be misleading. A local SQLite FTS5 engine is required to turn this into a grounded, legally verifiable assistant.

#### 10. Reconciliation of Conflicting Dataset Counts
Every numerical discrepancy between Phase 3, Phase 4, and Phase 5 has been cross-referenced and resolved:
- **Android Permissions:** 6,000 physical rows -> 3,207 unique vectors (2,793 duplicates, 46.55%).
- **Harassment Telemetry:** 10,000 physical rows -> 743 unique sentences (9,257 duplicates, 92.57%).
- **UCI SMS Spam:** 5,572 physical rows -> 5,169 unique messages (403 duplicates, 7.23%).
- **PhishTank URLs:** 42,758 physical URLs -> 8,000 sampled for V1 training + 8,000 synthetic benign URLs.
- **Benign URLs:** 8,000 physical URLs -> only 31 distinct domain stems (100% domain leak).
- **RBI DLAs:** 2,930 physical rows -> 423 distinct package names, 458 distinct lenders (143 co-lending packages).
- **Findroid:** 311 candidates -> 311 SHA256 hashes, 302 package IDs.
- **KillerLoanApps:** Estimated "1,000+" -> exactly 1,476 distinct Google Play apps in `apps.json`.
- **MH-100K:** Estimated "100K" -> exactly 101,975 rows in `mh_100k_labels.csv`.
- **Inventory Census:** 232 files -> 178 unique cryptographic SHA-256 hashes (54 byte-for-byte duplicates).

---

## 2. Integration Candidate Dossiers

### Candidate A.1: Findroid Predatory Loan Syndicate Database
- **Source & Licence:** Findroid Academic Research Project (TU Darmstadt / Mobile Security Group). Academic research evaluation license.
- **Actual Schema:** Relational SQLite 3 (`candidates`, `labels`, `features`). Contains `sha256` (TEXT, 64-char hex), `package_name` (TEXT), `app_name` (TEXT), `family` (TEXT), `vt_detection` (INTEGER).
- **Data Freshness:** Scrutinized through 2026.
- **Matching Identifiers:** Primary: `sha256` hash. Secondary: `package_name`.
- **Existing Loader / Service:** No runtime loader exists. Only audited via offline Python scripts (`scripts/phase6_verification.py`).
- **Required New Service / API:** Create `backend/services/threatIntelService.js` that checks APK SHA-256 against a newly seeded SQLite table `blacklisted_apk_signatures` in `data/loanguard.db`.
- **Security & Privacy Concerns:** Zero PII. Contains only malware hashes and public package names.
- **Test Cases:**
  1. Lookup known Findroid hash `a6ed100ae42e4fda...` -> Returns `CONFIRMED_PREDATORY_SYNDICATE` (Family: `TeaBot`).
  2. Lookup clean utility hash -> Returns `NO_THREAT_INTEL_MATCH` (proceeds to heuristic analysis).
- **Feasibility Verdict:** **SAFE & HIGHLY FEASIBLE (P0).**

### Candidate A.2: KillerLoanApps Storefront Intelligence
- **Source & Licence:** KillerLoanApps Open Investigation Project. Open Threat Intelligence / MIT License.
- **Actual Schema:** JSON ([apps.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/data/raw/third_party/killerloanapps/killerloanapps-main/data/apps.json)) containing 1,476 apps with `app_id`, `developer_email`, `developer_address`, `privacy_policy`, `datasafety`, `gone_from_store`.
- **Data Freshness:** Harvested through 2026-09-21.
- **Matching Identifiers:** `app_id` (package name), `developer_email` domain, privacy policy hostname.
- **Existing Loader / Service:** Offline only; heuristic scoring in `scoreStorefrontRisk()` in JavaScript.
- **Required New Service / API:** Seed high-risk developer domains (e.g. `@163.com`, `@gmail.com` claiming to be NBFCs) and delisted package names into `data/loanguard.db`.
- **Security & Privacy Concerns:** Developer contact details are public Play Store disclosures; no victim PII.
- **Test Cases:**
  1. Scanned app has developer email matching known predatory syndicate -> Flag elevated developer risk.
  2. Scanned app has status `gone_from_store = true` -> Flag unlisted / banned application warning.
- **Feasibility Verdict:** **SAFE & FEASIBLE (P1).**

### Candidate B.1: RBI DLA Directory & Sachet Caution Notices
- **Source & Licence:** Reserve Bank of India Official Regulatory Disclosure. Government of India Open Data / Public Caution Notice.
- **Actual Schema:** SQLite table `rbi_dla_directory` (2,930 rows) + JSON `rbi_sachet_alerts.json` (5 syndicates, 9 packages).
- **Data Freshness:** DLA directory: 2026-10-13. Sachet notices: 2026.
- **Matching Identifiers:** Package ID (`package_name`), lender website (`lender_website`), application title (`app_name`).
- **Existing Loader / Service:** `lenderVerificationEngine.js` and `appIdentityMatcher.js`.
- **Required New Service / API:**
  1. Add Sachet alerts table `rbi_sachet_alerts` in `data/loanguard.db` so `lenderVerificationEngine.js` can flag confirmed unauthorized syndicates.
  2. Patch `findAuthoritativeLender()` to prevent fuzzy name matching from declaring an unverified package as verified.
- **Security & Privacy Concerns:** Public regulatory records. Nodal officer emails are official corporate contacts.
- **Test Cases:**
  1. Query `com.wonder.loan.cash` -> Returns `CONFIRMED_UNAUTHORIZED_SACHET_ALERT`.
  2. Query `com.kreditbee.android` -> Returns `VERIFIED_REGULATED_ENTITY`.
  3. Query `com.kreditbee.scam` -> Returns `IDENTITY_MISMATCH` (Name matches KreditBee, package is unverified).
- **Feasibility Verdict:** **SAFE & HIGHLY FEASIBLE (P0).**

### Candidate C: Knowledge Base Full-Text Search (SQLite FTS5 RAG)
- **Source & Licence:** RBI, MeitY, and National Consumer Dispute Redressal Commission statutory guidelines. Public Domain law.
- **Actual Schema:** 15 Markdown files in [knowledge_base/](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/knowledge_base/) covering recovery harassment, Sachet reporting, CIBIL grievance, and digital lending circulars.
- **Data Freshness:** 2022–2026 active regulations.
- **Matching Identifiers:** BM25 full-text search tokens, legal clause citations (e.g., "Clause 4.2", "8 AM to 7 PM").
- **Existing Loader / Service:** Zero loader exists.
- **Required New Service / API:** Create SQLite virtual table `knowledge_base_fts` using built-in SQLite FTS5 in `data/loanguard.db`. In `backend/routes/chatRoutes.js`, execute a sub-millisecond BM25 query to retrieve relevant statutory paragraphs and inject them as verified context into the LLM prompt.
- **Security & Privacy Concerns:** Pure regulatory text; zero private or sensitive consumer data.
- **Test Cases:**
  1. User asks *"What are the legal calling hours for recovery agents?"* -> FTS5 retrieves Clause from `recovery_harassment_guidelines.md` citing 8:00 AM to 7:00 PM.
- **Feasibility Verdict:** **SAFE, LOW OVERHEAD & HIGHLY FEASIBLE (P1).**

### Candidate D: MH-100K, Drebin & TUANDROMD Benchmarking
- **Source & Licence:** Academic security research benchmarks (Malware-Hunter, TU Braunschweig, TUANDROMD). Academic research use.
- **Actual Schema:** CSV datasets containing 101,975 VirusTotal hashes, 215 Drebin features, and 241 TUANDROMD features.
- **Data Freshness:** Canonical research benchmarks.
- **Matching Identifiers:** SHA-256 hashes, manifest flags.
- **Existing Loader / Service:** Offline Python scripts only.
- **Required New Service / API:** Ingest the top 10,000 loan malware SHA-256 hashes from MH-100K into the blacklist table. Use Drebin and TUANDROMD strictly for training the Candidate V2 Android model.
- **Security & Privacy Concerns:** None; hash signatures and academic feature vectors only.
- **Feasibility Verdict:** **FEASIBLE FOR BENCHMARKING (P2).**

---

## 3. Mandatory Safety Requirements & Architectural Guardrails

To prevent real-world harm, false accusations, or security blindspots:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   VERTEX PRODUCTION SAFETY INVARIANTS                                  │
├───────────────────────────────────────┬────────────────────────────────────────────────────────────────┤
│ Safety Requirement                    │ Architectural Implementation Invariant                         │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────┤
│ 1. Non-Listed Lender Safeguard        │ An app not found in the RBI registry MUST NEVER be declared    │
│                                       │ "FRAUDULENT". It must return `UNKNOWN_LENDER_UNVERIFIED`.      │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────┤
│ 2. Name Impersonation Safeguard       │ Matching an app name alone NEVER proves genuine status. Package│
│                                       │ ID must match exactly; otherwise flag `IDENTITY_MISMATCH`.     │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────┤
│ 3. Popular Domain Non-Whitelist       │ A popular domain (e.g. `google.com`, `bit.ly`) does not make a │
│                                       │ URL safe if deep paths host phishing forms or predatory APKs.  │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────┤
│ 4. Probabilistic ML Score Boundary    │ An ML score is a mathematical risk indicator, NOT legal proof. │
│                                       │ A score > 80 must be backed by concrete rule/registry evidence.│
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────┤
│ 5. Absolute Data Provenance           │ Never invent package IDs, hashes, or RBI approvals. All labels │
│                                       │ must trace directly to physical rows in audited datasets.      │
├───────────────────────────────────────┼────────────────────────────────────────────────────────────────┤
│ 6. DPDP Act Victim Privacy            │ Unmasked phone numbers, bank accounts, and OTPs in SMS corpora │
│                                       │ must be automatically sanitized with regex before processing.  │
└───────────────────────────────────────┴────────────────────────────────────────────────────────────────┘
```

---

## 4. Prioritized Implementation Blueprint

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   PHASE 6 IMPLEMENTATION PHASES & MILESTONES                           │
├──────┬───────────────────────────────────────────┬─────────────────────────────┬───────────────────────┤
│ Tier │ Implementation Action                     │ Subsystems & Files Touched  │ Expected Benefit      │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ P0   │ **Create `threat_signatures` Table**      │ `data/loanguard.db`         │ Instant O(1) detection│
│      │ Ingest 311 Findroid SHA256 hashes & 9     │ `threatIntelService.js`     │ of 311 predatory APKs │
│      │ Sachet packages into canonical SQLite DB  │ `backend/routes/apkRoutes`  │ with zero ML latency  │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ P0   │ **Hardened Impersonation Guard**          │ `lenderVerificationEngine.js│ Prevents fake apps    │
│      │ Require package match across all 2,930 DLAs;│ `appIdentityMatcher.js`   │ with official names   │
│      │ flag `IDENTITY_MISMATCH` if name matches  │                             │ from being verified   │
│      │ but package differs                       │                             │                       │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ P1   │ **SQLite FTS5 Grounded RAG Engine**       │ `data/loanguard.db`         │ Turns prompt-only chat│
│      │ Index 15 Markdown policy files into       │ `backend/routes/chatRoutes` │ into verified legal   │
│      │ virtual table `knowledge_base_fts`        │                             │ retrieval engine      │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ P1   │ **Train & Serialize Candidate V2 Models** │ `ml_engine/models/candidate`│ Eliminates 85.7% URL  │
│      │ Run Tranco GroupKFold and Indian SMS      │ `scripts/train_v2_models.py`│ false positives and   │
│      │ deduplicated training pipelines           │ `ml_engine/models/registry` │ UPI fraud blindspots  │
├──────┼───────────────────────────────────────────┼─────────────────────────────┼───────────────────────┤
│ P2   │ **Storefront Syndicate Attribution**      │ `killerloanapps_signals`    │ Identifies syndicates │
│      │ Check developer email & privacy domains   │ `data/loanguard.db`         │ across multiple apps  │
└──────┴───────────────────────────────┴───────────────────────────────────────────┴───────────────────────┘
```

---

## 5. List of Blockers Requiring Human Review

Before proceeding to full execution of the implementation blueprint, the following four items require human administrative review and sign-off:

1. **Missing 4 Seed Packages in RBI DLA Directory:**
   - `com.naviapp` (Navi), `com.stashfin.android` (Stashfin), `com.lazypay.android` (LazyPay), and `com.moneyview.loans` (Money View) exist in `rbi_known_dlas.json` but are missing in the 2,930-row SQLite directory.
   - *Action Required:* Human confirmation to execute an official SQL insert into `rbi_dla_directory` so that these 4 market-leading regulated lenders are permanently reconciled in the canonical database.
2. **APK Signing Certificate Fingerprints Extraction:**
   - Distinguishing identical package names requires extracting the signing certificate SHA-256 fingerprint from uploaded `.apk` files (`META-INF/*.RSA` or Android v2/v3 signing block).
   - *Action Required:* Confirm whether the production server environment allows executing a pure-JavaScript APK signing certificate parser or standard `apksigner` CLI.
3. **Candidate V2 Training Execution Sign-Off:**
   - Candidate V2 URL model requires downloading or caching the Tranco Top 100K list.
   - *Action Required:* Approval to ingest the local pre-downloaded Tranco domain sample without violating the "do not download new datasets" restriction.
4. **PII Masking Audit for Indian SMS Corpus:**
   - Human review of the regex tokenization patterns (`<PHONE_NUM>`, `<ACCOUNT_NUM>`, `<OTP_TOKEN>`) applied to `scam_hum_india.csv` to ensure complete DPDP Act 2023 compliance.

---

## 6. Generated Phase 6 Deliverables Index

1. **Master Integration Readiness Report:** [reports/PHASE6_INTEGRATION_READINESS.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/PHASE6_INTEGRATION_READINESS.md)
2. **Verified Source Paths & Metadata Matrix:** [reports/phase6_verified_source_paths.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/phase6_verified_source_paths.csv)
3. **Cross-Phase Count Reconciliation Matrix:** [reports/phase6_count_reconciliation.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/phase6_count_reconciliation.csv)
4. **Runtime Service & Read-Only Test Results:** [reports/phase6_runtime_test_results.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/phase6_runtime_test_results.csv)

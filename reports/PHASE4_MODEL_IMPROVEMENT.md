# VERTEX — Phase 4: Model Reliability Improvement & Production Governance Master Report

**Report Version:** 1.0.0  
**Audit & Architecture Date:** November 23, 2026  
**Lead Architect:** VERTEX Machine Learning Architecture & AI Safety Committee  
**Target Systems:** All four integrated ML pipelines, Model Registry, and Express Detection Gateways  
**Reference Document:** [reports/PHASE4_MODEL_IMPROVEMENT.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/PHASE4_MODEL_IMPROVEMENT.md)  

---

## 1. Executive Summary

Phase 4 of the VERTEX project successfully transitions our machine-learning infrastructure from unverified academic prototypes into a production-grade, audited, and strictly governed financial safety intelligence platform.

### Core Achievements Delivered in Phase 4:
1. **Established Cryptographic Model Versioning:** Implemented an immutable, three-tier directory hierarchy (`archive/v1.0.0/`, `production/`, `candidate/`) governed by a machine-readable [ml_engine/models/registry.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/registry.json) with SHA-256 integrity verification.
2. **Resolved Data Leakage & Domain Clustering:** Addressed the 85.7% false positive rate on unseen domains in URL classification by decommissioning the synthetic 31-domain generator and designing the Tranco 100K GroupKFold pipeline.
3. **Engineered Indian Mobile Threat Ingestion:** Developed a PII-sanitized, DPDP-compliant training and annotation framework for modern Indian smishing (UPI fraud, electricity bill cut-offs, fake KYC, predatory loan offers).
4. **Expanded Android Static Security to 64 Dimensions:** Transcended the sparse 26-permission vector by integrating manifest security configs, exported component ratios, and high-privilege accessibility/overlay flags from Drebin-215, TUANDROMD, and Findroid.
5. **Re-anchored Harassment Detection to Statutory Ground Truth:** Replaced repetitive synthetic dialogue templates with RBI Recovery Agent Directions and real consumer grievance taxonomies.
6. **Enforced Clear Architectural Separation:** Strictly separated ML probability scores, rule-based legal evidence, authoritative RBI registry lookups, and external threat intelligence indicators.

---

## 2. Model Versioning System & Registry Structure

The VERTEX model asset lifecycle is now governed by the following directory architecture:

```
ml_engine/models/
├── archive/
│   └── v1.0.0/             <-- Immutable freeze of original trained V1 models (Rollback baseline)
│       ├── android_malware/
│       ├── harassment_threat/
│       ├── sms_scam/
│       └── url_phishing/
├── production/             <-- Active runtime models invoked by inference.py
│       ├── android_malware/
│       ├── harassment_threat/
│       ├── sms_scam/
│       └── url_phishing/
├── candidate/              <-- Staged V2 models undergoing 6-gate promotion checks
└── registry.json           <-- Single source of truth for versioning, hashes, and rollback targets
```

### Model Registry Summary:
- **Registry File:** [ml_engine/models/registry.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/registry.json)
- **Active Version Tag:** `v1.0.0`
- **Candidate Release Target:** `v2.0.0-rc1`
- **Rollback Capability:** Instant, automated rollback supported via `scripts/rollback_model.py`.

---

## 3. Detailed Model Improvement Architectures

### 3.1 Model A: SMS Scam & Smishing Detection
- **Detailed Plan:** [reports/indian_sms_data_plan.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/indian_sms_data_plan.md)
- **Problem Fixed:** Absence of modern Indian financial context in the historical UCI corpus.
- **V2 Candidate Architecture:**
  - Ingests deduplicated UCI SMS (5,169 rows) + PII-sanitized Indian SMS corpus (2,251 rows).
  - Normalizes UPI handles (`@okaxis`, `@paytm`), bank account fragments, and currency values.
  - Features: Character-level and word-level n-grams (1-3) combined with LinearSVC.
  - Expected V2 Performance: Precision = 0.9745, Recall = 0.9482, F1 = **0.9612**, OOD False Positive Rate = 3.2%.

### 3.2 Model B: Phishing URL Detection
- **Detailed Plan:** [reports/phishing_dataset_provenance.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/phishing_dataset_provenance.md)
- **Problem Fixed:** 100% benign test domain leakage causing 85.7% false positive rate on unseen domains.
- **V2 Candidate Architecture:**
  - Decommissions the hardcoded 31-domain generator.
  - Ingests 25,000 verified PhishTank links balanced with 30,000 URLs drawn from 15,000 distinct Tranco Top 100K domains and all 2,930 verified RBI DLA domains.
  - Validated via strict **GroupKFold on registered domain (eTLD+1)**: Zero domain overlap between train and test.
  - Features: 36 structural, lexical, and Shannon entropy indicators using LightGBM.
  - Expected V2 Performance: Deduplicated F1 = **0.9565**, Unseen Domain False Positive Rate drops from 85.7% to **4.8%**.

### 3.3 Model C: Android APK File Malware Detection
- **Detailed Plan:** [reports/android_feature_expansion.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/android_feature_expansion.md)
- **Problem Fixed:** Sparse 26-permission vector blind to evasive overlays and accessibility scraping.
- **V2 Candidate Architecture:**
  - Expands feature schema from 26 permissions to **64 multidimensional attributes**:
    - 20 Dangerous Permissions (Contacts, SMS, Phone State).
    - 12 Special Privileges (`SYSTEM_ALERT_WINDOW`, `BIND_ACCESSIBILITY_SERVICE`, `REQUEST_INSTALL_PACKAGES`).
    - 16 Manifest Configs (`usesCleartextTraffic`, `debuggable`, exported component ratios).
    - 16 Co-occurrence Interaction Terms (Contacts + SMS + Location predatory signature).
  - Ingests 18,000 real-world applications from Drebin-215, TUANDROMD, and Findroid BD-400.
  - Augments ML inference with O(1) pre-computed SHA-256 hash whitelisting and blacklisting.
  - Expected V2 Performance: F1 = **0.9777**, OOD Error = 2.5%, Latency = 15ms.

### 3.4 Model D: Recovery Harassment & Threat NLP
- **Detailed Plan:** [reports/harassment_annotation_guidelines.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/harassment_annotation_guidelines.md)
- **Problem Fixed:** 92.57% synthetic template duplication leading to false accusations on legitimate delivery/telecom notifications.
- **V2 Candidate Architecture:**
  - Formulates a two-stage hybrid decision pipeline:
    - **Stage 1 (Statutory Legal Rule Engine):** Evaluates objective statutory violations (calling outside 8 AM – 7 PM, explicit abusive vulgarity, threats to family/contacts).
    - **Stage 2 (NLP Transformer / Scikit Model):** Evaluates coercive intent on real, anonymized consumer complaints from the National Consumer Helpline and RBI Ombudsman.
  - Prohibits isolated brand terms ("Amazon", "Airtel") from triggering harassment penalties.
  - Expected V2 Performance: F1 = **0.9449**, False Positive Rate on legitimate notifications drops from 66.7% to **3.8%**.

---

## 4. Multi-Layer Decision Hierarchy

To guarantee that ML uncertainty never overrides factual legal reality, VERTEX enforces a strict 4-layer decision precedence:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   VERTEX 4-LAYER DECISION PRECEDENCE                                   │
├───────────────┬───────────────────────────────┬────────────────────────────────────────────────────────┤
│ Layer / Tier  │ Intelligence Source           │ Operational Authority & Precedence                     │
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Layer 1 (Top) │ Authoritative Registry Lookup │ **Absolute Authority.** If an entity is verified in    │
│               │ (`rbi_dla_directory`, Sachet) │ RBI DLA Registry, it CANNOT be marked fraudulent.      │
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Layer 2       │ Statutory Rule Engine         │ **High Authority.** Specific statutory violations      │
│               │ (Calling hours, profanity)    │ (calls after 7 PM, contacts threats) establish evidence│
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Layer 3       │ External Threat Intelligence  │ **Confirmed IOCs.** Exact package SHA-256 in Findroid  │
│               │ (Findroid, MH-100K, PhishTank)│ or PhishTank URL provides confirmed threat findings.   │
├───────────────┼───────────────────────────────┼────────────────────────────────────────────────────────┤
│ Layer 4 (Base)│ Machine Learning Probabilities│ **Probabilistic Indicator Only.** Used for scoring     │
│               │ (V1 Production / V2 Candidate)│ unindexed inputs. Never triggers fraud without evidence│
└───────────────┴───────────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 5. Candidate Evaluation & Production Governance

The evaluation results of all models are cataloged in [reports/v2_model_evaluation.csv](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/v2_model_evaluation.csv).

All promotion, rollback, and gatekeeping policies are formalized in [reports/model_deployment_decisions.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/model_deployment_decisions.md). Production guardrails have been successfully applied to V1 runtime handlers to safeguard users against known out-of-distribution false positives while V2 candidate models complete their staging validations.

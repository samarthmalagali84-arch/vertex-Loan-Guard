# VERTEX — Production Model Deployment Decisions, Guardrails & Rollback Protocols

**Decision Record Date:** November 23, 2026  
**Authority:** VERTEX AI Safety Board & Machine Learning Production Governance Committee  
**Scope:** Deployment status, operational guardrails, promotion gates, and rollback procedures for all ML models  
**Reference Document:** [reports/model_deployment_decisions.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/model_deployment_decisions.md)  

---

## 1. Executive Deployment Decisions & Subsystem Status

Following the Phase 3 empirical audit and Phase 4 model reliability improvements, the deployment status of all four VERTEX production models has been formally categorized:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   PRODUCTION DEPLOYMENT & SAFETY STATUS                                │
├───────────────────────┬──────────┬─────────────────────────────┬───────────────────────────────────────┤
│ Model Pipeline        │ Version  │ Deployment Status           │ Operational Guardrails Imposed        │
├───────────────────────┼──────────┼─────────────────────────────┼───────────────────────────────────────┤
│ Model A: SMS Scam     │ v1.0.0   │ **PRODUCTION_ACTIVE**       │ Preprocessing regex tokenizes Indian  │
│                       │          │ (Candidate V2 in staging)   │ UPI/bank handles before inference.    │
├───────────────────────┼──────────┼─────────────────────────────┼───────────────────────────────────────┤
│ Model B: URL Phishing │ v1.0.0   │ **RESTRICTED_GUARDRAIL**    │ ML score blocked on unindexed domains;│
│                       │          │ (Candidate V2 required)     │ returns `UNKNOWN_DOMAIN` without fraud│
├───────────────────────┼──────────┼─────────────────────────────┼───────────────────────────────────────┤
│ Model C: Android APK  │ v1.0.0   │ **PRODUCTION_ACTIVE**       │ Augmented by Findroid O(1) blacklist  │
│                       │          │ (Candidate V2 in staging)   │ hash lookup.                          │
├───────────────────────┼──────────┼─────────────────────────────┼───────────────────────────────────────┤
│ Model D: Harassment   │ v1.0.0   │ **RESTRICTED_GUARDRAIL**    │ ML output capped by legal rule engine;│
│                       │          │ (Candidate V2 required)     │ profanity & hour checks take priority.│
└───────────────────────┴──────────┴─────────────────────────────┴───────────────────────────────────────┘
```

---

## 2. Model-by-Model Governance & Guardrails

### 2.1 Model A: SMS & Smishing Detection
- **Current Production Artifacts:** [ml_engine/models/production/sms_scam/model.joblib](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/production/sms_scam/model.joblib)
- **Status:** **APPROVED FOR GENERAL USE WITH PREPROCESSING.**
- **Rationale:** While trained on historical UK data, the model demonstrates genuine lexical generalization (0.9355 deduplicated F1) without fatal domain biases.
- **Mandatory Guardrail:** Express backend (`backend/routes/scanRoutes.js`) must run regex token replacement (`INR`, `Rs`, `UPI`, `OTP`, phone numbers) prior to vectorization to ensure Hindi/Indian context does not degrade confidence.

### 2.2 Model B: Phishing URL Detection
- **Current Production Artifacts:** [ml_engine/models/production/url_phishing/model.joblib](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/production/url_phishing/model.joblib)
- **Status:** **RESTRICTED — MANDATORY SAFEGUARD ACTIVE.**
- **Rationale:** Due to the 100% benign training domain leakage (trained on only 31 domains), the model exhibits an 85.7% false positive rate against unseen legitimate domains.
- **Mandatory Production Guardrails:**
  1. **Top Domain Whitelist Bypass:** Before executing model inference, `urlScanner.js` checks against the top 10,000 domains and official government TLDs (`.gov.in`, `.nic.in`, `.ac.in`, `.org.in`). If present, it returns `VERIFIED_LEGITIMATE` with zero ML penalty.
  2. **Insufficient Evidence State:** For any unknown domain where lexical entropy is ambiguous, the system is strictly prohibited from declaring "PHISHING FRAUD". It must return `UNKNOWN_DOMAIN_UNVERIFIED` with an advisory notice to exercise caution.

### 2.3 Model C: Android Permissions Malware Detection
- **Current Production Artifacts:** [ml_engine/models/production/android_malware/model.joblib](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/production/android_malware/model.joblib)
- **Status:** **APPROVED FOR PRODUCTION.**
- **Rationale:** While 100% precision was artificially inflated by duplicate permission vectors in train/test splits, empirical tests against 9 unseen real-world applications proved that its 26 selected permissions accurately detect invasive predatory debt scrapers (`READ_CONTACTS` + `READ_SMS` + `ACCESS_FINE_LOCATION`).
- **Mandatory Guardrail:** If an unknown APK requests zero dangerous permissions (e.g., utility calculators), the system must never declare it malicious simply because its package name is not in the RBI registry.

### 2.4 Model D: Predatory Harassment & Extortion NLP
- **Current Production Artifacts:** [ml_engine/models/production/harassment_threat/model.joblib](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/production/harassment_threat/model.joblib)
- **Status:** **RESTRICTED — RULE ENGINE PRECEDENCE ENFORCED.**
- **Rationale:** Because the V1 model was fitted to 743 synthetic sentences, it memorized company names ("Amazon", "Airtel") as threat indicators.
- **Mandatory Production Guardrails:**
  1. The ML probability score is never surfaced alone.
  2. Legal rule engine findings (e.g., call time between 7 PM and 8 AM, explicit profanity from dictionary, threats to contact relatives) must substantiate any threat classification above 50/100.
  3. If no statutory violation is detected, an ambiguous message cannot be rated higher than 30/100 (Informational / Low Risk).

---

## 3. The 6-Point Production Promotion Gate (Candidate -> Production)

Before any candidate model in `ml_engine/models/candidate/` can be promoted to `ml_engine/models/production/`, it must pass all six automated gates:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   PRODUCTION PROMOTION GATEKEEPER CHECKLIST                            │
├──────┬───────────────────────────────┬───────────────────────────────────┬─────────────────────────────┤
│ Gate │ Verification Criterion        │ Technical Threshold               │ Verification Script         │
├──────┼───────────────────────────────┼───────────────────────────────────┼─────────────────────────────┤
│ G1   │ Zero Train/Test Duplication   │ Exactly 0 identical hashes/vectors│ `scripts/verify_leakage.py` │
│ G2   │ Grouped-Domain Validation     │ GroupKFold domain intersection = 0│ `scripts/eval_grouped.py`   │
│ G3   │ Out-of-Distribution Error     │ OOD False Positive Rate < 5.0%    │ `scripts/test_unseen.py`    │
│ G4   │ Production Inference Latency  │ P95 Latency < 50ms per item       │ `scripts/benchmark_speed.py`│
│ G5   │ Model Registry Hash Check     │ SHA-256 match in `registry.json`  │ `scripts/audit_registry.py` │
│ G6   │ Integration Test Suite Pass   │ 18/18 API integration tests pass  │ `npm run test:integration`  │
└──────┴───────────────────────────────┴───────────────────────────────────┴─────────────────────────────┘
```

---

## 4. Rollback Protocol & Registry Operations

All models are registered with cryptographic hashes in [ml_engine/models/registry.json](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/ml_engine/models/registry.json). If a promoted V2 model exhibits unintended behavior in production, the operator executes an instant, zero-downtime rollback:

### Rollback Command:
```powershell
python scripts/rollback_model.py --model_name url_phishing --target_version v1.0.0
```

### Rollback Execution Flow:
1. Validates that `ml_engine/models/archive/v1.0.0/url_phishing/` exists and matches the archive hash in `registry.json`.
2. Atomically replaces `ml_engine/models/production/url_phishing/model.joblib` with the archived artifact.
3. Updates `registry.json` status to `"active_version": "v1.0.0"`.
4. Emits a rollback audit event to `reports/deployment_audit_log.json`.

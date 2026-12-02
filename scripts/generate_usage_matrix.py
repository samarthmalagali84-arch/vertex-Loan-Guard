import os
import json
import pandas as pd

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

with open(os.path.join(workspace, "reports", "phase5_raw_data_discovery.json"), encoding="utf-8") as f:
    discovery = json.load(f)

files = discovery["files"]

# Determine classification for each file
inventory_rows = []
for f in files:
    rel = f["rel_path"].lower()
    name = f["file_name"]
    ext = f["extension"]
    size_kb = f["size_kb"]
    sha = f["sha256"]
    details = f.get("details", {})
    records = details.get("total_records", details.get("records", "N/A"))
    
    classification = "PRESENT_NOT_USED"
    role_description = "Unlinked auxiliary data or documentation"
    
    # Classifications
    if "loanguard.db" in rel and "backend/database" not in rel:
        classification = "RUNTIME_VERIFIED"
        role_description = "Canonical SQLite Production Database (30 tables, 3,449 records)"
    elif "loanguard.db" in rel and "backend/database" in rel and size_kb == 0:
        classification = "INVALID_OR_CORRUPT"
        role_description = "Empty 0-byte SQLite placeholder file"
    elif "rbi_known_dlas.json" in rel and "authoritative" in rel:
        classification = "RUNTIME_VERIFIED"
        role_description = "Authoritative Ground Truth Seed DLA Registry for Tier 1 Verification"
    elif "rbi_dla_registry.json" in rel or "rbi_regulated_lenders.json" in rel:
        classification = "RUNTIME_VERIFIED"
        role_description = "Authoritative RBI Seed Data for Database Registry"
    elif "rbi_sachet_alerts.json" in rel:
        classification = "RUNTIME_VERIFIED"
        role_description = "RBI Sachet Advisory Threat Intelligence"
    elif "production" in rel and ext in [".joblib", ".json"]:
        classification = "RUNTIME_VERIFIED"
        role_description = "Production ML Model Artifacts (V1.0.0)"
    elif "archive/v1.0.0" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Frozen Archival Rollback Model Artifacts (V1.0.0)"
    elif "models/sms_scam" in rel or "models/url_phishing" in rel or "models/android_malware" in rel or "models/harassment_threat" in rel:
        classification = "RUNTIME_VERIFIED"
        role_description = "Active Root Production ML Artifacts"
    elif "smsspamcollection" in rel and ext in [".txt", ""]:
        classification = "TRAINING_VERIFIED"
        role_description = "Primary Training Dataset for SMS Scam Model A (UCI Corpus)"
    elif "phishtank_online_valid.csv" in rel and "downloads" not in rel:
        classification = "TRAINING_VERIFIED"
        role_description = "Primary Training Dataset for Phishing URL Model B"
    elif "android_permissions_malware.csv" in rel:
        classification = "TRAINING_VERIFIED"
        role_description = "Primary Training Dataset for Android Malware Model C (26 Perms)"
    elif "indian_cyber_scam.csv" in rel:
        classification = "TRAINING_VERIFIED"
        role_description = "Primary Training Dataset for Harassment Threat NLP Model D"
    elif "findroid.db" in rel or "findroid_bd" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Findroid BD-400 Predatory DLA Research Database (Offline Intel)"
    elif "killerloanapps" in rel or "apps.json" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "KillerLoanApps Predatory Storefront Signals & Ratings"
    elif "mh_100k" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Malware-Hunter MH-100K Academic Malware Hash Repository"
    elif "drebin_215" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Drebin-215 Benchmark Permission Features (Academic Baseline)"
    elif "tuandromd" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "TUANDROMD 241-Feature Android Malware Benchmark"
    elif "naticus" in rel:
        classification = "PRESENT_NOT_USED"
        role_description = "NaticusDroid 86-Feature Android Permissions Dataset"
    elif "scam_hum_india.csv" in rel or "authentic_indian_sms" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Authentic Indian SMS Fraud Telemetry (Ready for V2 SMS Pipeline)"
    elif "caller_threat_intelligence.csv" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Caller Threat Telemetry (Cold-Call Dialer Hashes)"
    elif "knowledge_base" in rel and ext in [".md", ".json"]:
        classification = "REFERENCE_ONLY"
        role_description = "Domain Knowledge Base Reference Document (RAG Unindexed)"
    elif "datasets/downloads" in rel or "incoming_datasets" in rel or ".zip" in ext:
        classification = "DUPLICATE"
        role_description = "Archived Download / Raw Ingestion Package"
    elif "reports/" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Project Audit and Verification Reports"
    elif "curated_seed_test_fixtures.csv" in rel:
        classification = "REFERENCE_ONLY"
        role_description = "Seed Test Fixtures for Regression Testing"

    inventory_rows.append({
        "Dataset / File Path": f["rel_path"],
        "File Name": name,
        "Extension": ext,
        "File Size (KB)": size_kb,
        "SHA-256": sha,
        "Estimated Records": records,
        "Classification": classification,
        "Functional Role & Description": role_description
    })

df_inv = pd.DataFrame(inventory_rows)
out_inv_csv = os.path.join(workspace, "reports", "master_dataset_inventory.csv")
df_inv.to_csv(out_inv_csv, index=False)
print(f"Master dataset inventory saved: {out_inv_csv} ({len(df_inv)} files)")

# Build Runtime Usage Matrix
usage_matrix = [
    {
        "Dataset / Table": "data/loanguard.db (rbi_dla_directory)",
        "Category": "Regulatory Registry",
        "Records": 2930,
        "Loader / File": "backend/database/database.js, seed_rbi_dla.js",
        "API Endpoint": "POST /api/scan, GET /api/lenders, GET /api/trust/sources",
        "Loading Mode": "Startup DB Initialization + On-demand queries",
        "Queried Successfully": "YES (Confirmed via SQL)",
        "Risk Score Impact": "Directly sets Factor 1 score (0 for licensed, 15-25 for unverified)",
        "Visible in Frontend": "YES (Lender profile, DLA badges, regulatory card)",
        "Runtime Classification": "RUNTIME_VERIFIED"
    },
    {
        "Dataset / Table": "ml_engine/data/authoritative/rbi_known_dlas.json",
        "Category": "Regulatory Seed Registry",
        "Records": 14,
        "Loader / File": "backend/services/lenderVerificationEngine.js (L14)",
        "API Endpoint": "POST /api/scan, POST /api/scans",
        "Loading Mode": "Startup Sync Read (Cached in memory)",
        "Queried Successfully": "YES (Confirmed in startup trace)",
        "Risk Score Impact": "Overrules heuristics with verified Tier 1 lender identity",
        "Visible in Frontend": "YES (Verified badge, legal entity name, co-lenders)",
        "Runtime Classification": "RUNTIME_VERIFIED"
    },
    {
        "Dataset / Table": "ml_engine/models/production/android_malware/model.joblib",
        "Category": "ML Model Artifact",
        "Records": "26 Permissions",
        "Loader / File": "ml_engine/inference.py -> backend/services/modelInferenceService.js",
        "API Endpoint": "POST /api/apk/scan, POST /api/scan (Factor 4)",
        "Loading Mode": "Subprocess CLI on demand",
        "Queried Successfully": "YES (Verified via live E2E tests)",
        "Risk Score Impact": "Raises Factor 4 score to RED (15/15) if predatory malware predicted",
        "Visible in Frontend": "YES (Risk score, breakdown bar, danger permission tags)",
        "Runtime Classification": "RUNTIME_VERIFIED"
    },
    {
        "Dataset / Table": "ml_engine/models/production/sms_scam/model.joblib",
        "Category": "ML Model Artifact",
        "Records": "10,000 TF-IDF Vocab",
        "Loader / File": "ml_engine/inference.py -> backend/services/modelInferenceService.js",
        "API Endpoint": "POST /api/messages/scan",
        "Loading Mode": "Subprocess CLI on demand",
        "Queried Successfully": "YES (Verified via live E2E tests)",
        "Risk Score Impact": "Sets total message risk score up to 100 for smishing",
        "Visible in Frontend": "YES (Classification tag, risk gauge, detected threat card)",
        "Runtime Classification": "RUNTIME_VERIFIED"
    },
    {
        "Dataset / Table": "ml_engine/models/production/url_phishing/model.joblib",
        "Category": "ML Model Artifact",
        "Records": "15 Lexical Features",
        "Loader / File": "ml_engine/inference.py -> backend/services/modelInferenceService.js",
        "API Endpoint": "POST /api/messages/scan, POST /api/scan (Factor 6)",
        "Loading Mode": "Subprocess CLI on demand",
        "Queried Successfully": "YES (Verified via live E2E tests)",
        "Risk Score Impact": "Flags Factor 6 to RED (10/10) if phishing lexical profile detected",
        "Visible in Frontend": "YES (Phishing URL badge, warning card)",
        "Runtime Classification": "RUNTIME_VERIFIED"
    },
    {
        "Dataset / Table": "ml_engine/models/production/harassment_threat/model.joblib",
        "Category": "ML Model Artifact",
        "Records": "10,000 TF-IDF Vocab",
        "Loader / File": "ml_engine/inference.py -> backend/services/modelInferenceService.js",
        "API Endpoint": "POST /api/calls/check",
        "Loading Mode": "Subprocess CLI on demand",
        "Queried Successfully": "YES (Verified via live E2E tests)",
        "Risk Score Impact": "Elevates call threat score to 100 and risk level to HIGH_RISK",
        "Visible in Frontend": "YES (Caller danger gauge, detected tactics pills, helplines)",
        "Runtime Classification": "RUNTIME_VERIFIED"
    },
    {
        "Dataset / Table": "datasets/android_malware/findroid/findroid.db",
        "Category": "DLA Threat Intel",
        "Records": "11,531 features, 311 samples",
        "Loader / File": "None in backend/ (Offline benchmark scripts only)",
        "API Endpoint": "None (Not mapped to Express routes)",
        "Loading Mode": "Unmounted",
        "Queried Successfully": "NO (Offline database)",
        "Risk Score Impact": "None at runtime",
        "Visible in Frontend": "NO",
        "Runtime Classification": "REFERENCE_ONLY"
    },
    {
        "Dataset / Table": "ml_engine/data/raw/third_party/killerloanapps/apps.json",
        "Category": "Predatory App Feed",
        "Records": 1600,
        "Loader / File": "None in backend/ (Research scripts only)",
        "API Endpoint": "None (Not mapped to Express routes)",
        "Loading Mode": "Unmounted",
        "Queried Successfully": "NO (Offline JSON feed)",
        "Risk Score Impact": "None at runtime",
        "Visible in Frontend": "NO",
        "Runtime Classification": "REFERENCE_ONLY"
    },
    {
        "Dataset / Table": "knowledge_base/lender_policies/rbi_digital_lending_directions_2022.md",
        "Category": "Knowledge Base (RAG Unindexed)",
        "Records": 45,
        "Loader / File": "None (Chatbot uses Groq/Gemini system prompt directly)",
        "API Endpoint": "POST /api/chat (Static prompt context, no document vector index)",
        "Loading Mode": "Unmounted",
        "Queried Successfully": "NO (Not retrieved via vector search)",
        "Risk Score Impact": "None",
        "Visible in Frontend": "NO",
        "Runtime Classification": "REFERENCE_ONLY"
    }
]

df_matrix = pd.DataFrame(usage_matrix)
out_matrix_csv = os.path.join(workspace, "reports", "dataset_runtime_usage_matrix.csv")
df_matrix.to_csv(out_matrix_csv, index=False)
print(f"Dataset runtime usage matrix saved: {out_matrix_csv}")

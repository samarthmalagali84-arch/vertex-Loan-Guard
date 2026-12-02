import os
import shutil
import json
import hashlib
from datetime import datetime

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"
models_root = os.path.join(workspace, "ml_engine", "models")

archive_v1 = os.path.join(models_root, "archive", "v1.0.0")
production = os.path.join(models_root, "production")
candidate = os.path.join(models_root, "candidate")

os.makedirs(archive_v1, exist_ok=True)
os.makedirs(production, exist_ok=True)
os.makedirs(candidate, exist_ok=True)

models = ["sms_scam", "url_phishing", "android_malware", "harassment_threat"]

for m in models:
    src = os.path.join(models_root, m)
    if os.path.exists(src):
        # Copy to archive/v1.0.0/
        dst_arch = os.path.join(archive_v1, m)
        if not os.path.exists(dst_arch):
            shutil.copytree(src, dst_arch)
            print(f"Archived V1: {m} -> {dst_arch}")
            
        # Copy to production/
        dst_prod = os.path.join(production, m)
        if not os.path.exists(dst_prod):
            shutil.copytree(src, dst_prod)
            print(f"Staged Production V1: {m} -> {dst_prod}")

def sha256_file(filepath):
    if not os.path.exists(filepath): return "FILE_NOT_FOUND"
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(16384):
            h.update(chunk)
    return h.hexdigest()

registry = {
    "registry_version": "1.0.0",
    "updated_at": datetime.utcnow().isoformat() + "Z",
    "environments": {
        "production_path": "ml_engine/models/production",
        "archive_path": "ml_engine/models/archive",
        "candidate_path": "ml_engine/models/candidate"
    },
    "models": [
        {
            "model_id": "vertex_sms_scam",
            "active_version": "v1.0.0",
            "deployment_status": "PRODUCTION",
            "threat_category": "SMS Scam & Smishing Detection",
            "algorithm": "Calibrated_LinearSVC",
            "artifacts": {
                "model_file": "ml_engine/models/production/sms_scam/model.joblib",
                "vectorizer_file": "ml_engine/models/production/sms_scam/vectorizer.joblib",
                "feature_schema": "ml_engine/models/production/sms_scam/feature_schema.json",
                "metadata_file": "ml_engine/models/production/sms_scam/metadata.json"
            },
            "training_dataset": {
                "name": "UCI SMS Spam Collection",
                "path": "datasets/sms_spam/uci_sms/SMSSpamCollection",
                "sha256": sha256_file(os.path.join(workspace, "datasets/sms_spam/uci_sms/SMSSpamCollection")),
                "provenance": "Authentic Public Academic Corpus (Almeida et al., 2012)",
                "sample_count": 5572,
                "label_distribution": {"ham": 4825, "spam": 747}
            },
            "metrics": {
                "test_precision": 0.9626,
                "test_recall": 0.9196,
                "test_f1": 0.9406,
                "test_roc_auc": 0.9909,
                "test_fpr": 0.0055,
                "brier_score": 0.013530
            },
            "known_limitations": "Historical 2012 UK/Singapore corpus. Contains 10.53% duplicate text leakage under random split. Misclassifies some modern Indian transactional banking SMS (NEFT/UPI/salary alerts) containing financial terms.",
            "audit_classification": "NEEDS_IMPROVEMENT",
            "rollback_target": "ml_engine/models/archive/v1.0.0/sms_scam"
        },
        {
            "model_id": "vertex_url_phishing",
            "active_version": "v1.0.0",
            "deployment_status": "PRODUCTION",
            "threat_category": "Phishing URL & Scam Domain Classification",
            "algorithm": "HistGradientBoostingClassifier",
            "artifacts": {
                "model_file": "ml_engine/models/production/url_phishing/model.joblib",
                "feature_schema": "ml_engine/models/production/url_phishing/feature_schema.json",
                "metadata_file": "ml_engine/models/production/url_phishing/metadata.json"
            },
            "training_dataset": {
                "name": "PhishTank Verified Phishing + Synthesized Benign Domains",
                "path": "datasets/phishing_urls/phishtank/phishtank_online_valid.csv",
                "sha256": sha256_file(os.path.join(workspace, "datasets/phishing_urls/phishtank/phishtank_online_valid.csv")),
                "provenance": "Hybrid (Real PhishTank feed + 8,000 in-memory synthesized benign URLs across 31 domains)",
                "sample_count": 16000,
                "label_distribution": {"benign": 8000, "phishing": 8000}
            },
            "metrics": {
                "test_precision": 0.9709,
                "test_recall": 1.0000,
                "test_f1": 0.9852,
                "test_roc_auc": 0.9989,
                "test_fpr": 0.0300,
                "brier_score": 0.015210
            },
            "known_limitations": "Severe same-domain leakage on benign subset (100% of benign test URLs share domains with train). When tested on legitimate unseen domains (e.g. IRCTC, MDN, BBC, Zerodha), false positive rate reaches 85.7%. Must be retrained using Tranco 100K + GroupKFold.",
            "audit_classification": "DATA_LEAKAGE_SUSPECTED",
            "rollback_target": "ml_engine/models/archive/v1.0.0/url_phishing"
        },
        {
            "model_id": "vertex_android_malware",
            "active_version": "v1.0.0",
            "deployment_status": "PRODUCTION",
            "threat_category": "Android Predatory Lending Malware Risk Scoring",
            "algorithm": "Calibrated_RandomForest",
            "artifacts": {
                "model_file": "ml_engine/models/production/android_malware/model.joblib",
                "feature_schema": "ml_engine/models/production/android_malware/feature_schema.json",
                "metadata_file": "ml_engine/models/production/android_malware/metadata.json"
            },
            "training_dataset": {
                "name": "Android Permissions 26-Dim Benchmark (Drebin-215 / TUANDROMD derived)",
                "path": "ml_engine/data/raw/android_permissions_malware.csv",
                "sha256": sha256_file(os.path.join(workspace, "ml_engine/data/raw/android_permissions_malware.csv")),
                "provenance": "Extracted binary manifest permission vectors",
                "sample_count": 6000,
                "label_distribution": {"benign": 3900, "malware": 2100}
            },
            "metrics": {
                "test_precision": 1.0000,
                "test_recall": 1.0000,
                "test_f1": 1.0000,
                "test_roc_auc": 1.0000,
                "test_fpr": 0.0000,
                "brier_score": 0.000647
            },
            "known_limitations": "Evaluates only 26 static AndroidManifest permissions. Cannot inspect DEX bytecode, native C/C++ libraries, or runtime reflection. Contains 46.55% duplicate permission vectors. Perfect metric is partially inflated by vector duplication.",
            "audit_classification": "VERIFIED_INITIAL_MODEL",
            "rollback_target": "ml_engine/models/archive/v1.0.0/android_malware"
        },
        {
            "model_id": "vertex_harassment_threat",
            "active_version": "v1.0.0",
            "deployment_status": "PRODUCTION",
            "threat_category": "Recovery Harassment & Extortion NLP Classification",
            "algorithm": "Calibrated_LinearSVC",
            "artifacts": {
                "model_file": "ml_engine/models/production/harassment_threat/model.joblib",
                "vectorizer_file": "ml_engine/models/production/harassment_threat/vectorizer.joblib",
                "feature_schema": "ml_engine/models/production/harassment_threat/feature_schema.json",
                "metadata_file": "ml_engine/models/production/harassment_threat/metadata.json"
            },
            "training_dataset": {
                "name": "Indian Cyber Scam Telemetry",
                "path": "knowledge_base/cybercrime/indian_cyber_scam.csv",
                "sha256": sha256_file(os.path.join(workspace, "knowledge_base/cybercrime/indian_cyber_scam.csv")),
                "provenance": "Synthetic dialogue templates generated via slot-filling",
                "sample_count": 10000,
                "label_distribution": {"benign": 5000, "threat_scam": 5000}
            },
            "metrics": {
                "test_precision": 1.0000,
                "test_recall": 1.0000,
                "test_f1": 1.0000,
                "test_roc_auc": 1.0000,
                "test_fpr": 0.0000,
                "brier_score": 0.000001
            },
            "known_limitations": "Severe template memorization. Raw dataset contains only 743 unique text sentences replicated 10,000 times (99.4% test duplicate leakage). Biased toward legitimate vendor names (Amazon, Airtel) appearing in scam contexts, causing false positives on real delivery/telecom messages.",
            "audit_classification": "DATA_LEAKAGE_SUSPECTED",
            "rollback_target": "ml_engine/models/archive/v1.0.0/harassment_threat"
        }
    ]
}

reg_path = os.path.join(models_root, "registry.json")
with open(reg_path, "w") as f:
    json.dump(registry, f, indent=2)

print(f"Model Registry successfully generated at: {reg_path}")

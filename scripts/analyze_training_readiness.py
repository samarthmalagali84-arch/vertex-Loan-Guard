import pandas as pd
import sqlite3
import os
import json

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

stats = {}

# 1. UCI SMS Spam
print("Analyzing UCI SMS...")
p_uci = os.path.join(workspace, "datasets/sms_spam/uci_sms/SMSSpamCollection")
df_uci = pd.read_csv(p_uci, sep="\t", names=["label", "text"], header=None, encoding="utf-8", on_bad_lines="skip")
stats["uci_sms"] = {
    "total_samples": len(df_uci),
    "benign_samples": int((df_uci["label"] == "ham").sum()),
    "malicious_samples": int((df_uci["label"] == "spam").sum()),
    "missing_values": int(df_uci.isnull().sum().sum()),
    "duplicate_samples": int(df_uci.duplicated(subset=["text"]).sum()),
    "unique_samples": int(df_uci["text"].nunique()),
    "imbalance_ratio": f"{int((df_uci['label'] == 'ham').sum()) / max(1, int((df_uci['label'] == 'spam').sum())):.2f}:1",
    "features": "Raw text messages in English",
    "target_model": "LightGBM / Calibrated SGDClassifier with TF-IDF n-grams (1-3) & SMS length features"
}

# 2. PhishTank Phishing URLs
print("Analyzing PhishTank...")
p_pt = os.path.join(workspace, "datasets/phishing_urls/phishtank/phishtank_online_valid.csv")
df_pt = pd.read_csv(p_pt)
stats["phishtank"] = {
    "total_samples": len(df_pt),
    "benign_samples": 0, # PhishTank contains confirmed phishing URLs exclusively
    "malicious_samples": len(df_pt),
    "missing_values": int(df_pt[["phish_id", "url"]].isnull().sum().sum()),
    "duplicate_urls": int(df_pt.duplicated(subset=["url"]).sum()),
    "unique_urls": int(df_pt["url"].nunique()),
    "imbalance_ratio": "Single-class (malicious positive only; requires pairing with benign Tranco/Alexa top-10k domains)",
    "features": "Full phishing URL, target brand/entity, submission timestamp",
    "target_model": "Lexical URL Random Forest / Logistic Regression with character n-grams, domain entropy, TLD risk, and token embeddings"
}

# 3. Drebin-215 Android Malware
print("Analyzing Drebin-215...")
p_drebin = os.path.join(workspace, "datasets/android_malware/drebin/drebin_215_genuine_android_malware.csv")
df_drebin = pd.read_csv(p_drebin, low_memory=False)
stats["drebin_215"] = {
    "total_samples": len(df_drebin),
    "benign_samples": int((df_drebin["class"] == "B").sum()),
    "malicious_samples": int((df_drebin["class"] == "S").sum()),
    "missing_values": int(df_drebin.isnull().sum().sum()),
    "feature_count": df_drebin.shape[1] - 1,
    "duplicate_feature_vectors": int(df_drebin.duplicated().sum()),
    "unique_vectors": int(len(df_drebin.drop_duplicates())),
    "imbalance_ratio": f"{int((df_drebin['class'] == 'B').sum()) / max(1, int((df_drebin['class'] == 'S').sum())):.2f}:1 (63% Benign / 37% Malicious)",
    "features": "215 binary indicators (requested permissions, filtered intents, suspicious API calls, sensitive framework calls)",
    "target_model": "Calibrated ExtraTrees / XGBoost classifier with TreeSHAP feature attributions for Android APK permissions"
}

# 4. Findroid BD-400
print("Analyzing Findroid BD-400...")
p_findroid_db = os.path.join(workspace, "datasets/android_malware/findroid/findroid.db")
conn = sqlite3.connect(p_findroid_db)
c = conn.cursor()
tables = [t[0] for t in c.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
app_count = c.execute("SELECT count(*) FROM apps").fetchone()[0] if 'apps' in tables else 0
loan_count = 0
try:
    loan_count = c.execute("SELECT count(*) FROM apps WHERE is_loan = 1 OR category LIKE '%finance%'").fetchone()[0]
except:
    pass
conn.close()

p_findroid_csv = os.path.join(workspace, "datasets/android_malware/findroid/findroid_bd_v1.0.0_dataset.csv")
df_findroid = pd.read_csv(p_findroid_csv, low_memory=False)
stats["findroid_bd_400"] = {
    "total_apps": len(df_findroid),
    "sqlite_db_tables": tables,
    "sqlite_apps_count": app_count,
    "missing_values": int(df_findroid.isnull().sum().sum()),
    "duplicate_packages": int(df_findroid.duplicated(subset=["package_name"]).sum()) if "package_name" in df_findroid.columns else 0,
    "features": list(df_findroid.columns[:8]),
    "target_model": "Financial scam loan app classification, permission risk correlation, developer clustering"
}

# 5. TUANDROMD Permissions Dataset
print("Analyzing TUANDROMD...")
p_tuan = os.path.join(workspace, "ml_engine/data/raw/tuandromd_permissions/TUANDROMD.csv")
df_tuan = pd.read_csv(p_tuan)
target_col = "Label" if "Label" in df_tuan.columns else df_tuan.columns[-1]
stats["tuandromd"] = {
    "total_samples": len(df_tuan),
    "benign_samples": int((df_tuan[target_col] == 0).sum()) if 0 in df_tuan[target_col].values else int((df_tuan[target_col] == 'malware').sum() == 0),
    "malicious_samples": int((df_tuan[target_col] == 1).sum()) if 1 in df_tuan[target_col].values else int((df_tuan[target_col] == 'malware').sum()),
    "feature_count": df_tuan.shape[1] - 1,
    "missing_values": int(df_tuan.isnull().sum().sum()),
    "duplicate_samples": int(df_tuan.duplicated().sum()),
    "target_model": "Android manifest permission profile binary classifier"
}

# 6. Indian Cyber Scam & Recovery Harassment
print("Analyzing Indian Cyber Scam / Harassment...")
p_cyber = os.path.join(workspace, "knowledge_base/cybercrime/indian_cyber_scam.csv")
df_cyber = pd.read_csv(p_cyber)
stats["indian_cyber_scam"] = {
    "total_samples": len(df_cyber),
    "columns": list(df_cyber.columns),
    "missing_values": int(df_cyber.isnull().sum().sum()),
    "duplicate_samples": int(df_cyber.duplicated().sum()),
    "target_model": "Recovery Harassment & Predatory Extortion Multi-Class NLP Classifier"
}

print("\n--- RESULTS ---")
print(json.dumps(stats, indent=2))

with open(os.path.join(workspace, "reports", "dataset_training_readiness.json"), "w") as f:
    json.dump(stats, f, indent=2)

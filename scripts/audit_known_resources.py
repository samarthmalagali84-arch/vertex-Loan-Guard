import os
import json
import sqlite3
import hashlib
import pandas as pd

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

with open(os.path.join(workspace, "reports", "phase5_raw_data_discovery.json"), "r", encoding="utf-8") as f:
    discovery = json.load(f)

files = discovery["files"]

# Known targets to inspect specifically
TARGET_PATTERNS = {
    "UCI SMS Spam Collection": ["sms", "spam", "SMSSpamCollection"],
    "PhishTank Verified Feed": ["phishtank", "online-valid"],
    "Drebin-215 Genuine Malware": ["drebin", "drebin_215"],
    "TUANDROMD Android Malware": ["tuandromd"],
    "Findroid Database / BD-400": ["findroid"],
    "KillerLoanApps Intelligence": ["killer", "killerloan"],
    "Malware-Hunter MH-100K": ["malware_hunter", "mh_100k", "hunter"],
    "Android Permissions Malware": ["android_permissions", "permissions_malware"],
    "Indian Cyber Scam Telemetry": ["indian_cyber_scam", "cyber_scam"],
    "Caller Threat Intelligence": ["caller", "calls", "call_threat"],
    "RBI Known DLAs / Directory": ["rbi_known_dlas", "dla", "digital_lending_app"],
    "RBI NBFC Master Registry": ["nbfc", "rbi_nbfc", "regulated_entities"],
    "RBI Sachet Alerts": ["sachet"],
    "RBI Digital Lending Directions": ["directions", "notification", "12848", "digital_lending_directions"],
    "Recovery Harassment Guidelines": ["harassment", "recovery_guidelines", "fair_practices"],
    "Lender Policies & Grievance": ["lender_policies", "grievance", "lender"]
}

findings = {}

for target_name, keywords in TARGET_PATTERNS.items():
    matches = []
    for file_info in files:
        p = file_info["rel_path"].lower()
        if any(k.lower() in p for k in keywords):
            matches.append(file_info)
    findings[target_name] = matches

print("="*80)
print("AUDIT OF SPECIFIC KNOWN THREAT & REGULATORY DATASETS")
print("="*80)

for target_name, matches in findings.items():
    print(f"\nResource: {target_name}")
    if not matches:
        print("  Status: NOT FOUND ON DISK (File or resource absent from workspace)")
    else:
        print(f"  Found {len(matches)} matching file(s):")
        for m in matches:
            print(f"    - Path: {m['rel_path']} ({m['size_kb']} KB, SHA-256: {m['sha256'][:16]}...)")
            details = m.get("details", {})
            if details.get("type") == "sqlite":
                tables = details.get("tables", {})
                print(f"      SQLite DB with {len(tables)} tables: {list(tables.keys())}")
                for t, t_info in tables.items():
                    print(f"        Table `{t}`: {t_info['rows']} rows, cols: {t_info['cols'][:6]}...")
            elif "records" in details:
                print(f"      Records: {details['records']}, Columns: {details.get('cols', [])[:6]}")

# Also audit Canonical Database data/loanguard.db
db_path = os.path.join(workspace, "data", "loanguard.db")
print("\n" + "="*80)
print("AUDITING CANONICAL SQLITE DATABASE: data/loanguard.db")
print("="*80)
if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = [r[0] for r in cur.fetchall() if not r[0].startswith("sqlite_")]
    print(f"Total Tables in data/loanguard.db: {len(tables)}")
    total_db_records = 0
    table_stats = []
    for t in tables:
        try:
            cur.execute(f"SELECT COUNT(*) FROM `{t}`")
            cnt = cur.fetchone()[0]
            total_db_records += cnt
            cur.execute(f"PRAGMA table_info(`{t}`)")
            cols = [c[1] for c in cur.fetchall()]
            table_stats.append({"table": t, "rows": cnt, "cols": cols})
            print(f"  - `{t}`: {cnt} rows, cols: {cols}")
        except Exception as e:
            print(f"  - `{t}`: ERROR ({e})")
    conn.close()
    print(f"\nTotal Records across all tables in loanguard.db: {total_db_records}")

out_audit_json = os.path.join(workspace, "reports", "phase5_known_resources_audit.json")
with open(out_audit_json, "w", encoding="utf-8") as f:
    json.dump({
        "known_resources": findings,
        "loanguard_db_tables": table_stats if os.path.exists(db_path) else []
    }, f, indent=2)

print(f"\nSaved known resources audit to: {out_audit_json}")

import os
import re
import json

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

code_dirs = ["backend", "ml_engine", "src", "scripts"]

def get_code_files():
    code_files = []
    for cd in code_dirs:
        dp = os.path.join(workspace, cd)
        if not os.path.exists(dp): continue
        for root, dirs, files in os.walk(dp):
            if any(ex in root for ex in [".git", "node_modules", ".venv", "__pycache__"]): continue
            for f in files:
                if f.endswith((".js", ".ts", ".tsx", ".py", ".sql")):
                    code_files.append(os.path.join(root, f))
    return code_files

code_files = get_code_files()
print(f"Total source code files to inspect: {len(code_files)}")

# Targets to trace
dataset_targets = [
    # 1. RBI & Regulatory
    {"name": "RBI DLA Directory (SQLite Table)", "key": "rbi_dla_directory", "category": "Regulatory Registry"},
    {"name": "RBI Known DLAs JSON", "key": "rbi_known_dlas.json", "category": "Regulatory Seed Registry"},
    {"name": "RBI Regulated Lenders JSON", "key": "rbi_regulated_lenders.json", "category": "Regulatory Directory"},
    {"name": "RBI Sachet Alerts", "key": "rbi_sachet_alerts.json", "category": "Advisory Intelligence"},
    {"name": "RBI Directions 2022 Markdown", "key": "rbi_digital_lending_directions_2022.md", "category": "Policy Guidelines"},
    {"name": "Recovery Harassment Guidelines", "key": "recovery_harassment_guidelines.md", "category": "Consumer Protection"},
    
    # 2. Third-Party Threat Intel
    {"name": "Findroid Database (findroid.db)", "key": "findroid.db", "category": "DLA Malware DB"},
    {"name": "Findroid BD-400 CSV", "key": "findroid_bd_400.csv", "category": "DLA Malware Dataset"},
    {"name": "KillerLoanApps apps.json", "key": "apps.json", "category": "Predatory App Feed"},
    {"name": "KillerLoanApps signals CSV", "key": "killerloanapps_storefront_signals.csv", "category": "Storefront Signals"},
    {"name": "Malware-Hunter MH-100K", "key": "mh_100k_labels.csv", "category": "Android Malware Hashes"},
    {"name": "Drebin-215 Benchmark", "key": "drebin_215_genuine_android_malware.csv", "category": "Android Benchmark"},
    {"name": "TUANDROMD Benchmark", "key": "TUANDROMD.csv", "category": "Android Benchmark"},
    {"name": "NaticusDroid Benchmark", "key": "naticusdroid_genuine_android_permissions.csv", "category": "Android Benchmark"},
    
    # 3. Model Training Datasets
    {"name": "UCI SMS Spam Collection", "key": "SMSSpamCollection", "category": "Model Training (SMS)"},
    {"name": "PhishTank CSV", "key": "phishtank_online_valid.csv", "category": "Model Training (URL)"},
    {"name": "Android Permissions Malware CSV", "key": "android_permissions_malware.csv", "category": "Model Training (APK)"},
    {"name": "Indian Cyber Scam Telemetry", "key": "indian_cyber_scam.csv", "category": "Model Training (NLP)"},
    {"name": "Authentic Indian SMS Corpus", "key": "authentic_indian_sms_corpus.csv", "category": "Indian SMS Corpus"},
    {"name": "Scam Hum India SMS", "key": "scam_hum_india.csv", "category": "Indian SMS Corpus"},
    {"name": "Caller Threat Intelligence CSV", "key": "caller_threat_intelligence.csv", "category": "Caller Intelligence"},

    # 4. Canonical Database Tables
    {"name": "loanguard.db: scans", "key": "scans", "category": "Runtime Storage"},
    {"name": "loanguard.db: scan_evidence", "key": "scan_evidence", "category": "Runtime Storage"},
    {"name": "loanguard.db: message_scans", "key": "message_scans", "category": "Runtime Storage"},
    {"name": "loanguard.db: apk_scans", "key": "apk_scans", "category": "Runtime Storage"},
    {"name": "loanguard.db: call_scans", "key": "call_scans", "category": "Runtime Storage"},
    {"name": "loanguard.db: users", "key": "users", "category": "Authentication"},
    {"name": "loanguard.db: student_loan_applications", "key": "student_loan_applications", "category": "Application Form"},
    {"name": "loanguard.db: user_reports", "key": "user_reports", "category": "Community Reports"}
]

usage_traces = []

for target in dataset_targets:
    target_key = target["key"]
    found_in = []
    for fpath in code_files:
        try:
            with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
            if target_key.lower() in content.lower():
                rel = os.path.relpath(fpath, workspace).replace("\\", "/")
                # Check lines
                matching_lines = []
                for idx, line in enumerate(content.splitlines()):
                    if target_key.lower() in line.lower():
                        matching_lines.append(f"L{idx+1}: {line.strip()[:100]}")
                found_in.append({
                    "file": rel,
                    "matches_count": len(matching_lines),
                    "snippets": matching_lines[:3]
                })
        except Exception as e:
            pass
            
    usage_traces.append({
        "target": target["name"],
        "key": target_key,
        "category": target["category"],
        "references_count": len(found_in),
        "found_in_files": found_in
    })

print("="*80)
print("RUNTIME USAGE TRACE MATRIX")
print("="*80)

for trace in usage_traces:
    print(f"\nResource: {trace['target']} (Key: '{trace['key']}')")
    print(f"  Category: {trace['category']}")
    print(f"  Referencing Files: {trace['references_count']}")
    if trace['references_count'] == 0:
        print("  --> UNUSED AT RUNTIME (No code references found)")
    else:
        for f in trace['found_in_files'][:5]:
            print(f"    - {f['file']} ({f['matches_count']} refs)")
            for s in f['snippets'][:2]:
                print(f"        {s}")

out_trace_json = os.path.join(workspace, "reports", "phase5_runtime_usage_trace.json")
with open(out_trace_json, "w", encoding="utf-8") as f:
    json.dump(usage_traces, f, indent=2)

print(f"\nSaved runtime usage traces to: {out_trace_json}")

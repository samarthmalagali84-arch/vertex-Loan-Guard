import os
import sys
import json
import sqlite3
import csv
import glob

# Collect actual application code files
code_files = []
for target_dir in ["backend", "src", "scripts"]:
    if os.path.exists(target_dir):
        for root, dirs, files in os.walk(target_dir):
            if any(x in root for x in ["node_modules", ".next"]):
                continue
            for f in files:
                if f.endswith((".js", ".ts", ".py", ".sql")):
                    code_files.append(os.path.join(root, f))
for f in os.listdir("."):
    if f.endswith((".js", ".py")):
        code_files.append(f)
if os.path.exists("ml_engine"):
    for f in os.listdir("ml_engine"):
        if f.endswith(".py"):
            code_files.append(os.path.join("ml_engine", f))

code_contents = {}
for cf in code_files:
    try:
        with open(cf, "r", encoding="utf-8", errors="ignore") as f:
            code_contents[cf] = f.read()
    except Exception:
        pass

# --- 6. FINDROID O(1) HASH LOOKUP IMPLEMENTATION ---
print("\n--- POINT 6: FINDROID HASH LOOKUP IMPLEMENTATION CHECK ---")
findroid_refs = [cf for cf, content in code_contents.items() if "findroid" in content.lower()]
print(f"Code files mentioning 'findroid': {findroid_refs}")

# Check apkRoutes.js and apkParser.js
for target in ["backend/routes/apkRoutes.js", "backend/services/apkParser.js", "backend/routes/scanRoutes.js"]:
    if os.path.exists(target):
        with open(target, "r", encoding="utf-8") as f:
            c = f.read()
            has_sha = "sha256" in c.lower()
            has_findroid = "findroid" in c.lower()
            has_hash_db = "hash" in c.lower() and ("findroid" in c.lower() or "sqlite" in c.lower() or "lookup" in c.lower())
            print(f"  {target}: mentions sha256={has_sha}, mentions findroid={has_findroid}, implements hash DB lookup={has_hash_db}")

# Check if findroid hashes are available in findroid.db
fdb = "datasets/android_malware/findroid/findroid.db"
conn = sqlite3.connect(fdb)
cur = conn.cursor()
cur.execute("SELECT COUNT(sha256), COUNT(DISTINCT sha256) FROM candidates WHERE sha256 IS NOT NULL AND length(sha256)=64;")
valid_sha, dist_sha = cur.fetchone()
print(f"Findroid candidates table has {valid_sha} valid 64-char SHA256 hashes ({dist_sha} distinct)!")
conn.close()

# --- 7. RBI SACHET ALERTS SEARCHABILITY ---
print("\n--- POINT 7: RBI SACHET ALERTS SEARCHABILITY ---")
sachet_files = [
    "ml_engine/data/authoritative/rbi_sachet_alerts.json",
    "knowledge_base/rbi/rbi_sachet_alerts.json",
    "ml_engine/data/processed/regulatory_advisories/official_rbi_sachet_advisories.json"
]
for sf in sachet_files:
    if os.path.exists(sf):
        try:
            with open(sf, "r", encoding="utf-8") as f:
                data = json.load(f)
                print(f"  {sf}: Valid JSON! Type={type(data)}, items={len(data)}")
                if isinstance(data, list) and len(data) > 0:
                    print(f"    Item 0 keys: {list(data[0].keys())}")
                    print(f"    Item 0 sample: {data[0]}")
                elif isinstance(data, dict):
                    print(f"    Dict keys: {list(data.keys())}")
        except Exception as e:
            print(f"  {sf}: FAILED to parse JSON: {e}")
    else:
        print(f"  {sf}: NOT FOUND")

sachet_code_refs = [cf for cf, content in code_contents.items() if "sachet" in content.lower()]
print(f"Code files mentioning 'sachet': {sachet_code_refs}")

# --- 8. RBI REGISTRY IMPERSONATION MATCHING ---
print("\n--- POINT 8: RBI REGISTRY IMPERSONATION MATCHING ---")
matcher_files = ["backend/services/lenderVerificationEngine.js", "backend/services/appIdentityMatcher.js"]
for mf in matcher_files:
    if os.path.exists(mf):
        with open(mf, "r", encoding="utf-8") as f:
            code = f.read()
            print(f"  {mf}:")
            print(f"    Checks certificate signature: {'cert' in code.lower() or 'signature' in code.lower()}")
            print(f"    Checks developer key: {'developer' in code.lower()}")
            print(f"    Package exact match: {'package_name' in code or 'packageId' in code}")
            print(f"    Fuzzy app name match: {'fuzzy' in code.lower() or 'levenshtein' in code.lower() or 'similarity' in code.lower() or 'trigram' in code.lower()}")

# Inspect appIdentityMatcher.js specifically to see how it matches
aim_path = "backend/services/appIdentityMatcher.js"
if os.path.exists(aim_path):
    with open(aim_path, "r", encoding="utf-8") as f:
        print("\n=== AppIdentityMatcher.js Inspection ===")
        lines = f.readlines()
        for i, line in enumerate(lines[:50]):
            print(f"{i+1}: {line.rstrip()}")

# --- 9. CHATBOT RETRIEVAL / RAG PIPELINE CHECK ---
print("\n--- POINT 9: CHATBOT RETRIEVAL / RAG CHECK ---")
chat_file = "backend/routes/chatRoutes.js"
if os.path.exists(chat_file):
    with open(chat_file, "r", encoding="utf-8") as f:
        ccode = f.read()
        print(f"  {chat_file}:")
        print(f"    Mentions chroma / pinecone / faiss / fts / sqlite vec: {any(x in ccode.lower() for x in ['chroma', 'pinecone', 'faiss', 'fts5', 'sqlite-vec', 'embedding', 'vector'])}")
        print(f"    Mentions readFileSync of knowledge_base: {'knowledge_base' in ccode}")
        print(f"    Mentions groq / gemini: {'groq' in ccode.lower()} / {'gemini' in ccode.lower()}")

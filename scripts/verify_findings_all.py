import os
import sys
import json
import sqlite3
import csv
import glob

print("============================================================")
print("VERTEX PHASE 6 — FULL 10-POINT FORENSIC VERIFICATION")
print("============================================================")

# --- 1. FINDROID RECORD RECONCILIATION ---
print("\n--- POINT 1: FINDROID RECORD RECONCILIATION ---")
findroid_db = "datasets/android_malware/findroid/findroid.db"
conn = sqlite3.connect(findroid_db)
cur = conn.cursor()

cur.execute("SELECT COUNT(*), COUNT(DISTINCT sha256), COUNT(DISTINCT package_name), COUNT(DISTINCT app_name) FROM candidates;")
c_total, c_sha, c_pkg, c_app = cur.fetchone()
print(f"Candidates table: total={c_total}, distinct_sha={c_sha}, distinct_pkg={c_pkg}, distinct_app={c_app}")

cur.execute("SELECT COUNT(*), COUNT(DISTINCT sha256), COUNT(DISTINCT package_name) FROM samples;")
s_total, s_sha, s_pkg = cur.fetchone()
print(f"Samples table: total={s_total}, distinct_sha={s_sha}, distinct_pkg={s_pkg}")

cur.execute("SELECT COUNT(*), COUNT(DISTINCT sha256), COUNT(DISTINCT family) FROM labels;")
l_total, l_sha, l_fam = cur.fetchone()
print(f"Labels table: total={l_total}, distinct_sha={l_sha}, distinct_family={l_fam}")

cur.execute("SELECT COUNT(*), COUNT(DISTINCT feature_name), COUNT(DISTINCT sha256) FROM features;")
f_total, f_names, f_sha = cur.fetchone()
print(f"Features table: total={f_total}, distinct_feature_names={f_names}, distinct_sha={f_sha}")

# Check sample package names and hashes
cur.execute("SELECT sha256, package_name, app_name FROM candidates LIMIT 5;")
print("Sample candidates:")
for r in cur.fetchall():
    print(f"  SHA: {r[0][:16]}... | PKG: {r[1]} | APP: {r[2]}")

cur.execute("SELECT DISTINCT family, COUNT(*) FROM labels GROUP BY family;")
print("Families in labels:")
for r in cur.fetchall():
    print(f"  Family: {r[0]} -> {r[1]} apps")

conn.close()

# --- 2. RBI DLA COUNTS RECONCILIATION ---
print("\n--- POINT 2: RBI DLA COUNTS RECONCILIATION ---")
canon_db = "data/loanguard.db"
conn = sqlite3.connect(canon_db)
cur = conn.cursor()
cur.execute("SELECT COUNT(*), COUNT(DISTINCT package_name), COUNT(DISTINCT app_name), COUNT(DISTINCT lender_name), COUNT(DISTINCT store_url) FROM rbi_dla_directory;")
dla_total, dla_pkg, dla_app, dla_lender, dla_url = cur.fetchone()
print(f"rbi_dla_directory in {canon_db}:")
print(f"  Total rows: {dla_total}")
print(f"  Distinct package_name: {dla_pkg} (non-null: {cur.execute('SELECT COUNT(package_name) FROM rbi_dla_directory WHERE package_name IS NOT NULL AND package_name != \"\";').fetchone()[0]})")
print(f"  Distinct app_name: {dla_app}")
print(f"  Distinct lender_name: {dla_lender}")
print(f"  Platforms: {cur.execute('SELECT platform, COUNT(*) FROM rbi_dla_directory GROUP BY platform;').fetchall()}")
print(f"  Entity types: {cur.execute('SELECT entity_type, COUNT(*) FROM rbi_dla_directory GROUP BY entity_type;').fetchall()}")

# Check JSON copies
json_files = {
    "knowledge_base/rbi/rbi_dla_registry.json": "kb_dla",
    "ml_engine/data/authoritative/rbi_dla_registry.json": "authoritative_dla",
    ".bak_priority_fixes/rbi_known_dlas.json": "seed_14_dlas"
}
for jf, desc in json_files.items():
    if os.path.exists(jf):
        with open(jf, 'r', encoding='utf-8') as f:
            content = json.load(f)
            if isinstance(content, list):
                print(f"  {jf}: list of {len(content)} records ({desc})")
                # count distinct packages in list
                pkgs = set(x.get('package_name') or x.get('packageId') for x in content if isinstance(x, dict))
                print(f"    Distinct package names: {len(pkgs)}")
            elif isinstance(content, dict):
                print(f"  {jf}: dict with keys: {list(content.keys())} ({desc})")

conn.close()

# --- 3. NBFC MASTER REGISTRY VERIFICATION ---
print("\n--- POINT 3: NBFC MASTER REGISTRY IN CANONICAL DB ---")
conn = sqlite3.connect(canon_db)
cur = conn.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
all_tables = [r[0] for r in cur.fetchall()]
print(f"All 30 tables in canonical DB: {all_tables}")

# Check if there is any dedicated nbfc table
nbfc_matching = [t for t in all_tables if any(k in t.lower() for k in ['nbfc', 'registry', 'master', 'lender'])]
print(f"Tables with nbfc/registry/master/lender in name: {nbfc_matching}")
for t in nbfc_matching:
    cur.execute(f"SELECT COUNT(*) FROM {t};")
    print(f"  Table '{t}' has {cur.fetchone()[0]} rows")

# Check source & update date in rbi_dla_directory
cur.execute("SELECT DISTINCT source, source_type, imported_at FROM rbi_dla_directory LIMIT 5;")
print("  Sources in rbi_dla_directory:")
for r in cur.fetchall():
    print(f"    source: {r[0]} | type: {r[1]} | imported_at: {r[2]}")

# Check min/max imported_at
cur.execute("SELECT MIN(imported_at), MAX(imported_at) FROM rbi_dla_directory;")
print(f"  imported_at range: {cur.fetchone()}")

# Check knowledge_base/rbi/ files
for f in os.listdir("knowledge_base/rbi"):
    p = os.path.join("knowledge_base/rbi", f)
    print(f"  File in knowledge_base/rbi/: {f} ({os.path.getsize(p)} bytes)")

conn.close()

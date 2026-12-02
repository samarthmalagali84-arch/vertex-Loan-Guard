import os
import sys
import json
import sqlite3
import csv
import re
import hashlib

print("="*60)
print("VERTEX PHASE 6 — FORENSIC VERIFICATION SCRIPT")
print("="*60)

# 1. FINDROID DATABASE RECONCILIATION
print("\n--- 1. FINDROID DB RECONCILIATION ---")
findroid_db_path = "datasets/android_malware/findroid/findroid.db"
if os.path.exists(findroid_db_path):
    conn = sqlite3.connect(findroid_db_path)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = [r[0] for r in cur.fetchall()]
    print(f"Findroid DB Tables ({len(tables)}):", tables)
    for t in tables:
        cur.execute(f"PRAGMA table_info({t});")
        cols = [c[1] for c in cur.fetchall()]
        cur.execute(f"SELECT COUNT(*) FROM {t};")
        row_cnt = cur.fetchone()[0]
        print(f"  Table '{t}': {row_cnt} rows, cols: {cols[:8]} (total {len(cols)})")
        # Check if hash or package columns exist
        sample = None
        if row_cnt > 0:
            cur.execute(f"SELECT * FROM {t} LIMIT 1;")
            sample = cur.fetchone()
        for col_name in ['package_name', 'pkg', 'sha256', 'hash', 'app_name', 'name', 'md5']:
            matching = [c for c in cols if col_name in c.lower()]
            if matching:
                print(f"    -> Table '{t}' has matching col(s): {matching}")
    conn.close()
else:
    print(f"Findroid DB not found at {findroid_db_path}")

# Check Findroid CSVs
for f in os.listdir("datasets/android_malware/findroid/"):
    p = os.path.join("datasets/android_malware/findroid/", f)
    if f.endswith('.csv'):
        with open(p, 'r', encoding='utf-8', errors='ignore') as csvfile:
            reader = csv.reader(csvfile)
            header = next(reader, None)
            cnt = sum(1 for _ in reader)
            print(f"  CSV: {f} -> {cnt} rows, cols ({len(header) if header else 0}): {header[:6] if header else None}")

# 2. RBI DLA COUNTS RECONCILIATION
print("\n--- 2. RBI DLA COUNTS RECONCILIATION ---")
# Check SQLite canonical DB
canon_db = "data/loanguard.db"
if os.path.exists(canon_db):
    conn = sqlite3.connect(canon_db)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    canon_tables = [r[0] for r in cur.fetchall()]
    print(f"Canonical DB tables ({len(canon_tables)})")
    if 'rbi_dla_directory' in canon_tables:
        cur.execute("SELECT COUNT(*) FROM rbi_dla_directory;")
        total_dla = cur.fetchone()[0]
        cur.execute("SELECT COUNT(DISTINCT package_name) FROM rbi_dla_directory WHERE package_name IS NOT NULL AND package_name != '';")
        dist_pkg = cur.fetchone()[0]
        cur.execute("SELECT COUNT(DISTINCT app_name) FROM rbi_dla_directory WHERE app_name IS NOT NULL;")
        dist_app = cur.fetchone()[0]
        cur.execute("SELECT COUNT(DISTINCT nbfc_name) FROM rbi_dla_directory WHERE nbfc_name IS NOT NULL;")
        dist_nbfc = cur.fetchone()[0]
        print(f"  rbi_dla_directory in {canon_db}:")
        print(f"    Total rows: {total_dla}")
        print(f"    Distinct package_name: {dist_pkg}")
        print(f"    Distinct app_name: {dist_app}")
        print(f"    Distinct nbfc_name: {dist_nbfc}")
        cur.execute("PRAGMA table_info(rbi_dla_directory);")
        print(f"    Columns: {[c[1] for c in cur.fetchall()]}")
    conn.close()

# Check JSON files
json_dla_files = [
    "knowledge_base/rbi/rbi_dla_registry.json",
    "ml_engine/data/authoritative/rbi_dla_registry.json",
    ".bak_priority_fixes/rbi_known_dlas.json"
]
for p in json_dla_files:
    if os.path.exists(p):
        with open(p, 'r', encoding='utf-8') as jf:
            data = json.load(jf)
            if isinstance(data, list):
                print(f"  JSON file: {p} -> {len(data)} items (type: list)")
                if len(data) > 0 and isinstance(data[0], dict):
                    print(f"    Sample keys: {list(data[0].keys())}")
            elif isinstance(data, dict):
                print(f"  JSON file: {p} -> dict with keys: {list(data.keys())}")
                for k in list(data.keys())[:3]:
                    val = data[k]
                    if isinstance(val, list):
                        print(f"    Key '{k}' has {len(val)} items")

# 3. NBFC MASTER REGISTRY IN CANONICAL DB
print("\n--- 3. NBFC MASTER REGISTRY IN CANONICAL DB ---")
if os.path.exists(canon_db):
    conn = sqlite3.connect(canon_db)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = [r[0] for r in cur.fetchall()]
    nbfc_tables = [t for t in tables if 'nbfc' in t.lower() or 'registry' in t.lower() or 'lender' in t.lower()]
    print(f"  Tables related to NBFC/Lender in canonical DB: {nbfc_tables}")
    for t in nbfc_tables:
        cur.execute(f"SELECT COUNT(*) FROM {t};")
        print(f"    Table '{t}': {cur.fetchone()[0]} rows")
    conn.close()

# Search for any nbfc files across repo
nbfc_files = []
for root, dirs, files in os.walk('.'):
    if any(x in root for x in ['.git', 'node_modules', '.next', '.venv']):
        continue
    for f in files:
        if 'nbfc' in f.lower():
            nbfc_files.append(os.path.join(root, f))
print(f"  Files with 'nbfc' in filename: {nbfc_files}")

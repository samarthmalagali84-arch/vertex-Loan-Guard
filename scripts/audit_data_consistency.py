import os
import json
import sqlite3
import pandas as pd

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

db_path = os.path.join(workspace, "data", "loanguard.db")
known_dlas_path = os.path.join(workspace, "ml_engine", "data", "authoritative", "rbi_known_dlas.json")
findroid_db_path = os.path.join(workspace, "datasets", "android_malware", "findroid", "findroid.db")

print("="*80)
print("🔍 AUDITING CROSS-DATASET CONSISTENCY & INTEGRITY")
print("="*80)

# 1. Compare rbi_known_dlas.json vs loanguard.db (rbi_dla_directory table)
print("\n--- 1. Comparing Known DLAs Seed vs Database DLA Directory ---")
with open(known_dlas_path, "r", encoding="utf-8") as f:
    known_dlas = json.load(f)
print(f"Authoritative Known DLAs JSON: {len(known_dlas)} records")

conn = sqlite3.connect(db_path)
cur = conn.cursor()
cur.execute("SELECT package_name, lender_name, app_name FROM rbi_dla_directory")
db_dlas = cur.fetchall()
print(f"loanguard.db (rbi_dla_directory): {len(db_dlas)} records")

db_packages = set([r[0].lower() for r in db_dlas if r[0]])
known_packages = set([d["package_name"].lower() for d in known_dlas if d.get("package_name")])

overlap = known_packages.intersection(db_packages)
missing_in_db = known_packages - db_packages
print(f"Package Overlap: {len(overlap)} / {len(known_packages)} seed packages found in SQLite directory")
if missing_in_db:
    print(f"Seed packages missing from SQLite directory: {missing_in_db}")
else:
    print("All seed packages present in SQLite DLA directory.")

# Check for duplicate package names in SQLite table
cur.execute("SELECT package_name, COUNT(*) FROM rbi_dla_directory WHERE package_name IS NOT NULL AND package_name != '' GROUP BY package_name HAVING COUNT(*) > 1")
dup_pkgs = cur.fetchall()
print(f"\nDuplicate Package IDs in SQLite rbi_dla_directory: {len(dup_pkgs)} packages have multiple lender entries")
for p, c in dup_pkgs[:5]:
    print(f"  Package '{p}': {c} conflicting or co-lender entries")

# Check Findroid DB if exists
print("\n--- 2. Inspecting Findroid Threat Intelligence Database ---")
if os.path.exists(findroid_db_path):
    f_conn = sqlite3.connect(findroid_db_path)
    f_cur = f_conn.cursor()
    f_cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    f_tables = [r[0] for r in f_cur.fetchall()]
    print(f"Findroid Database Tables: {f_tables}")
    for t in f_tables:
        f_cur.execute(f"SELECT COUNT(*) FROM `{t}`")
        print(f"  Table `{t}`: {f_cur.fetchone()[0]} rows")
    
    # Check if findroid has package_names
    try:
        f_cur.execute("SELECT package_name, app_name FROM applications LIMIT 5")
        print("  Sample Findroid predatory apps:")
        for r in f_cur.fetchall():
            print(f"    - {r[0]} ({r[1]})")
    except Exception as e:
        print(f"  Could not sample applications: {e}")
    f_conn.close()
else:
    print("Findroid SQLite DB not found.")

conn.close()

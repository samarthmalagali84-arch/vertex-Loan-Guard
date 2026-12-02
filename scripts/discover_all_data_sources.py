import os
import sys
import hashlib
import json
import sqlite3
import pandas as pd
from collections import defaultdict

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"

EXCLUDE_DIRS = {
    ".git", ".next", "node_modules", ".venv", "__pycache__", ".turbo"
}

DATA_EXTENSIONS = {
    ".csv", ".tsv", ".json", ".jsonl", ".sqlite", ".db", ".sqlite3",
    ".txt", ".md", ".xlsx", ".xls", ".zip", ".tar", ".gz", ".apk",
    ".joblib", ".pkl", ".h5"
}

def sha256_file(filepath):
    h = hashlib.sha256()
    try:
        with open(filepath, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        return h.hexdigest()
    except Exception as e:
        return f"ERROR: {str(e)}"

def inspect_sqlite(filepath):
    info = {"type": "sqlite", "tables": {}, "total_records": 0}
    try:
        conn = sqlite3.connect(filepath)
        cur = conn.cursor()
        cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
        tables = [r[0] for r in cur.fetchall() if not r[0].startswith("sqlite_")]
        for t in tables:
            try:
                cur.execute(f"SELECT COUNT(*) FROM `{t}`")
                count = cur.fetchone()[0]
                cur.execute(f"PRAGMA table_info(`{t}`)")
                cols = [c[1] for c in cur.fetchall()]
                info["tables"][t] = {"rows": count, "cols": cols}
                info["total_records"] += count
            except:
                pass
        conn.close()
    except Exception as e:
        info["error"] = str(e)
    return info

def inspect_tabular(filepath, ext):
    info = {"type": "tabular", "records": 0, "cols": [], "sample": []}
    try:
        if ext in [".csv", ".tsv"]:
            sep = "\t" if ext == ".tsv" else ","
            # Try reading first few rows
            try:
                df = pd.read_csv(filepath, sep=sep, nrows=5)
                info["cols"] = df.columns.tolist()
            except:
                pass
            # Count lines
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                lines = sum(1 for _ in f)
            info["records"] = max(0, lines - 1) if info["cols"] else lines
        elif ext == ".json":
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                data = json.load(f)
            if isinstance(data, list):
                info["records"] = len(data)
                if len(data) > 0 and isinstance(data[0], dict):
                    info["cols"] = list(data[0].keys())
            elif isinstance(data, dict):
                info["records"] = len(data)
                info["cols"] = list(data.keys())[:10]
        elif ext == ".jsonl":
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                info["records"] = sum(1 for line in f if line.strip())
        elif ext in [".txt", ".md"]:
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                info["records"] = sum(1 for _ in f)
    except Exception as e:
        info["error"] = str(e)
    return info

print("Scanning entire repository for all data sources...")
discovered_files = []

for root, dirs, files in os.walk(workspace):
    # Skip excluded directories
    dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
    for file in files:
        ext = os.path.splitext(file)[1].lower()
        if ext in DATA_EXTENSIONS:
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, workspace).replace("\\", "/")
            
            # Skip temp files or small git files
            size_bytes = os.path.getsize(full_path)
            sha = sha256_file(full_path)
            
            details = {}
            if ext in [".db", ".sqlite", ".sqlite3"]:
                details = inspect_sqlite(full_path)
            elif ext in [".csv", ".tsv", ".json", ".jsonl", ".txt", ".md"]:
                details = inspect_tabular(full_path, ext)
            else:
                details = {"type": ext.replace(".", "")}
                
            discovered_files.append({
                "rel_path": rel_path,
                "file_name": file,
                "extension": ext,
                "size_bytes": size_bytes,
                "size_kb": round(size_bytes / 1024, 2),
                "sha256": sha,
                "details": details
            })

print(f"Total data-bearing files discovered: {len(discovered_files)}")

# Group by SHA-256 to detect exact duplicate files across the repository
hash_map = defaultdict(list)
for f in discovered_files:
    hash_map[f["sha256"]].append(f["rel_path"])

duplicates_count = sum(len(paths) - 1 for paths in hash_map.values() if len(paths) > 1)
unique_hashes = len(hash_map)

print(f"Unique data content hashes: {unique_hashes}")
print(f"Redundant/duplicate file copies detected: {duplicates_count}")

# Save raw inventory json
out_json = os.path.join(workspace, "reports", "phase5_raw_data_discovery.json")
with open(out_json, "w", encoding="utf-8") as f:
    json.dump({
        "total_files": len(discovered_files),
        "unique_content_hashes": unique_hashes,
        "duplicate_copies_count": duplicates_count,
        "files": discovered_files
    }, f, indent=2)

print(f"Raw discovery data written to: {out_json}")

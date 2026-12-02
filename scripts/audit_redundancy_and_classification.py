import os
import hashlib
import json

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"
skip_dirs = {"node_modules", ".next", ".git"}

records = []

def get_sha256(filepath):
    try:
        h = hashlib.sha256()
        with open(filepath, "rb") as f:
            while chunk := f.read(16384):
                h.update(chunk)
        return h.hexdigest()
    except Exception:
        return None

# Find all files under key directories
target_dirs = ["data", "datasets", "ml_engine", "backend", "backend_backup_phase1", ".bak_priority_fixes", "_backup_phase_baseline", "incoming_datasets", "reports"]

hash_map = {}
file_inventory = []

for td in target_dirs:
    td_path = os.path.join(workspace, td)
    if not os.path.exists(td_path):
        continue
    for root, dirs, files in os.walk(td_path):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        for f in files:
            fp = os.path.join(root, f)
            sz = os.path.getsize(fp)
            rel = os.path.relpath(fp, workspace)
            
            # Check empty
            is_empty = (sz == 0)
            
            # Compute hash for files < 50MB
            h = None
            if sz < 50 * 1024 * 1024 and not is_empty:
                h = get_sha256(fp)
            
            file_inventory.append({
                "rel_path": rel,
                "size_bytes": sz,
                "is_empty": is_empty,
                "sha256": h
            })
            
            if h:
                if h not in hash_map:
                    hash_map[h] = []
                hash_map[h].append(rel)

print(f"Total audited files in data/ml/backend/reports: {len(file_inventory)}")

# Identify duplicates
duplicates = {h: paths for h, paths in hash_map.items() if len(paths) > 1}
print(f"Number of duplicate file hash groups: {len(duplicates)}")
for h, paths in list(duplicates.items())[:15]:
    print(f"\nHash {h[:12]}... (Count: {len(paths)}):")
    for p in paths:
        print(f"  - {p}")

# Identify empty files
empty_files = [f for f in file_inventory if f["is_empty"]]
print(f"\nTotal empty (0 bytes) files: {len(empty_files)}")
for ef in empty_files:
    print(f"  Empty: {ef['rel_path']}")

# Classify files
classified = {
    "KEEP_ACTIVE": [],
    "KEEP_TRAINING": [],
    "ARCHIVE": [],
    "DUPLICATE": [],
    "REVIEW": [],
    "SAFE_TO_REMOVE": []
}

for item in file_inventory:
    p = item["rel_path"]
    sz = item["size_bytes"]
    
    # Canonical database
    if p.replace("\\", "/") == "data/loanguard.db":
        classified["KEEP_ACTIVE"].append((p, sz, "Canonical active application SQLite database"))
        continue
        
    # Active backend and routes
    if p.startswith("backend") and not p.endswith(".bak") and not "backup" in p:
        if item["is_empty"] and "loanguard.db" in p:
            classified["SAFE_TO_REMOVE"].append((p, sz, "Dormant 0-byte SQLite placeholder; canonical is at data/loanguard.db"))
        else:
            classified["KEEP_ACTIVE"].append((p, sz, "Active backend runtime code and schema"))
        continue

    # Backups
    if p.startswith("backend_backup_phase1") or p.startswith(".bak_priority_fixes") or p.startswith("_backup_phase_baseline") or p.endswith(".bak"):
        if item["is_empty"]:
            classified["SAFE_TO_REMOVE"].append((p, sz, "Empty 0-byte backup artifact"))
        else:
            classified["ARCHIVE"].append((p, sz, "Historical phase baseline / migration backup"))
        continue

    # Training models
    if "ml_engine/models" in p.replace("\\", "/"):
        classified["KEEP_TRAINING"].append((p, sz, "Active/benchmarked machine learning model artifact"))
        continue

    # Datasets
    if "ml_engine/data" in p.replace("\\", "/") or "datasets" in p.replace("\\", "/"):
        # Check duplicate
        if item["sha256"] and len(hash_map.get(item["sha256"], [])) > 1:
            # Let the first instance be KEEP, other be DUPLICATE
            first = hash_map[item["sha256"]][0]
            if p != first:
                classified["DUPLICATE"].append((p, sz, f"Exact byte duplicate of {first}"))
                continue
        if item["is_empty"]:
            classified["SAFE_TO_REMOVE"].append((p, sz, "Empty 0-byte dataset placeholder file"))
        else:
            classified["KEEP_TRAINING"].append((p, sz, "Authoritative or processed ML dataset component"))
        continue

    classified["REVIEW"].append((p, sz, "General project data/report asset"))

print("\n=== CLASSIFICATION SUMMARY ===")
for cat, lst in classified.items():
    tot_sz = sum(x[1] for x in lst)
    print(f"{cat}: {len(lst)} files ({tot_sz / (1024*1024):.2f} MB)")

with open(os.path.join(workspace, "reports", "file_classification_data.json"), "w") as f:
    json.dump(classified, f, indent=2)
print("Classification saved to reports/file_classification_data.json")

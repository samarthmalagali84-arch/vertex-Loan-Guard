import os
import glob

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"
skip_dirs = {"node_modules", ".next", ".git"}

data_exts = {".zip", ".rar", ".7z", ".tar", ".gz", ".csv", ".json", ".txt", ".db", ".apk", ".arff", ".parquet", ".pkl", ".tsv", ".sqlite"}

results = []

for root, dirs, files in os.walk(workspace):
    dirs[:] = [d for d in dirs if d not in skip_dirs]
    for f in files:
        ext = os.path.splitext(f)[1].lower()
        if ext in data_exts:
            full_path = os.path.join(root, f)
            size = os.path.getsize(full_path)
            rel_path = os.path.relpath(full_path, workspace)
            results.append((rel_path, ext, size))

# Also check incoming_datasets and brain uploaded files
print(f"Total candidate data files found: {len(results)}")
print("\n--- Summary of Archives (.zip, .rar, .7z, .tar, .gz) ---")
for r, ext, s in results:
    if ext in {".zip", ".rar", ".7z", ".tar", ".gz"}:
        print(f"Archive: {r} ({s} bytes, {s/(1024*1024):.2f} MB)")

print("\n--- Summary of Databases (.db, .sqlite) ---")
for r, ext, s in results:
    if ext in {".db", ".sqlite"}:
        print(f"Database: {r} ({s} bytes, {s/(1024*1024):.2f} MB)")

print("\n--- Directories under workspace ---")
top_dirs = [d for d in os.listdir(workspace) if os.path.isdir(os.path.join(workspace, d)) and d not in skip_dirs]
print("Top directories:", top_dirs)

# Check incoming_datasets folder if exists
incoming_dir = os.path.join(workspace, "incoming_datasets")
if os.path.exists(incoming_dir):
    print("incoming_datasets exists! Contents:", os.listdir(incoming_dir))
else:
    print("incoming_datasets does NOT exist in workspace yet.")

# Check user uploaded folder in brain
brain_upload = r"C:\Users\Samarthsm\.gemini\antigravity\brain\a6c55b21-ba90-4b2b-a918-60a20e1a1044\.user_uploaded"
if os.path.exists(brain_upload):
    print("\n--- User Uploaded Files in Brain ---")
    for f in os.listdir(brain_upload):
        fp = os.path.join(brain_upload, f)
        print(f"  {f} ({os.path.getsize(fp)} bytes)")

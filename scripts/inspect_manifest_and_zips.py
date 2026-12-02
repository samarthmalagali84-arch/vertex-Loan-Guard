import os
import zipfile
import json

# Check manifest if exists
manifest_path = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI\ml_engine\data\manifests\dataset_manifest.json"
if os.path.exists(manifest_path):
    print("=== dataset_manifest.json ===")
    with open(manifest_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
        print(json.dumps(data, indent=2)[:2000])

# Inspect brain uploaded zip files
brain_dir = r"C:\Users\Samarthsm\.gemini\antigravity\brain\a6c55b21-ba90-4b2b-a918-60a20e1a1044\.user_uploaded"
for f in os.listdir(brain_dir):
    if f.endswith('.zip'):
        fp = os.path.join(brain_dir, f)
        print(f"\n=== Inspecting {f} ({os.path.getsize(fp)} bytes) ===")
        try:
            with zipfile.ZipFile(fp, 'r') as z:
                infolist = z.infolist()
                print(f"  Total items inside: {len(infolist)}")
                for item in infolist[:10]:
                    print(f"    {item.filename} ({item.file_size} bytes)")
                if len(infolist) > 10:
                    print(f"    ... and {len(infolist) - 10} more items")
        except Exception as e:
            print(f"  Error reading zip: {e}")

# Inspect ml_engine/data directory recursively
print("\n=== ml_engine/data directory structure ===")
ml_data = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI\ml_engine\data"
for root, dirs, files in os.walk(ml_data):
    rel = os.path.relpath(root, ml_data)
    print(f"Directory: ml_engine/data/{rel}")
    for file in files:
        fpath = os.path.join(root, file)
        print(f"  - {file} ({os.path.getsize(fpath)} bytes)")

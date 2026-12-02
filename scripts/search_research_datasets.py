import json

with open('reports/phase5_raw_data_discovery.json', encoding='utf-8') as f:
    d = json.load(f)

targets = ["findroid", "killer", "hunter", "mh_100k", "tuandromd", "naticus", "drebin", "scam_hum"]
print("Searching raw discovery for specific security research datasets:")
for t in targets:
    matches = [f for f in d["files"] if t in f["rel_path"].lower()]
    print(f"\nKeyword '{t}': {len(matches)} files")
    for m in matches:
        print(f"  - {m['rel_path']} ({m['size_kb']} KB, SHA: {m['sha256'][:16]}...)")

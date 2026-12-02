import json

with open('reports/phase5_known_resources_audit.json', encoding='utf-8') as f:
    d = json.load(f)

for k, v in d['known_resources'].items():
    print(f"\n==========================================")
    print(f"Target: {k} (Total Matches: {len(v)})")
    print(f"==========================================")
    if not v:
        print("  --> ABSENT FROM DISK (0 files)")
    for item in v:
        print(f"  * Path: {item['rel_path']} ({item['size_kb']} KB, SHA-256: {item['sha256'][:16]}...)")

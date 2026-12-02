import json

with open('reports/phase5_known_resources_audit.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

for k, v in data.get('known_resources', {}).items():
    if v:
        print(f"{k}: keys={list(v[0].keys())}")
        print(f"  rel_path={v[0].get('rel_path')}, size={v[0].get('size')}, type={v[0].get('type')}")
        break

import json

with open('reports/phase5_known_resources_audit.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

for k, v in data.get('known_resources', {}).items():
    print(f"\n==============================")
    print(f"RESOURCE: {k} (Total files: {len(v)})")
    for item in v[:3]:
        det = item.get('details', {})
        print(f"  File: {item.get('rel_path')} ({item.get('size_kb')} KB)")
        if 'row_count' in det:
            print(f"    Rows: {det['row_count']}, Columns: {len(det.get('columns', []))}")
            if det.get('columns'):
                print(f"    Col sample: {det['columns'][:5]}")
        elif 'total_tables' in det:
            print(f"    DB Tables: {det.get('total_tables')}, Total rows: {det.get('total_rows')}")
        elif 'record_count' in det:
            print(f"    JSON records: {det.get('record_count')}")

import json
import os

with open('reports/phase5_known_resources_audit.json', 'r', encoding='utf-8') as f:
    audit = json.load(f)

print(f"Total categories audited: {len(audit)}")
for k, v in audit.items():
    print(f"\nRESOURCE: {k}")
    print(f"  Found: {v.get('found')}")
    print(f"  Files count: {len(v.get('matching_files', []))}")
    if v.get('matching_files'):
        print(f"  Primary file: {v['matching_files'][0]}")
    if 'details' in v:
        d = v['details']
        if 'row_count' in d:
            print(f"  Rows: {d['row_count']}")
        if 'table_count' in d:
            print(f"  Tables: {d['table_count']}, Total DB rows: {d.get('total_db_rows')}")
        if 'schema' in d:
            print(f"  Features/Columns ({len(d['schema'])}): {d['schema'][:6]}")

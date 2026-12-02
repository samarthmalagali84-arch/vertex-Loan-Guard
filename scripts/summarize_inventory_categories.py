import csv

categories = {}
with open('reports/master_dataset_inventory.csv', 'r', encoding='utf-8') as f:
    reader = csv.DictReader(f)
    for row in reader:
        cat = row.get('Classification', 'UNKNOWN')
        categories.setdefault(cat, []).append(row)

for cat, rows in sorted(categories.items(), key=lambda x: len(x[1]), reverse=True):
    print(f"Classification: {cat} (Count: {len(rows)})")
    for r in rows[:3]:
        print(f"  - {r.get('Dataset / File Path')} ({r.get('File Size (KB)')} KB)")

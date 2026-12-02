import os
import json
import csv

# KillerLoanApps
kla_path = "ml_engine/data/raw/third_party/killerloanapps/killerloanapps-main/apps.json"
if os.path.exists(kla_path):
    with open(kla_path, "r", encoding="utf-8") as f:
        data = json.load(f)
        print(f"KillerLoanApps apps.json: type={type(data)}, count={len(data)}")
        if isinstance(data, list) and len(data) > 0:
            print(f"  sample item keys: {list(data[0].keys())}")
        elif isinstance(data, dict):
            print(f"  dict keys count: {len(data)}")

# Killerloanapps storefront signals csv
kla_csv = "ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv"
if os.path.exists(kla_csv):
    with open(kla_csv, "r", encoding="utf-8", errors="ignore") as f:
        r = csv.reader(f)
        header = next(r)
        cnt = sum(1 for _ in r)
        print(f"KillerLoanApps storefront signals CSV: {cnt} rows, header: {header[:6]}")

# MH-100K
mh_path = "ml_engine/data/processed/android_security/mh_100k_labels.csv"
if os.path.exists(mh_path):
    with open(mh_path, "r", encoding="utf-8", errors="ignore") as f:
        r = csv.reader(f)
        header = next(r)
        cnt = sum(1 for _ in r)
        print(f"MH-100K labels CSV: {cnt} rows, header: {header[:6]}")

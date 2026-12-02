import os
import sys
import json
import re
from pathlib import Path
import pandas as pd
import numpy as np

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

def check_pii(text_series):
    """Scan for unredacted Indian mobile, Aadhaar, PAN, and card numbers."""
    patterns = {
        "unredacted_phone": re.compile(r"(?:\+91[\-\s]?)?[6789]\d{9}"),
        "unredacted_aadhaar": re.compile(r"\b\d{4}\s\d{4}\s\d{4}\b"),
        "unredacted_pan": re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"),
        "unredacted_card": re.compile(r"\b(?:\d{4}[-\s]?){3}\d{4}\b")
    }
    leaks = {k: 0 for k in patterns}
    sample_leaks = {k: [] for k in patterns}
    
    for t in text_series.dropna():
        s = str(t)
        for k, pat in patterns.items():
            matches = pat.findall(s)
            # Exclude known benign or redaction tokens like [PHONE_REDACTED]
            real_matches = [m for m in matches if "REDACTED" not in m and "0000" not in m]
            if real_matches:
                leaks[k] += len(real_matches)
                if len(sample_leaks[k]) < 3:
                    sample_leaks[k].extend(real_matches)
    return leaks, sample_leaks

def audit_datasets():
    print("=" * 80)
    print("SCAMSCOPE — DATASET INTEGRITY & PROVENANCE AUDIT")
    print("=" * 80)

    dataset_files = {
        "UCI SMS Spam Cleaned": DATA_DIR / "processed/sms_messaging/uci_sms_spam_cleaned.csv",
        "Indian Loan Fraud Messages": DATA_DIR / "processed/sms_messaging/indian_loan_fraud_messages.csv",
        "Caller Threat Intelligence": DATA_DIR / "processed/caller_spam/caller_threat_intelligence.csv",
        "Social Consumer Complaints": DATA_DIR / "processed/social_intelligence/social_consumer_complaints.csv",
        "Android Permissions Train": DATA_DIR / "processed/android_security/train.csv",
        "Android Permissions Val": DATA_DIR / "processed/android_security/val.csv",
        "Android Permissions Test": DATA_DIR / "processed/android_security/test.csv",
        "Reviews NLP Train": DATA_DIR / "processed/reviews_nlp/train.csv",
        "Reviews NLP Val": DATA_DIR / "processed/reviews_nlp/val.csv",
        "Reviews NLP Test": DATA_DIR / "processed/reviews_nlp/test.csv",
        "RBI Regulated Lenders": DATA_DIR / "authoritative/rbi_regulated_lenders.json",
        "RBI Known DLAs": DATA_DIR / "authoritative/rbi_known_dlas.json",
        "RBI Sachet Alerts": DATA_DIR / "authoritative/rbi_sachet_alerts.json"
    }

    results = {}

    for name, p in dataset_files.items():
        print(f"\n--- {name} ---")
        exists = p.exists()
        print(f"File Path: {p}")
        print(f"Exists: {exists}")
        if not exists:
            results[name] = {"exists": False}
            continue

        size = p.stat().st_size
        print(f"Size: {size:,} bytes")

        if p.suffix == ".csv":
            df = pd.read_csv(p)
            row_count = len(df)
            cols = list(df.columns)
            null_sum = df.isnull().sum().to_dict()

            text_col = "text" if "text" in df.columns else ("review" if "review" in df.columns else None)
            unique_records = df[text_col].nunique() if text_col else row_count
            duplicates = row_count - unique_records if text_col else 0

            label_col = "category" if "category" in df.columns else ("label" if "label" in df.columns else ("is_malicious" if "is_malicious" in df.columns else None))
            label_dist = df[label_col].value_counts().to_dict() if label_col else {}

            leaks, sample_leaks = check_pii(df[text_col]) if text_col else ({}, {})

            print(f"Total Rows: {row_count}")
            print(f"Columns ({len(cols)}): {cols[:6]}..." if len(cols) > 6 else f"Columns: {cols}")
            print(f"Unique Records: {unique_records} (Duplicates: {duplicates})")
            print(f"Label Distribution: {label_dist}")
            print(f"Missing Values: {null_sum}")
            print(f"PII Leak Check: {leaks}")

            results[name] = {
                "exists": True,
                "path": str(p),
                "row_count": row_count,
                "unique_records": unique_records,
                "duplicates": duplicates,
                "label_distribution": label_dist,
                "null_values": null_sum,
                "pii_leaks": leaks,
                "sample_leaks": sample_leaks
            }

        elif p.suffix == ".json":
            with open(p, "r", encoding="utf-8") as f:
                data = json.load(f)
            count = len(data) if isinstance(data, list) else len(data.keys())
            print(f"Record Count: {count}")
            results[name] = {
                "exists": True,
                "path": str(p),
                "record_count": count
            }

    # Inspect the Manifest
    manifest_p = DATA_DIR / "manifests/dataset_manifest.json"
    print("\n--- Manifest Consistency Audit ---")
    if manifest_p.exists():
        with open(manifest_p, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        for d_id, d_meta in manifest.get("datasets", {}).items():
            print(f"Manifest entry: '{d_id}' | Claimed name: '{d_meta.get('name')}' | Claimed count: {d_meta.get('record_count')}")

    return results

if __name__ == "__main__":
    audit_datasets()

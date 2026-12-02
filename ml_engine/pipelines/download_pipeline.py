"""
ScamScope — Automated Dataset Discovery and Loading Pipeline
Author: ScamScope Machine Learning & Engineering Team
"""

import os
import sys
import json
import hashlib
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "data" / "raw"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
MANIFEST_PATH = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"

RAW_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)


def check_kaggle_credentials():
    """
    Checks if Kaggle credentials exist in environment variables or ~/.kaggle/kaggle.json.
    Never exposes keys.
    """
    kaggle_user = os.environ.get("KAGGLE_USERNAME")
    kaggle_key = os.environ.get("KAGGLE_KEY")
    home_kaggle = Path.home() / ".kaggle" / "kaggle.json"
    
    if kaggle_user and kaggle_key:
        return True, "Configured via environment variables (KAGGLE_USERNAME set)"
    elif home_kaggle.is_file():
        return True, f"Configured via credentials file at {home_kaggle}"
    else:
        return False, (
            "Kaggle credentials not detected. Blocker: Neither KAGGLE_USERNAME/KAGGLE_KEY "
            "environment variables nor ~/.kaggle/kaggle.json are present. "
            "Falling back to local curated datasets and reproducible benchmark generators."
        )


def compute_file_sha256(filepath):
    sha = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(8192):
            sha.update(chunk)
    return sha.hexdigest()


def inspect_dataset_integrity(df: pd.DataFrame, dataset_name: str, target_col: str = None):
    """
    Automatically reports missing values, duplicates, class distribution, 
    suspicious columns, and data leakage risks.
    """
    report = {
        "dataset_name": dataset_name,
        "rows": len(df),
        "columns": len(df.columns),
        "column_names": list(df.columns),
        "missing_values": df.isnull().sum().to_dict(),
        "total_missing": int(df.isnull().sum().sum()),
        "duplicate_rows": int(df.duplicated().sum()),
        "data_leakage_risks": []
    }

    # Detect suspicious columns that could leak identity or target
    suspicious_keywords = ["id", "package_name", "app_name", "label_leak", "prediction", "is_fake_flag"]
    for col in df.columns:
        if col.lower() in suspicious_keywords and col != target_col:
            report["data_leakage_risks"].append(f"Column '{col}' might carry identifier or label leakage risk.")

    # Class distribution if target provided
    if target_col and target_col in df.columns:
        counts = df[target_col].value_counts(dropna=False).to_dict()
        report["class_distribution"] = {str(k): int(v) for k, v in counts.items()}
        # Check imbalance
        if len(counts) > 1:
            vals = list(counts.values())
            ratio = max(vals) / max(min(vals), 1)
            report["class_imbalance_ratio"] = round(ratio, 2)
            if ratio > 5.0:
                report["imbalance_warning"] = f"Severe class imbalance detected ({ratio:.1f}:1). Stratification and reweighting required."

    return report


def update_manifest(dataset_key: str, metadata: dict):
    if not MANIFEST_PATH.exists():
        manifest = {"manifest_version": "1.0.0", "datasets": {}}
    else:
        with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
            manifest = json.load(f)

    if dataset_key not in manifest.get("datasets", {}):
        manifest["datasets"][dataset_key] = {}

    manifest["datasets"][dataset_key].update(metadata)
    manifest["datasets"][dataset_key]["last_inspected"] = datetime.now(timezone.utc).isoformat()

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)


def main():
    print("=" * 70)
    print("ScamScope — Automated Dataset Pipeline Diagnostic & Ingestion")
    print("=" * 70)

    has_kaggle, kaggle_msg = check_kaggle_credentials()
    print(f"Kaggle Status: {'AVAILABLE' if has_kaggle else 'NOT CONFIGURED'}")
    print(f"Details: {kaggle_msg}\n")

    return {
        "kaggle_available": has_kaggle,
        "kaggle_status_msg": kaggle_msg
    }


if __name__ == "__main__":
    main()

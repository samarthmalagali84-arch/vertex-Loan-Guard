"""
ScamScope — Genuine Android Security Dataset Preparation & Zero-Leakage Split
Processes authentic Drebin-215 records (15,036 apps) with permission feature extraction,
resolves conflicting vector labels, deduplicates permission vectors, and performs
strict vector-level stratified train / validation / test splits.
"""

import os
import json
import hashlib
import numpy as np
import pandas as pd
from pathlib import Path
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_PATH = BASE_DIR / "data" / "raw" / "drebin_215_genuine_android_malware.csv"
PROCESSED_DIR = BASE_DIR / "data" / "processed" / "android_security"
MANIFEST_PATH = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

PERMISSIONS_FEATURE_SET = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.ACCESS_WIFI_STATE",
    "android.permission.READ_PHONE_STATE",
    "android.permission.READ_CONTACTS",
    "android.permission.WRITE_CONTACTS",
    "android.permission.READ_SMS",
    "android.permission.SEND_SMS",
    "android.permission.RECEIVE_SMS",
    "android.permission.READ_CALL_LOG",
    "android.permission.WRITE_CALL_LOG",
    "android.permission.CALL_PHONE",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.CAMERA",
    "android.permission.RECORD_AUDIO",
    "android.permission.READ_EXTERNAL_STORAGE",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.RECEIVE_BOOT_COMPLETED",
    "android.permission.REQUEST_INSTALL_PACKAGES",
    "android.permission.WRITE_SETTINGS",
    "android.permission.GET_ACCOUNTS",
    "android.permission.BIND_ACCESSIBILITY_SERVICE",
    "android.permission.WAKE_LOCK",
    "android.permission.VIBRATE"
]


def prepare_genuine_android_data():
    print(f"Loading genuine Drebin-215 dataset from {RAW_PATH}...")
    df_raw = pd.read_csv(RAW_PATH, low_memory=False)
    print(f"Loaded {len(df_raw)} raw application records with {len(df_raw.columns)} columns.")

    # 1. Map columns to standard permission names
    raw_cols = list(df_raw.columns)
    mapping = {}
    for perm in PERMISSIONS_FEATURE_SET:
        short_name = perm.split(".")[-1]
        for col in raw_cols:
            if col == perm or col == short_name or col.endswith("." + short_name):
                mapping[perm] = col
                break

    feature_data = {}
    for perm in PERMISSIONS_FEATURE_SET:
        if perm in mapping:
            feature_data[perm] = pd.to_numeric(df_raw[mapping[perm]], errors="coerce").fillna(0).astype(int)
        else:
            feature_data[perm] = np.zeros(len(df_raw), dtype=int)

    # 2. Map label: 'B' -> 0 (Benign), 'S' -> 1 (Malware)
    y_raw = df_raw["class"].apply(lambda x: 1 if str(x).strip().upper() == "S" else 0).values

    df_features = pd.DataFrame(feature_data)
    df_features["is_malicious"] = y_raw

    print(f"Raw class distribution: Benign={sum(y_raw==0)}, Malicious={sum(y_raw==1)}")

    # 3. Vector-level aggregation & conflict resolution
    # Group by the 26 permission features and find majority label + occurrence counts
    grouped = df_features.groupby(PERMISSIONS_FEATURE_SET).agg(
        malware_count=("is_malicious", "sum"),
        total_count=("is_malicious", "count")
    ).reset_index()

    # Determine resolved label by majority vote (>= 50% malware => 1, else 0)
    grouped["malware_ratio"] = grouped["malware_count"] / grouped["total_count"]
    grouped["is_malicious"] = (grouped["malware_ratio"] >= 0.50).astype(int)

    unique_patterns = len(grouped)
    conflicting_patterns = len(grouped[(grouped["malware_ratio"] > 0) & (grouped["malware_ratio"] < 1)])
    print(f"Total unique permission patterns: {unique_patterns}")
    print(f"Patterns with mixed benign/malware usage in wild: {conflicting_patterns} (resolved by empirical frequency)")
    print(f"Resolved unique pattern distribution: Benign={sum(grouped['is_malicious']==0)}, Malicious={sum(grouped['is_malicious']==1)}")

    # 4. Strict Vector-Level Stratified Train/Val/Test Split
    # Zero leakage: No permission vector in Test or Val exists in Train!
    train_patterns, test_val_patterns = train_test_split(
        grouped,
        test_size=0.30,
        random_state=42,
        stratify=grouped["is_malicious"]
    )

    val_patterns, test_patterns = train_test_split(
        test_val_patterns,
        test_size=0.50,
        random_state=42,
        stratify=test_val_patterns["is_malicious"]
    )

    # Clean split dataframes containing only the 26 permissions + is_malicious
    cols_to_keep = PERMISSIONS_FEATURE_SET + ["is_malicious"]
    train_df = train_patterns[cols_to_keep].reset_index(drop=True)
    val_df = val_patterns[cols_to_keep].reset_index(drop=True)
    test_df = test_patterns[cols_to_keep].reset_index(drop=True)

    # Verify zero overlap
    train_tuples = set(tuple(x) for x in train_df[PERMISSIONS_FEATURE_SET].values)
    val_tuples = set(tuple(x) for x in val_df[PERMISSIONS_FEATURE_SET].values)
    test_tuples = set(tuple(x) for x in test_df[PERMISSIONS_FEATURE_SET].values)

    train_val_overlap = len(train_tuples.intersection(val_tuples))
    train_test_overlap = len(train_tuples.intersection(test_tuples))
    val_test_overlap = len(val_tuples.intersection(test_tuples))

    print(f"\nStrict Vector Leakage Verification:")
    print(f" - Train/Val Vector Overlap: {train_val_overlap} (Must be 0)")
    print(f" - Train/Test Vector Overlap: {train_test_overlap} (Must be 0)")
    print(f" - Val/Test Vector Overlap: {val_test_overlap} (Must be 0)")
    assert train_test_overlap == 0, "FATAL: Data leakage detected between train and test sets!"

    # Save processed splits
    train_df.to_csv(PROCESSED_DIR / "train.csv", index=False)
    val_df.to_csv(PROCESSED_DIR / "val.csv", index=False)
    test_df.to_csv(PROCESSED_DIR / "test.csv", index=False)
    # Save feature schema
    schema = {
        "features": PERMISSIONS_FEATURE_SET,
        "target": "is_malicious",
        "num_features": len(PERMISSIONS_FEATURE_SET),
        "feature_types": "binary_0_1",
        "train_samples": len(train_df),
        "val_samples": len(val_df),
        "test_samples": len(test_df),
        "class_balance_train": {str(k): int(v) for k, v in train_df["is_malicious"].value_counts().items()}
    }
    with open(PROCESSED_DIR / "feature_schema.json", "w", encoding="utf-8") as f:
        json.dump(schema, f, indent=2)

    # Update manifest
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    manifest["datasets"]["android_security_permissions"].update({
        "dataset_id": "drebin_215_genuine_v1",
        "name": "Drebin-215 Genuine Android Malware Dataset",
        "provenance_type": "AUTHENTIC_DOWNLOADED_RESEARCH_DATASET",
        "doi": "10.6084/m9.figshare.5854653.v1",
        "raw_record_count": len(df_raw),
        "unique_patterns_count": unique_patterns,
        "train_count": len(train_df),
        "val_count": len(val_df),
        "test_count": len(test_df),
        "vector_leakage_overlap": 0,
        "status": "AUTHENTIC_PROCESSED_AND_ZERO_LEAKAGE_SPLIT"
    })

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print("Updated dataset_manifest.json with Drebin-215 genuine provenance.")


if __name__ == "__main__":
    prepare_genuine_android_data()

"""
Inspects the genuine Drebin-215 dataset for column alignment,
data types, duplicate vectors, label mapping, and feature completeness.
"""

import pandas as pd
import numpy as np
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_PATH = BASE_DIR / "data" / "raw" / "drebin_215_genuine_android_malware.csv"

# Target 26 critical permissions expected by ScamScope
CRITICAL_PERMISSIONS = [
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


def inspect_drebin():
    print(f"Inspecting Drebin dataset at {RAW_PATH}...")
    df = pd.read_csv(RAW_PATH, low_memory=False)
    print(f"Shape: {df.shape[0]} rows, {df.shape[1]} columns")

    target_col = "class"
    print(f"Target column '{target_col}' distribution:")
    print(df[target_col].value_counts())

    # Map column names in Drebin
    drebin_cols = list(df.columns)
    mapping = {}
    missing_in_drebin = []

    for perm in CRITICAL_PERMISSIONS:
        short_name = perm.split(".")[-1]
        matched = None
        for col in drebin_cols:
            if col == perm or col == short_name or col.endswith("." + short_name):
                matched = col
                break
        if matched:
            mapping[perm] = matched
        else:
            missing_in_drebin.append(perm)

    print(f"\nPermissions successfully mapped: {len(mapping)} / {len(CRITICAL_PERMISSIONS)}")
    for k, v in mapping.items():
        print(f"  {k} -> '{v}'")

    if missing_in_drebin:
        print(f"\nPermissions missing in Drebin (will default to 0 for legacy benchmark): {missing_in_drebin}")

    # Check data types and values in mapped columns
    print("\nValue distributions in sample mapped columns:")
    for perm in list(mapping.keys())[:5]:
        col = mapping[perm]
        print(f"  {col}: {df[col].unique()}")

    # Check target mapping: 'B' -> 0 (Benign), 'S' -> 1 (Malicious)
    y = df[target_col].apply(lambda x: 1 if str(x).strip().upper() == "S" else 0)
    print(f"\nBinary target distribution: 0={sum(y==0)}, 1={sum(y==1)} (Malware ratio: {y.mean():.4f})")

    # Check duplicate rows on mapped permissions
    feature_df = pd.DataFrame()
    for perm in CRITICAL_PERMISSIONS:
        if perm in mapping:
            # ensure binary 0/1
            feature_df[perm] = pd.to_numeric(df[mapping[perm]], errors="coerce").fillna(0).astype(int)
        else:
            feature_df[perm] = 0

    feature_df["is_malicious"] = y
    total_rows = len(feature_df)
    unique_rows = len(feature_df.drop_duplicates())
    print(f"\nExact duplicate rows across all 26 permissions + label: {total_rows - unique_rows} duplicate rows ({unique_rows} unique patterns)")

    # Vector conflict check: identical permission vector with conflicting labels (0 and 1)
    feature_only = feature_df[CRITICAL_PERMISSIONS]
    conflicts = feature_df.groupby(CRITICAL_PERMISSIONS)["is_malicious"].nunique()
    conflicting_vectors = (conflicts > 1).sum()
    print(f"Feature vectors that appear with conflicting labels (both Benign and Malicious): {conflicting_vectors}")


if __name__ == "__main__":
    inspect_drebin()

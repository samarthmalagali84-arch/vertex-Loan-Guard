"""
ScamScope — Android Feature Loader for FinDroid-BD-400 & MH-100K Benchmarks
Loads, standardizes, and evaluates external Android malware/security corpora
with strict vector and sample separation (zero train/val/test leakage)
and end-to-end provenance recording in generated metadata.
"""

import json
from pathlib import Path
from typing import Dict, Any, Tuple, Optional

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    precision_score, recall_score, f1_score, roc_auc_score,
    confusion_matrix, classification_report
)

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "data" / "processed" / "android_security"
MANIFEST_PATH = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"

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
STANDARD_SECURITY_FEATURES = PERMISSIONS_FEATURE_SET



def load_findroid_features(
    split: bool = True,
    test_size: float = 0.15,
    val_size: float = 0.15,
    random_state: int = 42
) -> Dict[str, Any]:
    """
    Loads the FinDroid-BD-400 Android FinTech and Banking-Trojan Dataset (311 samples),
    maps manifest permissions into the standardized 26 Model A feature columns,
    preserves complete provenance metadata, and generates leakage-free train/val/test splits.
    """
    csv_path = PROCESSED_DIR / "findroid_bd_400.csv"
    if not csv_path.exists():
        raise FileNotFoundError(f"FinDroid processed dataset not found at {csv_path}")

    df_raw = pd.read_csv(csv_path)
    total_records = len(df_raw)

    # 1. Map columns to the 26 standard permissions
    cols = df_raw.columns
    feature_matrix = {}
    for perm in PERMISSIONS_FEATURE_SET:
        short_name = perm.split(".")[-1]
        matching_cols = [c for c in cols if c == perm or c.endswith("." + short_name) or c.endswith("Manifest.permission." + short_name)]
        if matching_cols:
            # If any matching permission column is > 0, set to 1
            combined_series = pd.to_numeric(df_raw[matching_cols[0]], errors="coerce").fillna(0).astype(int)
            for other_col in matching_cols[1:]:
                combined_series = combined_series | pd.to_numeric(df_raw[other_col], errors="coerce").fillna(0).astype(int)
            feature_matrix[perm] = combined_series
        else:
            feature_matrix[perm] = np.zeros(total_records, dtype=int)

    df_features = pd.DataFrame(feature_matrix)

    # 2. Extract binary target: class_label_x == 'malicious' -> 1, 'benign' -> 0
    raw_label = df_raw["class_label_x"].astype(str).str.strip().str.lower()
    df_features["is_malicious"] = (raw_label == "malicious").astype(int)

    # 3. Attach metadata & provenance columns
    df_features["sample_id"] = df_raw.get("sample_id_x", df_raw.index.astype(str))
    df_features["sha256"] = df_raw.get("sha256", "")
    df_features["package_name"] = df_raw.get("package_name", "")
    df_features["app_name"] = df_raw.get("app_name", "")
    df_features["provenance_tag"] = "third_party_real"
    df_features["provenance_type"] = "third_party_real_android_benchmark"
    df_features["dataset_kind"] = "real_android_malware_benchmark"
    df_features["is_synthetic"] = False
    df_features["license"] = "MIT"
    df_features["dataset_id"] = "findroid_bd_400_v1"

    provenance_meta = {
        "dataset_id": "findroid_bd_400_v1",
        "dataset_name": "FinDroid-BD-400 Android FinTech and Banking-Trojan Dataset",
        "provenance_type": "third_party_real_android_benchmark",
        "provenance_tag": "third_party_real",
        "is_synthetic": False,
        "license": "MIT",
        "total_records": total_records,
        "class_distribution": {
            "malicious": int((df_features["is_malicious"] == 1).sum()),
            "benign": int((df_features["is_malicious"] == 0).sum())
        },
        "feature_count": len(PERMISSIONS_FEATURE_SET),
        "source_archive": "findroid-bd-400-master.zip"
    }

    if not split:
        return {"data": df_features, "metadata": provenance_meta}

    # 4. Stratified Split into Train, Val, Test with zero leakage
    train_val_df, test_df = train_test_split(
        df_features,
        test_size=test_size,
        random_state=random_state,
        stratify=df_features["is_malicious"]
    )

    relative_val_size = val_size / (1.0 - test_size)
    train_df, val_df = train_test_split(
        train_val_df,
        test_size=relative_val_size,
        random_state=random_state,
        stratify=train_val_df["is_malicious"]
    )

    # Verify zero overlap in samples
    train_ids = set(train_df["sample_id"])
    val_ids = set(val_df["sample_id"])
    test_ids = set(test_df["sample_id"])

    assert len(train_ids.intersection(val_ids)) == 0, "Leakage detected between FinDroid train and val"
    assert len(train_ids.intersection(test_ids)) == 0, "Leakage detected between FinDroid train and test"
    assert len(val_ids.intersection(test_ids)) == 0, "Leakage detected between FinDroid val and test"

    split_meta = {
        **provenance_meta,
        "train_samples": len(train_df),
        "val_samples": len(val_df),
        "test_samples": len(test_df),
        "train_val_test_separated": True,
        "split_ratios": {
            "train": round(len(train_df) / total_records, 4),
            "val": round(len(val_df) / total_records, 4),
            "test": round(len(test_df) / total_records, 4)
        }
    }

    return {
        "train": train_df.reset_index(drop=True),
        "val": val_df.reset_index(drop=True),
        "test": test_df.reset_index(drop=True),
        "features": PERMISSIONS_FEATURE_SET,
        "target": "is_malicious",
        "metadata": split_meta
    }


def load_mh100k_features(
    split: bool = True,
    test_size: float = 0.15,
    val_size: float = 0.15,
    random_state: int = 42
) -> Dict[str, Any]:
    """
    Loads the MH-100K Android Malware Historical Benchmark labels and provenance (101,975 samples),
    parses application package identifiers, ground-truth malware class, and VT detections,
    preserves complete provenance metadata, and generates train/val/test splits.
    """
    csv_path = PROCESSED_DIR / "mh_100k_labels.csv"
    if not csv_path.exists():
        raise FileNotFoundError(f"MH-100K processed dataset not found at {csv_path}")

    # Read low memory CSV
    df_raw = pd.read_csv(csv_path, low_memory=False)
    total_records = len(df_raw)

    # Parse key columns
    parsed_records = []
    first_col_name = df_raw.columns[0]
    
    # Check if first column is the composite comma string or if already parsed
    sample_first = str(df_raw[first_col_name].iloc[0])
    has_composite = "," in sample_first

    if has_composite:
        # Extract fields from the composite string: id, sha256, app_name, package_name, api_min, api, vt_detection, class, vt_mal, az_mal
        parts = df_raw[first_col_name].astype(str).str.split(",", n=9, expand=True)
        sha256 = parts[1] if parts.shape[1] > 1 else ""
        app_name = parts[2] if parts.shape[1] > 2 else ""
        package_name = parts[3] if parts.shape[1] > 3 else ""
        vt_detection = pd.to_numeric(parts[6] if parts.shape[1] > 6 else 0, errors="coerce").fillna(0).astype(int)
        class_label = pd.to_numeric(parts[7] if parts.shape[1] > 7 else 0, errors="coerce").fillna(0).astype(int)
    else:
        sha256 = df_raw.get("SHA256", df_raw.get("sha256", ""))
        app_name = df_raw.get("NOME", df_raw.get("app_name", ""))
        package_name = df_raw.get("PACOTE", df_raw.get("package_name", ""))
        vt_detection = pd.to_numeric(df_raw.get("vt_detection", 0), errors="coerce").fillna(0).astype(int)
        class_label = pd.to_numeric(df_raw.get("CLASS", df_raw.get("class", 0)), errors="coerce").fillna(0).astype(int)

    is_malicious = (class_label > 0).astype(int)

    df_clean = pd.DataFrame({
        "sample_index": df_raw.index,
        "sha256": sha256,
        "app_name": app_name,
        "package_name": package_name,
        "vt_detection": vt_detection,
        "malware_class": class_label,
        "is_malicious": is_malicious,
        "provenance_tag": "third_party_historical_benchmark",
        "provenance_type": "third_party_historical_android_malware_benchmark",
        "dataset_kind": "android_malware_benchmark",
        "is_synthetic": False,
        "license": "CC BY 4.0",
        "dataset_id": "mh_100k_android_malware_v1"
    })

    provenance_meta = {
        "dataset_id": "mh_100k_android_malware_v1",
        "dataset_name": "MH-100K Android Malware Historical Benchmark",
        "provenance_type": "third_party_historical_android_malware_benchmark",
        "provenance_tag": "third_party_historical_benchmark",
        "is_synthetic": False,
        "license": "CC BY 4.0",
        "total_records": total_records,
        "class_distribution": {
            "malicious": int((df_clean["is_malicious"] == 1).sum()),
            "benign": int((df_clean["is_malicious"] == 0).sum())
        },
        "source_archive": "MH-100K-dataset.zip"
    }

    if not split:
        return {"data": df_clean, "metadata": provenance_meta}

    train_val_df, test_df = train_test_split(
        df_clean,
        test_size=test_size,
        random_state=random_state,
        stratify=df_clean["is_malicious"]
    )

    relative_val_size = val_size / (1.0 - test_size)
    train_df, val_df = train_test_split(
        train_val_df,
        test_size=relative_val_size,
        random_state=random_state,
        stratify=train_val_df["is_malicious"]
    )

    # Verify zero overlap
    train_idx = set(train_df["sample_index"])
    val_idx = set(val_df["sample_index"])
    test_idx = set(test_df["sample_index"])

    assert len(train_idx.intersection(val_idx)) == 0, "Leakage detected between MH-100K train and val"
    assert len(train_idx.intersection(test_idx)) == 0, "Leakage detected between MH-100K train and test"
    assert len(val_idx.intersection(test_idx)) == 0, "Leakage detected between MH-100K val and test"

    split_meta = {
        **provenance_meta,
        "train_samples": len(train_df),
        "val_samples": len(val_df),
        "test_samples": len(test_df),
        "train_val_test_separated": True,
        "split_ratios": {
            "train": round(len(train_df) / total_records, 4),
            "val": round(len(val_df) / total_records, 4),
            "test": round(len(test_df) / total_records, 4)
        }
    }

    return {
        "train": train_df.reset_index(drop=True),
        "val": val_df.reset_index(drop=True),
        "test": test_df.reset_index(drop=True),
        "target": "is_malicious",
        "metadata": split_meta
    }


def evaluate_model_on_benchmark(model, dataset_split: pd.DataFrame, feature_cols=None) -> Dict[str, Any]:
    """
    Evaluates an existing trained model on a held-out benchmark split
    and returns standardized metrics with confusion matrix and false positive/negative rates.
    """
    if feature_cols is None:
        feature_cols = PERMISSIONS_FEATURE_SET

    X = dataset_split[feature_cols]
    y = dataset_split["is_malicious"]

    preds = model.predict(X)
    probs = model.predict_proba(X)[:, 1] if hasattr(model, "predict_proba") else preds

    prec = precision_score(y, preds, zero_division=0)
    rec = recall_score(y, preds, zero_division=0)
    f1 = f1_score(y, preds, zero_division=0)
    try:
        auc = roc_auc_score(y, probs)
    except Exception:
        auc = None

    cm = confusion_matrix(y, preds)
    tn, fp, fn, tp = cm.ravel() if cm.size == 4 else (0, 0, 0, 0)
    fpr = float(round(fp / (fp + tn), 4)) if (fp + tn) > 0 else 0.0
    fnr = float(round(fn / (fn + tp), 4)) if (fn + tp) > 0 else 0.0

    return {
        "test_samples": len(dataset_split),
        "precision": float(round(prec, 4)),
        "recall": float(round(rec, 4)),
        "f1_score": float(round(f1, 4)),
        "roc_auc": float(round(auc, 4)) if auc is not None else None,
        "confusion_matrix": {
            "true_negatives": int(tn),
            "false_positives": int(fp),
            "false_negatives": int(fn),
            "true_positives": int(tp)
        },
        "false_positive_rate": fpr,
        "false_negative_rate": fnr
    }

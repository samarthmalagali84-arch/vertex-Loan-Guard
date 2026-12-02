"""
Local integration for the three attached third-party corpus archives.

This pipeline performs no downloads and sends no data to external services.
It normalizes only the extracted local files and records evidence provenance.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd


BASE_DIR = Path(__file__).resolve().parent.parent
RAW_ROOT = BASE_DIR / "data" / "raw" / "third_party"
PROCESSED_ROOT = BASE_DIR / "data" / "processed"
MANIFEST_PATH = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"


def integrate_findroid():
    root = RAW_ROOT / "findroid_bd_400" / "findroid-bd-400-master"
    release = root / "data" / "releases" / "v1.0.0"
    dataset = release / "findroid_bd_v1.0.0_dataset.csv"
    labels = release / "findroid_bd_v1.0.0_label.csv"
    if not dataset.exists() or not labels.exists():
        return None

    features = pd.read_csv(dataset)
    label_df = pd.read_csv(labels)
    sha_col = next((c for c in features.columns if c.lower() == "sha256"), None)
    if sha_col:
        merged = features.merge(label_df, on=sha_col, how="left")
    else:
        merged = features.merge(label_df, left_index=True, right_index=True, how="left")
    merged = merged.assign(
        provenance_tag="third_party_real",
        dataset_kind="real_android_malware_benchmark",
        is_synthetic=False,
        license="MIT",
    )

    out_dir = PROCESSED_ROOT / "android_security"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "findroid_bd_400.csv"
    merged.to_csv(out_path, index=False)
    return len(merged), out_path


def integrate_killerloanapps():
    root = RAW_ROOT / "killerloanapps" / "killerloanapps-main"
    apps_path = root / "data" / "apps.json"
    scores_path = root / "data" / "scores.json"
    if not apps_path.exists():
        return None

    apps_payload = json.loads(apps_path.read_text(encoding="utf-8"))
    apps = pd.DataFrame(apps_payload.get("apps", []))
    if scores_path.exists():
        scores_payload = json.loads(scores_path.read_text(encoding="utf-8"))
        scores = pd.DataFrame(scores_payload.get("scores", []))
        if not scores.empty:
            score_cols = [c for c in scores.columns if c not in {"title", "rating"}]
            apps = apps.merge(scores[score_cols], on=["jurisdiction", "app_id"], how="left")

    apps = apps.assign(
        provenance_tag="third_party_historical_or_live",
        dataset_kind="storefront_risk_signals",
        is_synthetic=False,
        license_status="not_disclosed_in_archive",
        fraud_verdict="not_proven",
        evidence_caveat="Risk scores are public-listing metadata signals, not proof of fraud or abusive conduct.",
    )

    out_dir = PROCESSED_ROOT / "app_risk_signals"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "killerloanapps_storefront_signals.csv"
    apps.to_csv(out_path, index=False)
    return len(apps), out_path


def integrate_mh100k():
    root = RAW_ROOT / "mh_100k" / "Malware-Hunter-MH-100K-dataset-1de7ca0"
    labels_path = root / "mh_100k_labels.csv"
    vt_path = root / "mh_100k_vt_labels.csv"
    if not labels_path.exists():
        return None

    labels = pd.read_csv(labels_path, sep=";", low_memory=False)
    vt_labels = pd.read_csv(vt_path, sep=",", low_memory=False) if vt_path.exists() else None
    if vt_labels is not None:
        labels = labels.merge(vt_labels, how="left", left_index=True, right_index=True, suffixes=("", "_vt"))

    labels["provenance_tag"] = "third_party_historical_benchmark"
    labels["dataset_kind"] = "android_malware_benchmark"
    labels["is_synthetic"] = False
    labels["license"] = "CC BY 4.0"

    out_dir = PROCESSED_ROOT / "android_security"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "mh_100k_labels.csv"
    labels.to_csv(out_path, index=False)
    return len(labels), out_path


def update_manifest(results):
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8-sig")) if MANIFEST_PATH.exists() else {
        "manifest_version": "2.0.0",
        "datasets": {},
    }

    findroid_count = results["findroid"][0] if results["findroid"] else 0
    killer_count = results["killerloanapps"][0] if results["killerloanapps"] else 0
    mh_count = results["mh_100k"][0] if results["mh_100k"] else 0

    manifest["manifest_version"] = "3.0.0"
    manifest["last_updated"] = datetime.now(timezone.utc).isoformat()
    datasets = manifest.setdefault("datasets", {})
    datasets["findroid_bd_400"] = {
        "dataset_id": "findroid_bd_400_v1",
        "name": "FinDroid-BD-400 Android FinTech and Banking-Trojan Dataset",
        "provenance_type": "third_party_real_android_benchmark",
        "is_synthetic": False,
        "sources": ["Local attached archive: findroid-bd-400-master.zip"],
        "licenses": ["MIT"],
        "record_count": findroid_count,
        "intended_use": "Training and evaluation of static Android fintech/malware security features.",
        "limitations": "Research corpus; the release manifest explicitly notes simulated artifact hashes. It is not evidence of lending fraud.",
        "processed_file": "android_security/findroid_bd_400.csv",
    }
    datasets["killerloanapps_tracker"] = {
        "dataset_id": "killerloanapps_tracker_v2026",
        "name": "KillerLoanApps Multi-Jurisdiction Storefront Risk-Signal Tracker",
        "provenance_type": "third_party_historical_and_live_storefront_signals",
        "is_synthetic": False,
        "sources": ["Local attached archive: killerloanapps-main.zip"],
        "licenses": ["Not disclosed in attached archive"],
        "record_count": killer_count,
        "intended_use": "Historical and live evidence review for app-listing metadata and permission-risk signals.",
        "limitations": "Scores are risk signals, not verdicts. Listing reports and historical deletions do not prove fraud, harassment, or illegal conduct.",
        "processed_file": "app_risk_signals/killerloanapps_storefront_signals.csv",
    }
    datasets["mh_100k_android_malware"] = {
        "dataset_id": "mh_100k_android_malware_v1",
        "name": "MH-100K Android Malware Historical Benchmark",
        "provenance_type": "third_party_historical_android_malware_benchmark",
        "is_synthetic": False,
        "sources": ["Local attached archive: MH-100K-dataset.zip", "AndroZoo", "VirusTotal metadata"],
        "licenses": ["CC BY 4.0"],
        "record_count": mh_count,
        "intended_use": "Historical Android malware feature and benchmark research.",
        "limitations": "Historical samples span 2010-2022 and do not identify loan-app fraud or lending misconduct.",
        "processed_file": "android_security/mh_100k_labels.csv",
    }

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    results = {
        "findroid": integrate_findroid(),
        "killerloanapps": integrate_killerloanapps(),
        "mh_100k": integrate_mh100k(),
    }
    update_manifest(results)
    for name, result in results.items():
        if result:
            print(f"{name}: {result[0]} rows -> {result[1]}")
        else:
            print(f"{name}: attached source not found")


if __name__ == "__main__":
    main()

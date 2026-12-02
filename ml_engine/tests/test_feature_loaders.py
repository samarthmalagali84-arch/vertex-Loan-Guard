"""
ScamScope Python Integration Tests: Feature Loaders & Safeguards
Validates:
1. FinDroid-BD-400 feature loading, 26 standard features, zero-leakage splits, and provenance.
2. MH-100K feature loading, zero-leakage splits, and provenance.
3. Safe KillerLoanApps evidence loader and no-fraud-verdict safeguards.
4. Threat dataset acquirer local-only mode (no network calls, urllib removed).
"""

import sys
from pathlib import Path
import unittest

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from pipelines.android_feature_loader import (
    load_findroid_features,
    load_mh100k_features,
    STANDARD_SECURITY_FEATURES
)
from engine.killerloanapps_loader import KillerLoanAppsEvidenceLoader, EVIDENCE_DISCLAIMER


class TestScamScopeFeatureLoaders(unittest.TestCase):
    def test_01_findroid_features_and_split(self):
        result = load_findroid_features(split=True)
        self.assertIn("train", result)
        self.assertIn("val", result)
        self.assertIn("test", result)
        self.assertIn("features", result)
        self.assertIn("metadata", result)

        self.assertEqual(len(result["features"]), 26)
        self.assertEqual(result["features"], STANDARD_SECURITY_FEATURES)

        train_df = result["train"]
        val_df = result["val"]
        test_df = result["test"]

        # Total rows must be 311
        total_rows = len(train_df) + len(val_df) + len(test_df)
        self.assertEqual(total_rows, 311, f"FinDroid row count expected 311, got {total_rows}")

        # Check target column
        for df in [train_df, val_df, test_df]:
            self.assertIn("is_malicious", df.columns)
            for feat in STANDARD_SECURITY_FEATURES:
                self.assertIn(feat, df.columns)

        # Zero leakage: ensure disjoint sample_id across splits
        train_ids = set(train_df["sample_id"])
        val_ids = set(val_df["sample_id"])
        test_ids = set(test_df["sample_id"])

        self.assertEqual(len(train_ids & val_ids), 0, "Train and Val splits must not overlap")
        self.assertEqual(len(train_ids & test_ids), 0, "Train and Test splits must not overlap")
        self.assertEqual(len(val_ids & test_ids), 0, "Val and Test splits must not overlap")

        # Provenance verification
        prov = result["metadata"]
        self.assertEqual(prov["provenance_type"], "third_party_real_android_benchmark")
        self.assertEqual(prov["license"], "MIT")
        self.assertFalse(prov["is_synthetic"])

    def test_02_mh100k_features_and_split(self):
        result = load_mh100k_features(split=True)
        self.assertIn("train", result)
        self.assertIn("val", result)
        self.assertIn("test", result)
        self.assertIn("metadata", result)

        train_df = result["train"]
        val_df = result["val"]
        test_df = result["test"]

        # Total rows must be 101,975
        total_rows = len(train_df) + len(val_df) + len(test_df)
        self.assertEqual(total_rows, 101975, f"MH-100K row count expected 101975, got {total_rows}")

        # Check columns
        for df in [train_df, val_df, test_df]:
            self.assertIn("is_malicious", df.columns)
            self.assertIn("sha256", df.columns)

        # Zero leakage: ensure disjoint sample_index across splits
        train_indices = set(train_df["sample_index"])
        val_indices = set(val_df["sample_index"])
        test_indices = set(test_df["sample_index"])

        self.assertEqual(len(train_indices & val_indices), 0, "MH-100K Train and Val must not overlap")
        self.assertEqual(len(train_indices & test_indices), 0, "MH-100K Train and Test must not overlap")
        self.assertEqual(len(val_indices & test_indices), 0, "MH-100K Val and Test must not overlap")

        # Provenance verification
        prov = result["metadata"]
        self.assertEqual(prov["provenance_type"], "third_party_historical_android_malware_benchmark")
        self.assertEqual(prov["license"], "CC BY 4.0")
        self.assertFalse(prov["is_synthetic"])

    def test_03_killerloanapps_safeguards(self):
        loader = KillerLoanAppsEvidenceLoader()
        self.assertEqual(loader.total_records, 1476, f"Expected 1476 records, got {loader.total_records}")

        # Unmatched query
        res_unmatched = loader.lookup_signals("com.nonexistent.arbitrary.fakeapp")
        self.assertFalse(res_unmatched["matched"])
        self.assertEqual(res_unmatched["fraud_verdict"], "not_proven")
        self.assertFalse(res_unmatched["is_fraud"])
        self.assertEqual(res_unmatched["evidence_nature"], "EXPOSURE_RISK_SIGNAL_ONLY")
        self.assertIn("Risk signals are not fraud verdicts", res_unmatched["disclaimer"])

        # Matched query
        sample_pkg = next(iter(loader.by_package.keys()))
        res_matched = loader.lookup_signals(package_name=sample_pkg)
        self.assertTrue(res_matched["matched"])
        self.assertEqual(res_matched["fraud_verdict"], "not_proven", "Matched record MUST NOT declare fraud verdict")
        self.assertFalse(res_matched["is_fraud"], "Matched record MUST NOT declare is_fraud=True")
        self.assertEqual(res_matched["evidence_nature"], "EXPOSURE_RISK_SIGNAL_ONLY")
        self.assertIn("Risk signals are not fraud verdicts", res_matched["disclaimer"])

    def test_04_acquire_threat_datasets_is_local_only(self):
        script_path = BASE_DIR / "pipelines" / "acquire_threat_datasets.py"
        with open(script_path, "r", encoding="utf-8") as f:
            code = f.read()

        # urllib.request must not be imported
        self.assertNotIn("urllib.request", code)
        self.assertIn("External dataset downloads are permanently disabled", code)
        self.assertIn("integrate_local_datasets", code)


if __name__ == "__main__":
    unittest.main()

"""
ScamScope — Safe KillerLoanApps Evidence Loader for App-Risk Analysis
Provides safe lookup for multi-jurisdiction storefront risk signals.

CRITICAL EVIDENCE SAFEGUARDS:
- Scores and listing reports are RISK SIGNALS ONLY, never fraud verdicts.
- Never labels an application as proven fraudulent.
- Does not expose or generate a binary fraud verdict.
- All outputs are exposure evidence requiring corroboration.
"""

from pathlib import Path
from typing import Dict, Any, Optional
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
CSV_PATH = BASE_DIR / "data" / "processed" / "app_risk_signals" / "killerloanapps_storefront_signals.csv"

EVIDENCE_DISCLAIMER = (
    "Risk signals are not fraud verdicts. Storefront listing reports, risk scores, "
    "and historical deletions do not prove fraud, harassment, or illegal conduct. "
    "Treat all outputs as exposure evidence requiring corroboration."
)


class KillerLoanAppsEvidenceLoader:
    def __init__(self, csv_path: Optional[Path] = None):
        self.csv_path = csv_path or CSV_PATH
        self.df = None
        self.by_package = {}
        self.by_title = {}
        self._load()

    def _load(self):
        if not self.csv_path.exists():
            return

        self.df = pd.read_csv(self.csv_path, low_memory=False)
        for _, row in self.df.iterrows():
            pkg = str(row.get("app_id", "")).strip().lower()
            title = str(row.get("title", "")).strip().lower()
            rec = row.to_dict()

            # Ensure strict evidence safeguards on every loaded record
            rec["fraud_verdict"] = "not_proven"
            rec["is_fraud"] = False
            rec["evidence_caveat"] = EVIDENCE_DISCLAIMER

            if pkg:
                self.by_package[pkg] = rec
            if title:
                self.by_title[title] = rec

    @property
    def total_records(self) -> int:
        return len(self.df) if self.df is not None else 0

    def lookup_signals(
        self,
        package_name: Optional[str] = None,
        app_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Safely look up storefront risk signals for an app by package name or title.
        Guarantees that no binary fraud verdict is generated or exposed.
        """
        match = None
        if package_name:
            match = self.by_package.get(package_name.strip().lower())
        if not match and app_name:
            match = self.by_title.get(app_name.strip().lower())

        if not match:
            return {
                "matched": False,
                "signals_found": False,
                "evidence_nature": "EXPOSURE_RISK_SIGNAL_ONLY",
                "fraud_verdict": "not_proven",
                "is_fraud": False,
                "provenance_type": "third_party_historical_and_live_storefront_signals",
                "license_status": "not_disclosed_in_archive",
                "disclaimer": EVIDENCE_DISCLAIMER
            }

        # Safe extraction without binary fraud verdict
        score = match.get("score")
        if pd.isna(score):
            score = None
        elif isinstance(score, (int, float)):
            score = float(score)

        return {
            "matched": True,
            "signals_found": True,
            "evidence_nature": "EXPOSURE_RISK_SIGNAL_ONLY",
            "fraud_verdict": "not_proven",
            "is_fraud": False,
            "package_name": match.get("app_id"),
            "app_title": match.get("title"),
            "jurisdiction": match.get("jurisdiction"),
            "storefront_risk_score": score,
            "ratings": match.get("ratings") if not pd.isna(match.get("ratings")) else None,
            "min_installs": match.get("min_installs") if not pd.isna(match.get("min_installs")) else None,
            "developer_id": match.get("developer_id") if not pd.isna(match.get("developer_id")) else None,
            "developer_email": match.get("developer_email") if not pd.isna(match.get("developer_email")) else None,
            "developer_website": match.get("developer_website_x") if not pd.isna(match.get("developer_website_x")) else None,
            "provenance_tag": "third_party_historical_or_live",
            "provenance_type": "third_party_historical_and_live_storefront_signals",
            "dataset_kind": "storefront_risk_signals",
            "license_status": "not_disclosed_in_archive",
            "is_synthetic": False,
            "disclaimer": EVIDENCE_DISCLAIMER
        }


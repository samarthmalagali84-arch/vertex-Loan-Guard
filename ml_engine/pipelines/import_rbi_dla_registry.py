"""
ScamScope — RBI Digital Lending App (DLA) Registry Normalizer & Importer
Reads the official Excel spreadsheet: ml_engine/data/raw/rbi/Digital Lending App.xlsx
Extracts all 2,930 records, resolves merged cells via forward-fill, parses platform URLs,
extracts Android package IDs, and exports to ml_engine/data/authoritative/rbi_dla_registry.json.

Do NOT modify or delete the original Excel file.
"""

import re
import json
from pathlib import Path
from datetime import datetime, timezone
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_EXCEL_PATH = BASE_DIR / "data" / "raw" / "rbi" / "Digital Lending App.xlsx"
OUTPUT_JSON_PATH = BASE_DIR / "data" / "authoritative" / "rbi_dla_registry.json"
MANIFEST_PATH = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"


def extract_package_id(url: str) -> str:
    """Extracts canonical Android package ID from Google Play Store URLs."""
    if not isinstance(url, str):
        return None
    url_clean = url.strip()
    match = re.search(r'[?&]id=([a-zA-Z0-9_.]+)', url_clean)
    if match:
        pkg = match.group(1).rstrip('&').strip()
        # Verify valid Java package name syntax
        if re.match(r'^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$', pkg):
            return pkg
    return None


def clean_str(val) -> str:
    """Cleans whitespace and handles NaN/float values gracefully."""
    if pd.isna(val) or val is None:
        return None
    s = str(val).strip()
    # Normalize unicode replacement characters
    s = s.replace('\ufffd', '-')
    return s if len(s) > 0 else None


def import_registry():
    print("=" * 70)
    print("SCAMSCOPE — RBI DIGITAL LENDING APP REGISTRY IMPORT")
    print("=" * 70)
    print(f"Reading source workbook from: {RAW_EXCEL_PATH}")

    if not RAW_EXCEL_PATH.exists():
        raise FileNotFoundError(f"Source file not found at {RAW_EXCEL_PATH}")

    # Header is at row index 3 (4th line)
    df = pd.read_excel(RAW_EXCEL_PATH, header=3)

    # Drop leading Unnamed column if empty index
    if df.columns[0].startswith("Unnamed") and df[df.columns[0]].isnull().all():
        df = df.drop(columns=[df.columns[0]])

    print(f"Loaded {len(df)} rows across {len(df.columns)} columns.")

    # 1. Forward-fill merged columns to preserve Regulated Entity context
    df["Entity Name"] = df["Entity Name"].ffill()
    df["Website of RE"] = df["Website of RE"].ffill()
    df["Entity Type"] = df["Entity Type"].ffill()

    records = []
    android_packages = set()
    entity_counts = {}

    import_timestamp = datetime.now(timezone.utc).isoformat()

    for idx, row in df.iterrows():
        sr_no = row.get("Sr. No")
        try:
            sr_no_int = int(sr_no) if pd.notna(sr_no) else idx + 1
        except Exception:
            sr_no_int = idx + 1

        entity_name = clean_str(row.get("Entity Name"))
        website_re = clean_str(row.get("Website of RE"))
        entity_type = clean_str(row.get("Entity Type"))
        dla_name = clean_str(row.get("Name of the DLA"))
        lsp_owner = clean_str(row.get("Name of the owner of DLA (Self-owned/ name of LSP in case DLA is of LSP)"))
        platform = clean_str(row.get("Available on (Website/ Name of app store)"))
        link_dla = clean_str(row.get("Link to DLA"))
        grievance_officer = clean_str(row.get("Name of Grievance Redressal Officer"))
        grievance_email = clean_str(row.get("Email id of Grievance Redressal Officer"))
        grievance_phone = clean_str(row.get("Telephone number of Grievance Redressal Officer"))
        grievance_mobile = clean_str(row.get("Mobile number of Grievance Redressal Officer"))

        package_id = extract_package_id(link_dla) if link_dla else None
        if package_id:
            android_packages.add(package_id)

        if entity_name:
            entity_counts[entity_name] = entity_counts.get(entity_name, 0) + 1

        rec = {
            "sr_no": sr_no_int,
            "lender_name": entity_name,
            "lender_website": website_re,
            "entity_type": entity_type or "NBFC",
            "app_name": dla_name,
            "owner_lsp_name": lsp_owner,
            "is_self_owned": bool(lsp_owner and "self" in lsp_owner.lower()),
            "platform": platform,
            "store_url": link_dla,
            "package_name": package_id,
            "grievance_officer": grievance_officer,
            "grievance_email": grievance_email,
            "grievance_phone": grievance_phone,
            "grievance_mobile": grievance_mobile,
            "source": "RBI Directory of Digital Lending Apps deployed by Regulated Entities (Banks and NBFCs)",
            "source_type": "OFFICIAL_REGULATORY_DISCLOSURE",
            "imported_at": import_timestamp
        }
        records.append(rec)

    OUTPUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2, ensure_ascii=False)

    print(f"\nImport Completed Successfully:")
    print(f" - Total DLA records written: {len(records)}")
    print(f" - Unique Regulated Entities: {len(entity_counts)}")
    print(f" - Direct Android apps identified: {sum(1 for r in records if r['package_name'] is not None)}")
    print(f" - Unique Android Package IDs: {len(android_packages)}")
    print(f" - Output JSON: {OUTPUT_JSON_PATH}")

    # Update dataset manifest
    if MANIFEST_PATH.exists():
        with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        manifest["datasets"]["rbi_authoritative_registry"].update({
            "record_count": len(records),
            "unique_entities_count": len(entity_counts),
            "android_packages_indexed": len(android_packages),
            "status": "AUTHENTIC_RBI_REGISTRY_INDEXED",
            "last_inspected": import_timestamp,
            "source_file": "ml_engine/data/raw/rbi/Digital Lending App.xlsx"
        })
        with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)
        print("Updated dataset_manifest.json with RBI DLA registry metrics.")


if __name__ == "__main__":
    import_registry()

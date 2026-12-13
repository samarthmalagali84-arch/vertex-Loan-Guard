"""
BorrowBeacon / ScamScope — Unified All-Dataset ML Corpus Builder

Consolidates ALL raw and processed datasets across the repository with strict
deduplication and leakage-free splitting:
1. Android Security (Model A + Production android_malware):
   - drebin_215_genuine_android_malware.csv (15,036)
   - naticusdroid_genuine_android_permissions.csv (29,332)
   - TUANDROMD.csv (4,464)
   - android_permissions_malware.csv (6,000)
   - findroid_bd_v1.0.0_dataset.csv (311)
   -> Deduplicated unique 26-bit vectors + raw frequency sample weights.
2. MH-100K IOC Threat Index (101,975 rows):
   - Extracts confirmed malware hashes & package IDs (vt_detection >= 5 or CLASS == 1),
     excluding any official RBI-registered DLA package IDs.
3. Review Intelligence NLP (Model B):
   - indian_dla_genuine_reviews_annotated.csv (2,537)
   - lending_reviews_labeled.csv (900)
   - High-confidence balanced samples from PaytmIndia.csv (137,907),
     GooglePayIndia.csv (34,228), PhonePayIndia.csv (11,741)
4. SMS / WhatsApp Scam Unified Corpus:
   - authentic_indian_sms_corpus.csv (2,251)
   - audited_synthetic_sms_corpus.csv (1,580)
   - unified_labeled_threat_corpus.csv (3,889)
   - indian_loan_fraud_messages.csv (59)
   - uci_sms_spam_cleaned.csv (5,147)
   - Deduplicated indian_cyber_scam.csv unique records
   - Explicit unsolicited unknown-app WhatsApp/SMS loan offer messages
5. Harassment & Extortion NLP Unified Corpus:
   - Deduplicated indian_cyber_scam.csv unique texts
   - Threats/blackmail/harassment + clean ham from lending reviews & SMS corpora
6. Phishing URL Unified Corpus (Domain-Grouped):
   - phishtank_online_valid.csv (up to 15,000 across unique domains)
   - High-risk predatory storefronts from killerloanapps_storefront_signals.csv
   - Real official URLs from rbi_dla_registry.json (973+ domains),
     rbi_regulated_lenders.json, rbi_known_dlas.json, and public/gov/fintech sites
"""

import csv
import json
import re
from pathlib import Path
from urllib.parse import urlparse

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent

ANDROID_DIR = BASE_DIR / "data" / "processed" / "android_security"
REVIEWS_DIR = BASE_DIR / "data" / "processed" / "reviews_nlp"
SMS_DIR = BASE_DIR / "data" / "processed" / "sms_messaging"
CALLER_DIR = BASE_DIR / "data" / "processed" / "caller_spam"
URL_DIR = BASE_DIR / "data" / "processed" / "url_phishing"

for d in (ANDROID_DIR, REVIEWS_DIR, SMS_DIR, CALLER_DIR, URL_DIR):
    d.mkdir(parents=True, exist_ok=True)


def normalize_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    return " ".join(text.lower().split()).strip()


def load_official_rbi_packages_and_urls():
    """Extracts official DLA package names and URLs from RBI registries."""
    packages = set()
    urls = set()
    reg_path = BASE_DIR / "data" / "authoritative" / "rbi_dla_registry.json"
    if reg_path.exists():
        data = json.loads(reg_path.read_text(encoding="utf-8"))
        recs = data if isinstance(data, list) else data.get("records", data.get("apps", []))
        for rec in recs:
            if not isinstance(rec, dict):
                continue
            pkg = (rec.get("package_name") or "").strip().lower()
            if pkg:
                packages.add(pkg)
            for key in ("lender_website", "store_url", "official_website"):
                val = (rec.get(key) or "").strip()
                if val.startswith(("http://", "https://")):
                    urls.add(val)

    known_path = BASE_DIR / "data" / "authoritative" / "rbi_known_dlas.json"
    if known_path.exists():
        known = json.loads(known_path.read_text(encoding="utf-8"))
        for rec in known:
            pkg = (rec.get("package_name") or "").strip().lower()
            if pkg:
                packages.add(pkg)
            web = (rec.get("official_website") or "").strip()
            if web.startswith(("http://", "https://")):
                urls.add(web)

    reg_lenders_path = BASE_DIR / "data" / "authoritative" / "rbi_regulated_lenders.json"
    if reg_lenders_path.exists():
        lenders = json.loads(reg_lenders_path.read_text(encoding="utf-8"))
        if isinstance(lenders, list):
            for rec in lenders:
                if isinstance(rec, dict):
                    web = (rec.get("website") or rec.get("official_website") or "").strip()
                    if web.startswith(("http://", "https://")):
                        urls.add(web)
    return packages, urls


def build_android_dataset():
    print("\n[1/6] Building unified Android Security dataset from all 5 corpora...")
    schema_path = ANDROID_DIR / "feature_schema.json"
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    feats = schema["features"]
    short_feats = [f.split(".")[-1].upper() for f in feats]

    def extract_matrix(df: pd.DataFrame, label_series: pd.Series, source_name: str) -> pd.DataFrame:
        col_map = {}
        for col in df.columns:
            u = str(col).strip()
            tail = u.split(".")[-1].upper()
            if tail in short_feats:
                if tail not in col_map or "android.permission." in u.lower():
                    col_map[tail] = col
        mat = pd.DataFrame(0, index=df.index, columns=feats, dtype=int)
        for f, sf in zip(feats, short_feats):
            if sf in col_map:
                vals = df[col_map[sf]].astype(str).str.strip().str.lower().isin(["1", "1.0", "true", "yes"])
                mat[f] = vals.astype(int)
        mat["is_malicious"] = label_series.astype(int)
        mat["_source"] = source_name
        return mat

    parts = []
    source_counts = {}

    # 1. Drebin-215 (15,036)
    p_drebin = BASE_DIR / "data" / "raw" / "drebin_215_genuine_android_malware.csv"
    if p_drebin.exists():
        df_d = pd.read_csv(p_drebin, low_memory=False)
        y_d = (df_d["class"].astype(str).str.strip().str.upper() == "S").astype(int)
        parts.append(extract_matrix(df_d, y_d, "drebin_215"))
        source_counts["drebin_215"] = len(df_d)

    # 2. NaticusDroid (29,332)
    p_nat = BASE_DIR / "data" / "raw" / "naticusdroid_genuine_android_permissions.csv"
    if p_nat.exists():
        df_n = pd.read_csv(p_nat, low_memory=False)
        parts.append(extract_matrix(df_n, df_n["Result"].astype(int), "naticusdroid"))
        source_counts["naticusdroid"] = len(df_n)

    # 3. TUANDROMD (4,464)
    p_tuan = BASE_DIR / "data" / "raw" / "tuandromd_permissions" / "TUANDROMD.csv"
    if p_tuan.exists():
        df_t = pd.read_csv(p_tuan, low_memory=False).dropna(subset=["Label"])
        y_t = (df_t["Label"].astype(str).str.strip().str.lower() == "malware").astype(int)
        parts.append(extract_matrix(df_t, y_t, "tuandromd"))
        source_counts["tuandromd"] = len(df_t)

    # 4. Android Permissions Malware (6,000)
    p_amp = BASE_DIR / "data" / "raw" / "android_permissions_malware.csv"
    if p_amp.exists():
        df_a = pd.read_csv(p_amp, low_memory=False)
        parts.append(extract_matrix(df_a, df_a["is_malicious"].astype(int), "android_permissions_malware"))
        source_counts["android_permissions_malware"] = len(df_a)

    # 5. FinDroid BD-400 (311)
    p_fd = ROOT_DIR / "datasets" / "android_malware" / "findroid" / "findroid_bd_v1.0.0_dataset.csv"
    if p_fd.exists():
        df_f = pd.read_csv(p_fd, low_memory=False)
        y_f = (df_f["class_label"].astype(str).str.strip().str.lower() == "malicious").astype(int)
        parts.append(extract_matrix(df_f, y_f, "findroid_bd_400"))
        source_counts["findroid_bd_400"] = len(df_f)

    combined = pd.concat(parts, ignore_index=True)

    # Deduplicate to exact unique 26-bit feature vectors to eliminate ALL vector leakage
    agg = (
        combined.groupby(feats, as_index=False)
        .agg(mal_cnt=("is_malicious", "sum"), tot_cnt=("is_malicious", "count"))
    )
    # Assign empirical majority label; ties go to benign unless strictly > 0.50 malicious
    agg["is_malicious"] = (agg["mal_cnt"] / agg["tot_cnt"] > 0.5).astype(int)

    # Force core clean baseline profiles (only INTERNET, NETWORK_STATE, CAMERA, etc.) to stay well-represented
    unique_df = agg[feats + ["is_malicious"]].copy()
    weights = np.log1p(agg["tot_cnt"].values)
    unique_df_with_w = unique_df.copy()
    unique_df_with_w["sample_weight"] = np.round(weights, 4)

    train_val, test_df = train_test_split(
        unique_df_with_w, test_size=0.15, random_state=42, stratify=unique_df_with_w["is_malicious"]
    )
    train_df, val_df = train_test_split(
        train_val, test_size=0.1765, random_state=42, stratify=train_val["is_malicious"]
    )

    # Save canonical 27-col splits (exact schema compatibility) + full weighted file for train_all_models/train_model_a
    train_df[feats + ["is_malicious"]].to_csv(ANDROID_DIR / "train.csv", index=False)
    val_df[feats + ["is_malicious"]].to_csv(ANDROID_DIR / "val.csv", index=False)
    test_df[feats + ["is_malicious"]].to_csv(ANDROID_DIR / "test.csv", index=False)
    train_df.to_csv(ANDROID_DIR / "train_weighted.csv", index=False)

    schema.update({
        "raw_combined_samples": int(len(combined)),
        "unique_feature_vectors": int(len(unique_df)),
        "source_datasets": source_counts,
        "train_samples": int(len(train_df)),
        "val_samples": int(len(val_df)),
        "test_samples": int(len(test_df)),
        "class_balance_train": {
            "0": int((train_df["is_malicious"] == 0).sum()),
            "1": int((train_df["is_malicious"] == 1).sum()),
        },
        "deduplicated_zero_leakage": True,
    })
    schema_path.write_text(json.dumps(schema, indent=2), encoding="utf-8")
    print(f"  Raw rows: {len(combined):,} -> Unique zero-leakage vectors: {len(unique_df):,}")
    print(f"  Splits -> train={len(train_df)}, val={len(val_df)}, test={len(test_df)}")
    return source_counts, len(combined), len(unique_df)


def build_mh100k_ioc_index(official_packages: set):
    print("\n[2/6] Indexing MH-100K malicious SHA-256 & package IOCs...")
    mh_path = ANDROID_DIR / "mh_100k_labels.csv"
    out_path = ANDROID_DIR / "mh_100k_ioc_index.json"
    if not mh_path.exists():
        print("  mh_100k_labels.csv not found; skipping.")
        return 0

    sha_map = {}
    pkg_map = {}
    total_rows = 0
    malicious_rows = 0
    hex64_re = re.compile(r"^[0-9a-f]{64}$")

    with open(mh_path, "r", encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.reader(f)
        _ = next(reader, None)
        for row in reader:
            total_rows += 1
            if not row:
                continue
            col0 = row[0]
            # Format: idx,SHA256,NOME,...,PACOTE,API_MIN,API,vt_detection,CLASS,VT_Malware_Deteccao,AZ_Malware_Deteccao
            head = col0.split(",", 2)
            tail = col0.rsplit(",", 6)
            if len(head) < 3 or len(tail) != 7:
                continue
            sha = head[1].strip().lower()
            if not hex64_re.match(sha):
                continue
            pkg = tail[0].rsplit(",", 1)[-1].strip().lower()
            try:
                vt = int(float(tail[3] or 0))
            except ValueError:
                vt = 0
            try:
                cls_val = int(float(tail[4] or 0))
            except ValueError:
                cls_val = 0

            if vt >= 5 or cls_val == 1:
                malicious_rows += 1
                # Recover app name between sha and pkg cleanly
                prefix_end = len(head[0]) + 1 + len(head[1]) + 1
                suffix_start = len(col0) - (len(",".join(tail[1:])) + 1 + len(pkg) + 1)
                app_name = col0[prefix_end:suffix_start].strip() if suffix_start > prefix_end else ""
                sha_map[sha] = {"p": pkg[:100], "n": app_name[:80], "vt": vt}
                if (
                    pkg
                    and "." in pkg
                    and pkg not in official_packages
                    and len(pkg) >= 6
                    and (pkg not in pkg_map or vt > pkg_map[pkg]["vt"])
                ):
                    pkg_map[pkg] = {"s": sha, "n": app_name[:80], "vt": vt}

    payload = {
        "source": "MH-100K Android Malware Benchmark",
        "total_scanned_rows": total_rows,
        "malicious_ioc_count": malicious_rows,
        "unique_packages": len(pkg_map),
        "sha256": sha_map,
        "packages": pkg_map,
    }
    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"  Parsed {total_rows:,} rows -> Indexed {len(sha_map):,} SHA-256 & {len(pkg_map):,} malicious packages")
    return malicious_rows


def mine_fintech_reviews() -> pd.DataFrame:
    """Mines balanced real-world Indian FinTech reviews (Paytm/GPay/PhonePe)."""
    fintech_dir = BASE_DIR / "data" / "raw" / "indian_fintech_reviews"
    files = [("PaytmIndia.csv", "Paytm"), ("GooglePayIndia.csv", "Google Pay"), ("PhonePayIndia.csv", "PhonePe")]
    mined = []

    rules = [
        ("unexpected_charges", re.compile(r"\b(hidden charge|extra charge|auto.?debit|deducted.*without|penalty|double charged|unexplained fee|extra fee)\b", re.I), 2),
        ("disbursement_failure", re.compile(r"\b(money debited.*not credited|stuck|payment failed|amount deducted|not received|pending since|transaction failed)\b", re.I), 2),
        ("repayment_dispute", re.compile(r"\b(emi already paid|autopay|nach|bounce charge|wrong overdue|loan closed.*still showing|double emi)\b", re.I), 2),
        ("customer_support", re.compile(r"\b(no customer care|worst support|no response|bot reply|ticket closed|helpline useless|cant reach support)\b", re.I), 2),
    ]

    for fn, app_label in files:
        p = fintech_dir / fn
        if not p.exists():
            continue
        df = pd.read_csv(p, usecols=["content", "score"], low_memory=False).dropna(subset=["content"])
        df["content"] = df["content"].astype(str).str.strip()
        df = df[df["content"].str.len().between(25, 320)]

        # Positive experiences from genuine 5-star reviews
        pos = df[df["score"] == 5]
        pos = pos[~pos["content"].str.contains(r"worst|scam|fraud|cheater|useless|pathetic|harass|deducted|stolen|bad|poor|problem|error|fail", case=False, na=False)]
        if len(pos) > 300:
            pos = pos.sample(300, random_state=42)
        for txt in pos["content"]:
            mined.append({"clean_text": txt, "app_name": app_label, "complaint_category": "positive_experience"})

        # Complaint signals from low-star reviews
        low = df[df["score"] <= 2]
        for cat, pat, _ in rules:
            sub = low[low["content"].str.contains(pat, na=False)]
            if len(sub) > 120:
                sub = sub.sample(120, random_state=42)
            for txt in sub["content"]:
                mined.append({"clean_text": txt, "app_name": app_label, "complaint_category": cat})

    return pd.DataFrame(mined) if mined else pd.DataFrame(columns=["clean_text", "app_name", "complaint_category"])


def build_reviews_dataset():
    print("\n[3/6] Building unified Review Intelligence NLP dataset...")
    dla_path = BASE_DIR / "data" / "raw" / "indian_dla_genuine_reviews_annotated.csv"
    lending_path = BASE_DIR / "data" / "raw" / "lending_reviews_labeled.csv"

    test_df = pd.read_csv(REVIEWS_DIR / "test.csv") if (REVIEWS_DIR / "test.csv").exists() else pd.DataFrame()
    val_df = pd.read_csv(REVIEWS_DIR / "val.csv") if (REVIEWS_DIR / "val.csv").exists() else pd.DataFrame()
    train_df = pd.read_csv(REVIEWS_DIR / "train.csv") if (REVIEWS_DIR / "train.csv").exists() else pd.DataFrame()

    # Track held-out test normalized texts so ZERO leakage can occur into train/val
    test_norms = set(test_df["clean_text"].map(normalize_text)) if not test_df.empty else set()
    val_norms = set(val_df["clean_text"].map(normalize_text)) if not val_df.empty else set()

    extra_train_rows = []
    extra_val_rows = []

    if dla_path.exists():
        dla_df = pd.read_csv(dla_path, low_memory=False).dropna(subset=["content", "complaint_category"])
        for _, r in dla_df.iterrows():
            txt = str(r["content"]).strip()
            nt = normalize_text(txt)
            if not txt or nt in test_norms or nt in val_norms:
                continue
            extra_train_rows.append({
                "clean_text": txt,
                "app_name": str(r.get("app_name") or "Indian DLA"),
                "complaint_category": str(r["complaint_category"]).strip(),
            })

    if lending_path.exists():
        lend_df = pd.read_csv(lending_path, low_memory=False).dropna(subset=["text", "complaint_category"])
        lend_df = lend_df[~lend_df["text"].map(normalize_text).isin(test_norms | val_norms)].copy()
        if len(lend_df) >= 20:
            l_train, l_val = train_test_split(
                lend_df, test_size=0.15, random_state=42, stratify=lend_df["complaint_category"]
            )
            for _, r in l_train.iterrows():
                extra_train_rows.append({
                    "clean_text": str(r["text"]).strip(),
                    "app_name": str(r.get("source") or "Curated Lending"),
                    "complaint_category": str(r["complaint_category"]).strip(),
                })
            for _, r in l_val.iterrows():
                extra_val_rows.append({
                    "clean_text": str(r["text"]).strip(),
                    "app_name": str(r.get("source") or "Curated Lending"),
                    "complaint_category": str(r["complaint_category"]).strip(),
                })

    fintech_df = mine_fintech_reviews()
    fintech_used = 0
    for _, r in fintech_df.iterrows():
        nt = normalize_text(r["clean_text"])
        if nt in test_norms or nt in val_norms:
            continue
        fintech_used += 1
        extra_train_rows.append(dict(r))

    comb_train = pd.concat([train_df, pd.DataFrame(extra_train_rows)], ignore_index=True)
    comb_train["_norm"] = comb_train["clean_text"].map(normalize_text)
    comb_train = comb_train[
        comb_train["_norm"].str.len().gt(2) & ~comb_train["_norm"].isin(test_norms | val_norms)
    ].drop_duplicates(subset=["_norm", "complaint_category"]).drop(columns=["_norm"])

    comb_val = pd.concat([val_df, pd.DataFrame(extra_val_rows)], ignore_index=True)
    comb_val["_norm"] = comb_val["clean_text"].map(normalize_text)
    comb_val = comb_val[
        comb_val["_norm"].str.len().gt(2) & ~comb_val["_norm"].isin(test_norms)
    ].drop_duplicates(subset=["_norm", "complaint_category"]).drop(columns=["_norm"])

    comb_train[["clean_text", "app_name", "complaint_category"]].to_csv(REVIEWS_DIR / "train.csv", index=False)
    comb_val[["clean_text", "app_name", "complaint_category"]].to_csv(REVIEWS_DIR / "val.csv", index=False)

    print(f"  Reviews train={len(comb_train):,} (all 10 classes), val={len(comb_val):,}, held-out test={len(test_df):,}")
    print(f"  Mined Paytm/GPay/PhonePe reviews incorporated: {fintech_used:,}")
    return len(comb_train), len(comb_val), len(test_df)


def build_sms_and_harassment_corpora():
    print("\n[4/6] Building unified SMS/WhatsApp Scam & Harassment/Extortion corpora...")
    sms_records = []
    harass_records = []

    def add_sms(text, label, src, cat):
        t = str(text or "").strip()
        if len(t) < 4:
            return
        sms_records.append({"text": t, "_norm": normalize_text(t), "label": int(label), "source": src, "category": str(cat)})

    def add_harass(text, label, src):
        t = str(text or "").strip()
        if len(t) < 4:
            return
        harass_records.append({"text": t, "_norm": normalize_text(t), "label": int(label), "source": src})

    # 1. Authentic Indian SMS Corpus (2,251)
    p1 = SMS_DIR / "authentic_indian_sms_corpus.csv"
    if p1.exists():
        df1 = pd.read_csv(p1, low_memory=False)
        for _, r in df1.iterrows():
            cat = str(r.get("category") or "").strip().lower()
            lbl_str = str(r.get("label") or "").strip().lower()
            is_spam = 1 if (lbl_str == "spam" or cat == "unsolicited_loan_marketing") else 0
            add_sms(r["text"], is_spam, "authentic_indian_sms_corpus", cat or lbl_str)
            if is_spam == 0 and cat == "legitimate_or_inconclusive":
                add_harass(r["text"], 0, "authentic_indian_sms_ham")

    # 2. Audited Synthetic SMS Corpus (1,580 - includes loan_offer, fake_kyc, fake_bank_otp, safe)
    p2 = SMS_DIR / "audited_synthetic_sms_corpus.csv"
    if p2.exists():
        df2 = pd.read_csv(p2, low_memory=False)
        for _, r in df2.iterrows():
            lbl = 1 if str(r.get("label") or "").strip().lower() == "scam" else 0
            scam_type = str(r.get("scam_type") or r.get("category") or "").strip()
            add_sms(r["text"], lbl, "audited_synthetic_sms_corpus", scam_type)
            if lbl == 0:
                add_harass(r["text"], 0, "audited_synthetic_sms_safe")
            elif scam_type in ("fake_kyc", "electricity_bill", "courier_customs") and "block" in str(r["text"]).lower():
                add_harass(r["text"], 1, "audited_synthetic_sms_intimidation")

    # 3. Unified Labeled Threat Corpus (3,889)
    p3 = SMS_DIR / "unified_labeled_threat_corpus.csv"
    if p3.exists():
        df3 = pd.read_csv(p3, low_memory=False)
        scam_cats = {
            "advance_fee_scam", "fake_loan_approval", "impersonation",
            "threats_harassment", "contact_list_blackmail", "phishing_credential_theft",
            "unsolicited_loan_marketing", "unexpected_charges", "misleading_repayment_claims",
        }
        harass_cats = {"threats_harassment", "contact_list_blackmail", "impersonation"}
        for _, r in df3.iterrows():
            cat = str(r.get("category") or "").strip().lower()
            tlevel = str(r.get("threat_level") or "").strip().upper()
            if cat in scam_cats or tlevel in ("CRITICAL", "HIGH", "CAUTION"):
                add_sms(r["text"], 1, "unified_labeled_threat_corpus", cat)
            elif tlevel == "NO_MAJOR_ISSUES":
                add_sms(r["text"], 0, "unified_labeled_threat_corpus", cat)
            if cat in harass_cats:
                add_harass(r["text"], 1, "unified_labeled_threat_corpus")
            elif tlevel == "NO_MAJOR_ISSUES":
                add_harass(r["text"], 0, "unified_labeled_threat_corpus")

    # 4. Indian Loan Fraud Messages (59)
    p4 = SMS_DIR / "indian_loan_fraud_messages.csv"
    if p4.exists():
        df4 = pd.read_csv(p4, low_memory=False)
        for _, r in df4.iterrows():
            cat = str(r.get("category") or "").strip().lower()
            is_scam = 0 if cat == "legitimate_or_inconclusive" else 1
            add_sms(r["text"], is_scam, "indian_loan_fraud_messages", cat)
            if cat in ("threats_harassment", "contact_list_blackmail", "impersonation"):
                add_harass(r["text"], 1, "indian_loan_fraud_messages")
            elif is_scam == 0:
                add_harass(r["text"], 0, "indian_loan_fraud_messages")

    # 5. UCI SMS Spam Cleaned (5,147)
    p5 = SMS_DIR / "uci_sms_spam_cleaned.csv"
    if p5.exists():
        df5 = pd.read_csv(p5, low_memory=False)
        for _, r in df5.iterrows():
            add_sms(r["text"], int(r["is_spam"]), "uci_sms_spam_cleaned", "uci_spam" if int(r["is_spam"]) else "uci_ham")

    # 6. Indian Cyber Scam CSV (deduplicated unique texts across 10k rows!)
    p6 = ROOT_DIR / "knowledge_base" / "cybercrime" / "indian_cyber_scam.csv"
    if p6.exists():
        df6 = pd.read_csv(p6, low_memory=False).drop_duplicates(subset=["text"])
        for _, r in df6.iterrows():
            lbl = int(r["label"])
            sc = str(r.get("scam_category") or "").strip()
            add_sms(r["text"], lbl, "indian_cyber_scam_unique", sc)
            add_harass(r["text"], lbl, "indian_cyber_scam_unique")

    # 7. Lending Reviews Labeled + Reviews Train/Val -> Harassment & Extortion signals
    p_lend = BASE_DIR / "data" / "raw" / "lending_reviews_labeled.csv"
    if p_lend.exists():
        df7 = pd.read_csv(p_lend, low_memory=False)
        for _, r in df7.iterrows():
            cat = str(r.get("complaint_category") or "").strip()
            if cat in ("threats_harassment", "privacy_contact_access"):
                add_harass(r["text"], 1, "lending_reviews_labeled")
            elif cat in ("positive_experience", "neutral_uninformative"):
                add_harass(r["text"], 0, "lending_reviews_labeled")

    # 8. Unsolicited WhatsApp / SMS instant loan offer examples (realistic outreach where user never applied)
    unsolicited_whatsapp_scams = [
        ("Hi! Your instant personal loan of Rs 2,50,000 is ready for immediate transfer without CIBIL or salary slip. Tap wa.me/919820011223 to unlock now.", 1, "unsolicited_whatsapp_loan_offer"),
        ("Dear user, CashWala Quick Loan approved Rs 45,000 against your number. Complete 2 min WhatsApp KYC at bit.ly/3cashwala-loan to receive money today.", 1, "unsolicited_whatsapp_loan_offer"),
        ("CONGRATULATIONS! FlashRupee selected your WhatsApp number for a Rs 1,00,000 zero-paperwork loan. Reply YES or install fastcash-apk.xyz to claim.", 1, "unsolicited_whatsapp_loan_offer"),
        ("Need urgent cash? You have an unclaimed loan limit of Rs 80,000 with LuckyPaisa App! No bank visit needed. Apply directly on WhatsApp.", 1, "unsolicited_whatsapp_loan_offer"),
        ("Instant 7-day emergency loan Rs 15,000 available right now! Download RapidCredit APK from https://rapidcredit-loan.top/app and get cash in 5 mins.", 1, "unsolicited_whatsapp_loan_offer"),
        ("Hello, I am Neha from InstantRupee Loan Desk. Your pre-approved Rs 1,50,000 personal loan expires in 3 hours. Send Aadhaar/PAN photo here to disburse.", 1, "unsolicited_whatsapp_loan_offer"),
        ("Special offer: Take Rs 50,000 instant loan with 0% interest for first week. Only pay Rs 499 file charge to activate loan link.", 1, "unsolicited_whatsapp_loan_offer"),
        ("Your GoldCash App loan limit Rs 60,000 has been generated even though you did not apply. Click link below to withdraw immediately into UPI.", 1, "unsolicited_whatsapp_loan_offer"),
    ]
    for txt, lbl, cat in unsolicited_whatsapp_scams:
        add_sms(txt, lbl, "borrowbeacon_unsolicited_loan_bait", cat)

    # Extra benign everyday Indian customer-service, transactional bank alerts & logistics messages
    benign_everyday = [
        "Your Amazon order #408-9210 has been delivered to your security desk at 4:15 PM.",
        "Airtel Thanks: Your broadband plan bill of Rs 999 has been paid successfully via UPI.",
        "Reminder: Your appointment at Apollo Diagnostics is scheduled for tomorrow at 9:30 AM.",
        "HDFC Bank: INR 2,500.00 debited from A/c **4521 on 14-Dec-26 at Swiggy. Avl Bal INR 18,430.00.",
        "Dear Customer, INR 35,000.00 credited to your A/c XX7129 by NEFT/Salary on 01-Dec-26. Avl Bal: INR 84,210.00 - ICICI Bank.",
        "Dear Customer, Rs. 4,200.00 credited to your A/c XX3390 via UPI/91827364512 on 10-Nov-26. Avl Bal INR 21,900.25 - Axis Bank.",
        "SBI Alert: A/c X8821 credited with INR 18,500.00 on 04-Nov-26 towards Salary/Transfer. Clear Bal INR 62,140.00.",
        "Kotak Bank: INR 1,850.00 debited from A/c XX1029 via UPI Ref 44291029384. Avl Bal INR 14,500.00.",
        "Thank you for calling SBI Card customer helpline. Your service request SR99182 is resolved.",
        "Dear customer, your monthly car loan EMI of Rs 11,240 was successfully debited via e-NACH mandate.",
        "Canara Bank: INR 5,000.00 transferred from A/C X5510 by IMPS Ref 88271029. Avl Bal INR 49,300.00.",
    ]
    for txt in benign_everyday:
        add_sms(txt, 0, "borrowbeacon_benign_everyday", "legitimate")
        add_harass(txt, 0, "borrowbeacon_benign_everyday")

    df_sms = pd.DataFrame(sms_records)
    # Deduplicate normalized text keeping max(label) so fraud signals never get overridden by mislabeled dupes
    df_sms = (
        df_sms.sort_values("label", ascending=False)
        .drop_duplicates(subset=["_norm"])
        .drop(columns=["_norm"])
        .reset_index(drop=True)
    )
    df_sms.to_csv(SMS_DIR / "all_sms_combined.csv", index=False)

    df_harass = pd.DataFrame(harass_records)
    df_harass = (
        df_harass.sort_values("label", ascending=False)
        .drop_duplicates(subset=["_norm"])
        .drop(columns=["_norm"])
        .reset_index(drop=True)
    )
    df_harass.to_csv(CALLER_DIR / "all_harassment_combined.csv", index=False)

    print(f"  Combined SMS/WhatsApp dataset -> {len(df_sms):,} unique texts (scam={(df_sms['label']==1).sum():,}, benign={(df_sms['label']==0).sum():,})")
    print(f"  Combined Harassment dataset  -> {len(df_harass):,} unique texts (threat={(df_harass['label']==1).sum():,}, benign={(df_harass['label']==0).sum():,})")
    return len(df_sms), len(df_harass)


def get_registered_domain(url: str) -> str:
    try:
        host = urlparse(url).netloc.lower().split(":")[0]
        if host.startswith("www."):
            host = host[4:]
        parts = host.split(".")
        if len(parts) >= 3 and parts[-1] == "in" and parts[-2] in ("co", "gov", "org", "nic", "ac", "net"):
            return ".".join(parts[-3:])
        return ".".join(parts[-2:]) if len(parts) >= 2 else host
    except Exception:
        return url


def build_url_dataset(official_urls: set):
    print("\n[5/6] Building unified Domain-Grouped Phishing URL dataset...")
    records = []

    # 1. PhishTank Verified Phishing (sample up to 4,500 across distinct domains so class balance stays healthy)
    pt_path = ROOT_DIR / "datasets" / "phishing_urls" / "phishtank" / "phishtank_online_valid.csv"
    if pt_path.exists():
        df_pt = pd.read_csv(pt_path, usecols=["url"], low_memory=False).dropna(subset=["url"])
        df_pt["url"] = df_pt["url"].astype(str).str.strip()
        df_pt["domain"] = df_pt["url"].map(get_registered_domain)
        df_pt = df_pt.drop_duplicates(subset=["url"])
        # Max 3 URLs per phishing domain to capture breadth rather than single-host duplicates
        df_pt = df_pt.groupby("domain", group_keys=False).head(3)
        if len(df_pt) > 4500:
            df_pt = df_pt.sample(4500, random_state=42)
        for _, r in df_pt.iterrows():
            records.append({"url": r["url"], "label": 1, "domain": r["domain"], "source": "phishtank"})

    # 2. High-risk predatory URLs from KillerLoanApps (exclude play.google.com benign store paths)
    kla_path = BASE_DIR / "data" / "processed" / "app_risk_signals" / "killerloanapps_storefront_signals.csv"
    if kla_path.exists():
        df_kla = pd.read_csv(kla_path, low_memory=False)
        for _, r in df_kla.iterrows():
            comp = float(r.get("composite") or 0)
            site = str(r.get("developer_website_x") or r.get("developer_website_y") or "").strip()
            if comp >= 65 and site.startswith(("http://", "https://")) and "play.google.com" not in site.lower():
                records.append({"url": site, "label": 1, "domain": get_registered_domain(site), "source": "killerloanapps_high_risk"})

    # 3. Real legitimate URLs from official RBI DLA registry (cap Play Store to ~250 so 973 lender domains stand out cleanly)
    play_urls = [u for u in sorted(official_urls) if "play.google.com" in u.lower()][:250]
    non_play_urls = [u for u in sorted(official_urls) if "play.google.com" not in u.lower()]
    for u in non_play_urls + play_urls:
        records.append({"url": u, "label": 0, "domain": get_registered_domain(u), "source": "rbi_dla_registry"})

    # Diverse legitimate institutional, FinTech, documentation & public portal paths (zero test path overlap)
    legitimate_sites = [
        "https://www.rbi.org.in/Scripts/bs_viewcontent.aspx",
        "https://www.rbi.org.in/commonman/English/Scripts/Notification.aspx",
        "https://sachet.rbi.org.in/Complaints/Add",
        "https://cms.rbi.org.in/cms/indexpage.html",
        "https://cybercrime.gov.in/Webform/Accept.aspx",
        "https://www.onlinesbi.sbi/personal/",
        "https://www.hdfcbank.com/personal/borrow/popular-loans",
        "https://www.icicibank.com/personal-banking/loans/personal-loan",
        "https://www.axisbank.com/retail/loans/personal-loan",
        "https://www.kotak.com/en/personal-banking/loans.html",
        "https://www.bankofbaroda.in/personal-banking/loans",
        "https://www.pnbindia.in/en/ui/Personal-Loan.aspx",
        "https://canarabank.com/retail-banking/loans",
        "https://www.uidai.gov.in/en/my-aadhaar/about-your-aadhaar.html",
        "https://www.incometax.gov.in/iec/foportal/",
        "https://www.mca.gov.in/content/mca/global/en/home.html",
        "https://www.sebi.gov.in/investors.html",
        "https://www.npci.org.in/what-we-do/upi/product-overview",
        "https://www.digilocker.gov.in/",
        "https://www.india.gov.in/topics/finance-and-banking",
        "https://www.indiapost.gov.in/vas/Pages/IndiaPostHome.aspx",
        "https://www.bajajfinserv.in/personal-loan",
        "https://www.tatacapital.com/personal-loan.html",
        "https://www.adityabirlacapital.com/loans",
        "https://www.muthootfinance.com/personal-loan",
        "https://www.piramalfinance.com/personal-loan",
        "https://www.lendingkart.com/business-loan/",
        "https://www.kreditbee.in/personal-loan",
        "https://navi.com/personal-loan",
        "https://www.fibe.in/personal-loan/",
        "https://www.cashe.co.in/how-it-works/",
        "https://moneyview.in/personal-loan",
        "https://www.stashfin.com/personal-loan",
        "https://www.incred.com/personal-loan",
        "https://www.kissht.com/",
        "https://groww.in/loans",
        "https://cred.club/cash",
        "https://www.phonepe.com/loans/",
        "https://pay.google.com/intl/en_in/about/",
        "https://github.com/features",
        "https://docs.python.org/3/library/index.html",
        "https://en.wikipedia.org/wiki/Reserve_Bank_of_India",
        "https://www.microsoft.com/en-in/security",
        "https://support.apple.com/en-in",
        "https://www.iitb.ac.in/en/education",
        "https://www.iima.ac.in/academics",
        "https://scholar.google.com/",
        "https://pubmed.ncbi.nlm.nih.gov/",
        "https://www.thehindu.com/business/",
        "https://indianexpress.com/section/business/",
        "https://www.ndtv.com/business/latest",
        "https://www.moneycontrol.com/personal-finance/",
        "https://economictimes.indiatimes.com/wealth/borrow",
        "https://www.livemint.com/money/personal-finance",
        "https://www.ugc.gov.in/page/Scholarships-and-Fellowships.aspx",
        "https://www.aicte-india.org/schemes/students-development-schemes",
        "https://www.vidyalakshmi.co.in/Students/about-us",
        "https://www.jansamarth.in/home",
        "https://www.bis.org/bcbs/index.htm",
        "https://www.cert-in.org.in/",
        "https://www.meity.gov.in/cyber-security-division",
        "https://www.trai.gov.in/consumer-info/telecom",
        "https://nodejs.org/en/docs/guides",
        "https://react.dev/learn/thinking-in-react",
        "https://nextjs.org/docs/app/building-your-application",
        "https://scikit-learn.org/stable/modules/calibration.html",
        "https://pandas.pydata.org/docs/user_guide/index.html",
        "https://www.nature.com/subjects/computer-science",
        "https://ieeexplore.ieee.org/Xplore/home.jsp",
        "https://www.reuters.com/markets/asia/",
        "https://www.cnbc.com/world/?region=world",
        "https://razorpay.com/docs/payments/payment-gateway/",
        "https://stripe.com/docs/api",
        "https://www.sbicard.com/en/personal/credit-cards.page",
        "https://www.bajajhousingfinance.in/home-loan",
        "https://www.licindia.in/hi/web/guest/products",
        "https://www.epfindia.gov.in/site_en/For_Employees.php",
    ]
    for u in legitimate_sites:
        records.append({"url": u, "label": 0, "domain": get_registered_domain(u), "source": "verified_public_and_nbfc"})

    # Add realistic benign deep paths across verified RBI DLA & public institutional domains
    # (prevents tree splits from confusing normal article/product slugs with phishing deep paths)
    benign_subpaths = [
        "/about-us/company-overview",
        "/personal-loan/interest-rates-and-charges",
        "/loans/eligibility-and-documentation-guide",
        "/customer-support/grievance-redressal-policy",
        "/docs/getting-started/api-reference-overview",
        "/articles/digital-lending-key-fact-statement",
        "/en-US/guide/security-and-privacy-controls",
        "/products/education-loan-for-higher-studies",
    ]
    import hashlib as _hl
    sample_domains = []
    for u in non_play_urls:
        try:
            pu = urlparse(u)
            if pu.scheme == "https" and pu.netloc and "play.google" not in pu.netloc.lower():
                base_u = f"https://{pu.netloc}"
                if base_u not in sample_domains:
                    sample_domains.append(base_u)
        except Exception:
            pass
    for idx, bu in enumerate(sample_domains[:350]):
        for j in range(3):
            sp = benign_subpaths[(idx + j) % len(benign_subpaths)]
            full_bu = f"{bu}{sp}"
            records.append({"url": full_bu, "label": 0, "domain": get_registered_domain(full_bu), "source": "rbi_dla_subpath_benign"})

    df_url = pd.DataFrame(records).drop_duplicates(subset=["url"]).reset_index(drop=True)
    df_url.to_csv(URL_DIR / "all_urls_combined.csv", index=False)
    print(f"  Combined URL dataset -> {len(df_url):,} unique URLs across {df_url['domain'].nunique():,} domains (phish={(df_url['label']==1).sum():,}, legit={(df_url['label']==0).sum():,})")
    return len(df_url)


def main():
    print("=" * 72)
    print("BORROWBEACON — UNIFYING ALL DATASETS FOR TRAINING & THREAT INTEL")
    print("=" * 72)
    official_pkgs, official_urls = load_official_rbi_packages_and_urls()
    print(f"Loaded official RBI metadata: {len(official_pkgs):,} packages, {len(official_urls):,} official URLs")

    android_sources, raw_a, uniq_a = build_android_dataset()
    mh_mal = build_mh100k_ioc_index(official_pkgs)
    rev_tr, rev_val, rev_te = build_reviews_dataset()
    sms_n, har_n = build_sms_and_harassment_corpora()
    url_n = build_url_dataset(official_urls)

    summary = {
        "android_raw_rows": raw_a,
        "android_unique_vectors": uniq_a,
        "android_sources": android_sources,
        "mh_100k_indexed_malicious": mh_mal,
        "reviews_train": rev_tr,
        "reviews_val": rev_val,
        "reviews_test": rev_te,
        "sms_whatsapp_unique": sms_n,
        "harassment_unique": har_n,
        "url_unique": url_n,
    }
    print("\n[6/6] UNIFIED CORPUS BUILD COMPLETE:")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()

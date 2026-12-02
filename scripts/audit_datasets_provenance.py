import os
import hashlib
import json
import re
from collections import Counter
import pandas as pd
import numpy as np

def sha256_file(filepath):
    if not os.path.exists(filepath):
        return None
    h = hashlib.sha256()
    with open(filepath, 'rb') as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()

print("="*80)
print("🔍 1. AUDITING ANDROID PERMISSIONS DATASET (6,000 samples)")
print("="*80)
apk_path = "ml_engine/data/raw/android_permissions_malware.csv"
print(f"File: {apk_path}, Exists: {os.path.exists(apk_path)}")
if os.path.exists(apk_path):
    print(f"SHA-256: {sha256_file(apk_path)}")
    df_apk = pd.read_csv(apk_path)
    print(f"Shape: {df_apk.shape} (Rows: {len(df_apk)}, Cols: {len(df_apk.columns)})")
    print(f"Columns: {df_apk.columns.tolist()}")
    print("Label distribution (is_malicious):", df_apk["is_malicious"].value_counts().to_dict())
    print("Missing values total:", df_apk.isnull().sum().sum())
    
    # Check duplicate rows
    feat_cols = [c for c in df_apk.columns if c != "is_malicious"]
    dup_rows = df_apk.duplicated(subset=feat_cols, keep=False).sum()
    exact_dups = df_apk.duplicated().sum()
    unique_vectors = len(df_apk.drop_duplicates(subset=feat_cols))
    print(f"Exact duplicates (all cols): {exact_dups}")
    print(f"Duplicate feature vectors: {dup_rows} rows share vectors")
    print(f"Unique permission vectors across 6,000 rows: {unique_vectors}")
    
    # Check if data looks synthetic or real
    # In real apps, permissions are correlated. Let's see permission frequencies for benign vs malware
    print("\nPermission activation rate (Malware vs Benign):")
    for col in feat_cols[:10]:
        mal_rate = df_apk[df_apk["is_malicious"]==1][col].mean()
        ben_rate = df_apk[df_apk["is_malicious"]==0][col].mean()
        print(f"  {col}: Malware={mal_rate:.3f}, Benign={ben_rate:.3f}")

print("\n" + "="*80)
print("🔍 2. AUDITING INDIAN CYBER SCAM TELEMETRY (10,000 samples)")
print("="*80)
harass_path = "knowledge_base/cybercrime/indian_cyber_scam.csv"
print(f"File: {harass_path}, Exists: {os.path.exists(harass_path)}")
if os.path.exists(harass_path):
    print(f"SHA-256: {sha256_file(harass_path)}")
    df_h = pd.read_csv(harass_path)
    print(f"Shape: {df_h.shape} (Rows: {len(df_h)}, Cols: {len(df_h.columns)})")
    print(f"Columns: {df_h.columns.tolist()}")
    print("Label distribution (label):", df_h["label"].value_counts().to_dict())
    if "scam_category" in df_h.columns:
        print("Scam category distribution:", df_h["scam_category"].value_counts().to_dict())
    if "contains_blackmail" in df_h.columns:
        print("Contains blackmail distribution:", df_h["contains_blackmail"].value_counts().to_dict())
    
    # Text length statistics
    lens = df_h["text"].astype(str).apply(len)
    print(f"Text length: min={lens.min()}, max={lens.max()}, mean={lens.mean():.1f}, median={lens.median():.1f}")
    
    # Check for template repetition / vocabulary repetition
    # Check n-gram frequencies or pattern structures
    print("\nChecking for template patterns in texts:")
    texts = df_h["text"].astype(str).tolist()
    unique_texts = len(set(texts))
    print(f"Unique raw texts: {unique_texts} / {len(texts)}")
    
    # Look for repeating prefixes (first 4 words)
    prefixes = Counter([" ".join(t.split()[:4]) for t in texts if len(t.split()) >= 4])
    print("Top 10 4-word starting prefixes:")
    for pref, count in prefixes.most_common(10):
        print(f"  '{pref}': {count} occurrences")

print("\n" + "="*80)
print("🔍 3. AUDITING PHISHTANK DATASET & BENIGN URL CREATION")
print("="*80)
pt_path = "datasets/phishing_urls/phishtank/phishtank_online_valid.csv"
print(f"File: {pt_path}, Exists: {os.path.exists(pt_path)}")
if os.path.exists(pt_path):
    print(f"SHA-256: {sha256_file(pt_path)}")
    df_pt = pd.read_csv(pt_path)
    print(f"Shape: {df_pt.shape}")
    print(f"Columns: {df_pt.columns.tolist()}")
    print(f"Total non-null URLs: {df_pt['url'].dropna().count()}")
    print(f"Unique URLs: {df_pt['url'].dropna().nunique()}")
    print("Sample PhishTank URLs:")
    for u in df_pt["url"].dropna().head(3):
        print(f"  {u}")

print("\n" + "="*80)
print("🔍 4. AUDITING UCI SMS SPAM COLLECTION")
print("="*80)
sms_path = "datasets/sms_spam/SMSSpamCollection.txt"
if not os.path.exists(sms_path):
    sms_path = "datasets/sms_spam/SMSSpamCollection"
print(f"File: {sms_path}, Exists: {os.path.exists(sms_path)}")
if os.path.exists(sms_path):
    print(f"SHA-256: {sha256_file(sms_path)}")
    lines = [line.strip().split("\t", 1) for line in open(sms_path, "r", encoding="utf-8") if "\t" in line]
    df_sms = pd.DataFrame(lines, columns=["label", "text"])
    print(f"Shape: {df_sms.shape}")
    print("Label distribution:", df_sms["label"].value_counts().to_dict())
    print(f"Unique texts: {df_sms['text'].nunique()} / {len(df_sms)}")
    dup_texts = df_sms.duplicated(subset=["text"]).sum()
    print(f"Duplicate texts count: {dup_texts}")

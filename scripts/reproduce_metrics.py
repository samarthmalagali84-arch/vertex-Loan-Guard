import os
import re
import json
import math
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    precision_score, recall_score, f1_score, roc_auc_score,
    average_precision_score, confusion_matrix, brier_score_loss
)
from sklearn.calibration import calibration_curve

workspace = r"c:\Users\Samarthsm\OneDrive\Documents\Desktop\LoanGuard-AI"
models_dir = os.path.join(workspace, "ml_engine", "models")

def calculate_ece(y_true, y_prob, n_bins=10):
    bin_edges = np.linspace(0, 1, n_bins + 1)
    bin_assignments = np.digitize(y_prob, bin_edges) - 1
    bin_assignments = np.clip(bin_assignments, 0, n_bins - 1)
    
    ece = 0.0
    for b in range(n_bins):
        mask = bin_assignments == b
        if np.sum(mask) > 0:
            bin_acc = np.mean(y_true[mask])
            bin_conf = np.mean(y_prob[mask])
            ece += (np.sum(mask) / len(y_true)) * np.abs(bin_acc - bin_conf)
    return ece

def normalize_sms(text):
    if not isinstance(text, str):
        return ""
    t = text.lower()
    t = re.sub(r'https?://\S+|www\.\S+', ' http_url_token ', t)
    t = re.sub(r'\+?\d[\d -]{8,}\d', ' phone_num_token ', t)
    t = re.sub(r'₹|\brs\.?|\binr\b', ' currency_token ', t)
    t = re.sub(r'\botp\b|\bpin\b|\bcode\b', ' otp_token ', t)
    return t

results = []

# ------------------------------------------------------------------------------
# 1. SMS Scam Model Reproduction
# ------------------------------------------------------------------------------
print("Evaluating Model A: SMS Scam Detection...")
sms_model_path = os.path.join(models_dir, "sms_scam", "model.joblib")
sms_vec_path = os.path.join(models_dir, "sms_scam", "vectorizer.joblib")
sms_model = joblib.load(sms_model_path)
sms_vec = joblib.load(sms_vec_path)

sms_file = os.path.join(workspace, "datasets/sms_spam/uci_sms/SMSSpamCollection")
df_sms = pd.read_csv(sms_file, sep="\t", names=["label", "text"], header=None, on_bad_lines="skip")
df_sms["clean_text"] = df_sms["text"].apply(normalize_sms)
df_sms["y"] = (df_sms["label"] == "spam").astype(int)

X_train_val, X_test_sms, y_train_val, y_test_sms = train_test_split(
    df_sms["clean_text"], df_sms["y"], test_size=0.15, random_state=42, stratify=df_sms["y"]
)
X_test_sms_vec = sms_vec.transform(X_test_sms)

y_pred_sms = sms_model.predict(X_test_sms_vec)
y_prob_sms = sms_model.predict_proba(X_test_sms_vec)[:, 1]

cm_sms = confusion_matrix(y_test_sms, y_pred_sms)
tn_s, fp_s, fn_s, tp_s = cm_sms.ravel()
prec_s = precision_score(y_test_sms, y_pred_sms)
rec_s = recall_score(y_test_sms, y_pred_sms)
f1_s = f1_score(y_test_sms, y_pred_sms)
auc_s = roc_auc_score(y_test_sms, y_prob_sms)
prauc_s = average_precision_score(y_test_sms, y_prob_sms)
fpr_s = fp_s / (fp_s + tn_s)
fnr_s = fn_s / (fn_s + tp_s)
brier_s = brier_score_loss(y_test_sms, y_prob_sms)
ece_s = calculate_ece(y_test_sms.values, y_prob_sms)

results.append({
    "model": "vertex_sms_scam_v1.0.0",
    "threat": "SMS Scam & Smishing",
    "dataset": "UCI SMS Spam Collection",
    "test_samples": len(y_test_sms),
    "precision": prec_s,
    "recall": rec_s,
    "f1": f1_s,
    "roc_auc": auc_s,
    "pr_auc": prauc_s,
    "fpr": fpr_s,
    "fnr": fnr_s,
    "brier_score": brier_s,
    "ece": ece_s,
    "cm": {"tn": int(tn_s), "fp": int(fp_s), "fn": int(fn_s), "tp": int(tp_s)}
})

# ------------------------------------------------------------------------------
# 2. Phishing URL Model Reproduction
# ------------------------------------------------------------------------------
print("Evaluating Model B: Phishing URL Detection...")
url_model_path = os.path.join(models_dir, "url_phishing", "model.joblib")
url_model = joblib.load(url_model_path)

pt_file = os.path.join(workspace, "datasets/phishing_urls/phishtank/phishtank_online_valid.csv")
df_pt = pd.read_csv(pt_file)
phishing_urls = df_pt["url"].dropna().unique().tolist()[:8000]

benign_domains = [
    "https://rbi.org.in", "https://sbi.co.in", "https://onlinesbi.sbi", "https://hdfcbank.com",
    "https://icicibank.com", "https://axisbank.com", "https://kotak.com", "https://bankofbaroda.in",
    "https://punjabnationalbank.in", "https://canarabank.com", "https://unionbankofindia.co.in",
    "https://uidai.gov.in", "https://incometax.gov.in", "https://mca.gov.in", "https://cybercrime.gov.in",
    "https://sachet.rbi.org.in", "https://kreditbee.in", "https://cred.club", "https://navi.com",
    "https://google.com", "https://github.com", "https://microsoft.com", "https://apple.com",
    "https://amazon.in", "https://wikipedia.org", "https://cloudflare.com", "https://stackoverflow.com",
    "https://iitb.ac.in", "https://iitd.ac.in", "https://iitm.ac.in", "https://iisc.ac.in"
]
benign_paths = [
    "/", "/about-us", "/personal-banking", "/contact-us", "/security-tips", "/customer-care",
    "/loans/student-education", "/loans/personal", "/interest-rates", "/faq", "/terms-and-conditions",
    "/privacy-policy", "/grievance-redressal", "/downloads/forms", "/investor-relations",
    "/news/press-release", "/branches/locate", "/atm-locator", "/support/help-center"
]
legit_urls = []
for d in benign_domains:
    for p in benign_paths:
        legit_urls.append(f"{d}{p}")
        legit_urls.append(f"{d}{p}?lang=en&ref=home")
while len(legit_urls) < 8000:
    for d in benign_domains:
        legit_urls.append(f"{d}/portal/service?id={len(legit_urls)}&view=standard")
        if len(legit_urls) >= 8000:
            break

url_data = []
for u in phishing_urls:
    url_data.append({"url": u, "is_phishing": 1})
for u in legit_urls[:8000]:
    url_data.append({"url": u, "is_phishing": 0})
df_urls = pd.DataFrame(url_data).sample(frac=1.0, random_state=42).reset_index(drop=True)

TRUSTED_DOMAINS = {
    "rbi.org.in", "sbi.co.in", "onlinesbi.sbi", "hdfcbank.com", "icicibank.com",
    "axisbank.com", "kotak.com", "bankofbaroda.in", "punjabnationalbank.in",
    "canarabank.com", "uidai.gov.in", "incometax.gov.in", "mca.gov.in",
    "cybercrime.gov.in", "sachet.rbi.org.in", "kreditbee.in", "cred.club",
    "navi.com", "google.com", "github.com", "microsoft.com", "apple.com",
    "amazon.in", "wikipedia.org", "cloudflare.com", "stackoverflow.com",
    "iitb.ac.in", "iitd.ac.in", "iitm.ac.in"
}
def is_trusted_domain(hostname):
    h = str(hostname).lower().strip()
    if h.startswith("www."): h = h[4:]
    for td in TRUSTED_DOMAINS:
        if h == td or h.endswith("." + td): return 1
    if h.endswith(".gov.in") or h.endswith(".nic.in") or h.endswith(".ac.in") or h.endswith(".edu"):
        return 1
    return 0

def extract_url_features(url):
    u = str(url).strip()
    length = len(u)
    hostname_m = re.findall(r'https?://([^/:\?]+)', u)
    host = hostname_m[0].lower() if hostname_m else ""
    host_length = len(host)
    trusted = is_trusted_domain(host)
    prob = [float(host.count(c)) / len(host) for c in set(host)] if host else [0]
    entropy = -sum([p * math.log(p) / math.log(2.0) for p in prob])
    dash_count = u.count('-')
    at_count = u.count('@')
    question_count = u.count('?')
    equal_count = u.count('=')
    slash_count = u.count('/')
    dot_count = u.count('.')
    digit_count = sum(c.isdigit() for c in u)
    digit_ratio = digit_count / max(1, length)
    has_ip = 1 if re.search(r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b', host) else 0
    is_https = 1 if u.startswith('https://') else 0
    high_risk_tlds = ['.xyz', '.top', '.tk', '.ml', '.ga', '.cf', '.gq', '.icu', '.club', '.ru', '.cn', '.cc', '.buzz', '.work']
    has_risk_tld = 1 if any(host.endswith(t) for t in high_risk_tlds) else 0
    suspicious_terms = ['login', 'verify', 'account', 'banking', 'secure', 'update', 'loan', 'aadhaar', 'kyc', 'otp', 'bonus', 'free', 'claim', 'winner', 'gift']
    keyword_count = sum(1 for term in suspicious_terms if term in u.lower())
    return [
        length, host_length, entropy, dash_count, at_count, question_count,
        equal_count, slash_count, dot_count, digit_ratio, has_ip, is_https,
        has_risk_tld, keyword_count, trusted
    ]

X_url = np.array([extract_url_features(u) for u in df_urls["url"]])
y_url = df_urls["is_phishing"].values

X_url_train, X_url_test, y_url_train, y_test_url = train_test_split(
    X_url, y_url, test_size=0.20, random_state=42, stratify=y_url
)

# Test loaded model on X_url_test
# Check features shape expected by model
n_features_model = url_model.n_features_in_
if n_features_model == 14:
    X_url_test_eval = X_url_test[:, :14]
else:
    X_url_test_eval = X_url_test

y_pred_url = url_model.predict(X_url_test_eval)
y_prob_url = url_model.predict_proba(X_url_test_eval)[:, 1]

cm_url = confusion_matrix(y_test_url, y_pred_url)
tn_u, fp_u, fn_u, tp_u = cm_url.ravel()
prec_u = precision_score(y_test_url, y_pred_url)
rec_u = recall_score(y_test_url, y_pred_url)
f1_u = f1_score(y_test_url, y_pred_url)
auc_u = roc_auc_score(y_test_url, y_prob_url)
prauc_u = average_precision_score(y_test_url, y_prob_url)
fpr_u = fp_u / (fp_u + tn_u)
fnr_u = fn_u / (fn_u + tp_u)
brier_u = brier_score_loss(y_test_url, y_prob_url)
ece_u = calculate_ece(y_test_url, y_prob_url)

results.append({
    "model": "vertex_url_phishing_v1.0.0",
    "threat": "Phishing URL Detection",
    "dataset": "PhishTank + Synthesized Benign",
    "test_samples": len(y_test_url),
    "precision": prec_u,
    "recall": rec_u,
    "f1": f1_u,
    "roc_auc": auc_u,
    "pr_auc": prauc_u,
    "fpr": fpr_u,
    "fnr": fnr_u,
    "brier_score": brier_u,
    "ece": ece_u,
    "cm": {"tn": int(tn_u), "fp": int(fp_u), "fn": int(fn_u), "tp": int(tp_u)}
})

# ------------------------------------------------------------------------------
# 3. Android Malware Model Reproduction
# ------------------------------------------------------------------------------
print("Evaluating Model C: Android Malware Detection...")
apk_model_path = os.path.join(models_dir, "android_malware", "model.joblib")
apk_model = joblib.load(apk_model_path)

apk_perm_file = os.path.join(workspace, "ml_engine/data/raw/android_permissions_malware.csv")
df_apk = pd.read_csv(apk_perm_file)
feature_cols = [c for c in df_apk.columns if c != "is_malicious"]
X_apk = df_apk[feature_cols].values
y_apk = df_apk["is_malicious"].values

X_apk_train, X_apk_test, y_apk_train, y_test_apk = train_test_split(
    X_apk, y_apk, test_size=0.20, random_state=42, stratify=y_apk
)

y_pred_apk = apk_model.predict(X_apk_test)
y_prob_apk = apk_model.predict_proba(X_apk_test)[:, 1]

cm_apk = confusion_matrix(y_test_apk, y_pred_apk)
tn_a, fp_a, fn_a, tp_a = cm_apk.ravel()
prec_a = precision_score(y_test_apk, y_pred_apk)
rec_a = recall_score(y_test_apk, y_pred_apk)
f1_a = f1_score(y_test_apk, y_pred_apk)
auc_a = roc_auc_score(y_test_apk, y_prob_apk)
prauc_a = average_precision_score(y_test_apk, y_prob_apk)
fpr_a = fp_a / (fp_a + tn_a)
fnr_a = fn_a / (fn_a + tp_a)
brier_a = brier_score_loss(y_test_apk, y_prob_apk)
ece_a = calculate_ece(y_test_apk, y_prob_apk)

results.append({
    "model": "vertex_android_malware_v1.0.0",
    "threat": "Android Predatory Malware",
    "dataset": "Android Permissions 26-Dim Benchmark",
    "test_samples": len(y_test_apk),
    "precision": prec_a,
    "recall": rec_a,
    "f1": f1_a,
    "roc_auc": auc_a,
    "pr_auc": prauc_a,
    "fpr": fpr_a,
    "fnr": fnr_a,
    "brier_score": brier_a,
    "ece": ece_a,
    "cm": {"tn": int(tn_a), "fp": int(fp_a), "fn": int(fn_a), "tp": int(tp_a)}
})

# ------------------------------------------------------------------------------
# 4. Harassment Threat NLP Model Reproduction
# ------------------------------------------------------------------------------
print("Evaluating Model D: Harassment Threat NLP Detection...")
h_model_path = os.path.join(models_dir, "harassment_threat", "model.joblib")
h_vec_path = os.path.join(models_dir, "harassment_threat", "vectorizer.joblib")
h_model = joblib.load(h_model_path)
h_vec = joblib.load(h_vec_path)

harass_file = os.path.join(workspace, "knowledge_base/cybercrime/indian_cyber_scam.csv")
df_harass = pd.read_csv(harass_file)
df_harass["clean_text"] = df_harass["text"].apply(normalize_sms)
y_harass = df_harass["label"].values

X_h_train, X_h_test, y_h_train, y_test_h = train_test_split(
    df_harass["clean_text"], y_harass, test_size=0.20, random_state=42, stratify=y_harass
)
X_h_test_vec = h_vec.transform(X_h_test)

y_pred_h = h_model.predict(X_h_test_vec)
y_prob_h = h_model.predict_proba(X_h_test_vec)[:, 1]

cm_h = confusion_matrix(y_test_h, y_pred_h)
tn_h, fp_h, fn_h, tp_h = cm_h.ravel()
prec_h = precision_score(y_test_h, y_pred_h)
rec_h = recall_score(y_test_h, y_pred_h)
f1_h = f1_score(y_test_h, y_pred_h)
auc_h = roc_auc_score(y_test_h, y_prob_h)
prauc_h = average_precision_score(y_test_h, y_prob_h)
fpr_h = fp_h / (fp_h + tn_h)
fnr_h = fn_h / (fn_h + tp_h)
brier_h = brier_score_loss(y_test_h, y_prob_h)
ece_h = calculate_ece(y_test_h, y_prob_h)

results.append({
    "model": "vertex_harassment_threat_v1.0.0",
    "threat": "Recovery Harassment NLP",
    "dataset": "Indian Cyber Scam Telemetry",
    "test_samples": len(y_test_h),
    "precision": prec_h,
    "recall": rec_h,
    "f1": f1_h,
    "roc_auc": auc_h,
    "pr_auc": prauc_h,
    "fpr": fpr_h,
    "fnr": fnr_h,
    "brier_score": brier_h,
    "ece": ece_h,
    "cm": {"tn": int(tn_h), "fp": int(fp_h), "fn": int(fn_h), "tp": int(tp_h)}
})

print("\n" + "="*80)
print("📊 INDEPENDENTLY REPRODUCED MODEL METRICS SUMMARY")
print("="*80)
for r in results:
    print(f"\nModel: {r['model']} ({r['threat']})")
    print(f"  Test Samples: {r['test_samples']}")
    print(f"  Precision: {r['precision']:.4f} | Recall: {r['recall']:.4f} | F1: {r['f1']:.4f}")
    print(f"  ROC-AUC: {r['roc_auc']:.4f} | PR-AUC: {r['pr_auc']:.4f}")
    print(f"  FPR: {r['fpr']:.4f} | FNR: {r['fnr']:.4f}")
    print(f"  Brier Score: {r['brier_score']:.6f} | Expected Calibration Error (ECE): {r['ece']:.6f}")
    print(f"  Confusion Matrix: TN={r['cm']['tn']}, FP={r['cm']['fp']}, FN={r['cm']['fn']}, TP={r['cm']['tp']}")

# Export CSV
csv_rows = []
for r in results:
    csv_rows.append({
        "Model ID": r["model"],
        "Threat Task": r["threat"],
        "Dataset Source": r["dataset"],
        "Test Samples": r["test_samples"],
        "Reproduced Precision": round(r["precision"], 4),
        "Reproduced Recall": round(r["recall"], 4),
        "Reproduced F1": round(r["f1"], 4),
        "Reproduced ROC-AUC": round(r["roc_auc"], 4),
        "Reproduced PR-AUC": round(r["pr_auc"], 4),
        "False Positive Rate": round(r["fpr"], 4),
        "False Negative Rate": round(r["fnr"], 4),
        "Brier Score": round(r["brier_score"], 6),
        "Expected Calibration Error (ECE)": round(r["ece"], 6),
        "TN": r["cm"]["tn"],
        "FP": r["cm"]["fp"],
        "FN": r["cm"]["fn"],
        "TP": r["cm"]["tp"]
    })
df_out = pd.DataFrame(csv_rows)
out_csv = os.path.join(workspace, "reports", "independent_model_metrics.csv")
df_out.to_csv(out_csv, index=False)
print(f"\nSaved independent metrics to: {out_csv}")

import sys
import os
import json
import re
import math
import argparse
import joblib
import numpy as np

# Root paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")

# 1. Load SMS Scam Model
sms_model_path = os.path.join(MODELS_DIR, "sms_scam", "model.joblib")
sms_vec_path = os.path.join(MODELS_DIR, "sms_scam", "vectorizer.joblib")
sms_meta_path = os.path.join(MODELS_DIR, "sms_scam", "metadata.json")

# 2. Load Phishing URL Model
url_model_path = os.path.join(MODELS_DIR, "url_phishing", "model.joblib")
url_meta_path = os.path.join(MODELS_DIR, "url_phishing", "metadata.json")

# 3. Load Android Malware Model
apk_model_path = os.path.join(MODELS_DIR, "android_malware", "model.joblib")
apk_meta_path = os.path.join(MODELS_DIR, "android_malware", "metadata.json")
apk_schema_path = os.path.join(MODELS_DIR, "android_malware", "feature_schema.json")

# 4. Load Harassment Threat Model
h_model_path = os.path.join(MODELS_DIR, "harassment_threat", "model.joblib")
h_vec_path = os.path.join(MODELS_DIR, "harassment_threat", "vectorizer.joblib")
h_meta_path = os.path.join(MODELS_DIR, "harassment_threat", "metadata.json")

def normalize_sms(text):
    if not isinstance(text, str):
        return ""
    t = text.lower()
    t = re.sub(r'https?://\S+|www\.\S+', ' http_url_token ', t)
    t = re.sub(r'\+?\d[\d -]{8,}\d', ' phone_num_token ', t)
    t = re.sub(r'₹|\brs\.?|\binr\b', ' currency_token ', t)
    t = re.sub(r'\botp\b|\bpin\b|\bcode\b', ' otp_token ', t)
    # Normalize informal English & Hinglish SMS abbreviations consistently with ScannerX+ v3 training
    slang_map = [
        (r'\bu\b', 'you'),
        (r'\bur\b', 'your'),
        (r'\br\b', 'are'),
        (r"\bwon'?t\b|\bwont\b", 'will not'),
        (r"\bdon'?t\b|\bdont\b", 'do not'),
        (r"\bdidn'?t\b|\bdidnt\b", 'did not'),
        (r'\bfrnds?\b', 'friends'),
        (r'\bpics?\b', 'photos'),
        (r'\bmsg\b', 'message'),
        (r'\bpl[sz]\b', 'please'),
        (r'\b(\d+)k\b', r'\1 thousand'),
    ]
    for pat, repl in slang_map:
        t = re.sub(pat, repl, t)
    return t

TRUSTED_DOMAINS = {
    "rbi.org.in", "sbi.co.in", "onlinesbi.sbi", "hdfcbank.com", "icicibank.com",
    "axisbank.com", "kotak.com", "bankofbaroda.in", "punjabnationalbank.in",
    "canarabank.com", "uidai.gov.in", "incometax.gov.in", "mca.gov.in",
    "cybercrime.gov.in", "sachet.rbi.org.in", "kreditbee.in", "cred.club",
    "navi.com", "google.com", "github.com", "microsoft.com", "apple.com",
    "amazon.in", "wikipedia.org", "cloudflare.com", "stackoverflow.com",
    "iitb.ac.in", "iitd.ac.in", "iitm.ac.in"
}

try:
    _td_path = os.path.join(BASE_DIR, "models", "url_phishing", "trusted_domains.json")
    if os.path.exists(_td_path):
        with open(_td_path, "r", encoding="utf-8") as _f:
            _loaded_td = json.load(_f)
        if isinstance(_loaded_td, list):
            TRUSTED_DOMAINS.update(str(d).lower().strip() for d in _loaded_td if d)
except Exception:
    pass

def is_trusted_domain(hostname):
    h = str(hostname).lower().strip()
    if h.startswith("www."):
        h = h[4:]
    if not h or h.startswith(("sites.google.", "docs.google.", "drive.google.", "forms.gle")):
        return 0
    for td in TRUSTED_DOMAINS:
        if h == td or h.endswith("." + td):
            return 1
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

def predict_sms(text):
    if not os.path.exists(sms_model_path) or not os.path.exists(sms_vec_path):
        return {"error": "MODEL_UNAVAILABLE", "message": "SMS scam model artifact not found"}
    model = joblib.load(sms_model_path)
    vec = joblib.load(sms_vec_path)
    clean = normalize_sms(text)
    X = vec.transform([clean])
    prob = model.predict_proba(X)[0][1] # Probability of spam/smishing
    score = int(round(prob * 100))
    
    meta_ver = "vertex_sms_scam_v3.0.0"
    if os.path.exists(sms_meta_path):
        try:
            with open(sms_meta_path, "r", encoding="utf-8") as mf:
                meta_ver = json.load(mf).get("model_id", meta_ver)
        except Exception:
            pass
    category = "SAFE" if score < 30 else ("SUSPICIOUS" if score < 70 else "HIGH_RISK_SCAM")
    return {
        "task": "sms_scam_detection",
        "model_version": meta_ver,
        "algorithm": "Calibrated_LinearSVC",
        "risk_score": score,
        "risk_category": category,
        "calibrated_confidence": round(float(prob if prob >= 0.5 else 1 - prob), 4),
        "is_scam": bool(score >= 50),
        "explanation": f"Statistical text classification evaluates smishing probability at {score}%.",
        "limitations": "Trained on SMS corpora; may miss novel dialect encodings or obscure image attachments."
    }

def predict_url(url):
    if not os.path.exists(url_model_path):
        return {"error": "MODEL_UNAVAILABLE", "message": "Phishing URL model artifact not found"}
    model = joblib.load(url_model_path)
    feats = extract_url_features(url)
    prob = model.predict_proba([feats])[0][1]
    score = int(round(prob * 100))
    category = "LEGITIMATE" if score < 30 else ("SUSPICIOUS_PHISHING" if score < 70 else "HIGH_RISK_PHISHING")
    
    return {
        "task": "phishing_url_detection",
        "model_version": "vertex_url_phishing_v1.0.0",
        "algorithm": "HistGradientBoostingClassifier",
        "url": url,
        "risk_score": score,
        "risk_category": category,
        "calibrated_confidence": round(float(prob if prob >= 0.5 else 1 - prob), 4),
        "is_phishing": bool(score >= 50),
        "explanation": f"Lexical URL analysis detected {category.replace('_', ' ').lower()} characteristics (Entropy, TLD, Keyword patterns).",
        "limitations": "Evaluates static lexical characteristics; active payload delivery requires dynamic sandboxing."
    }

def predict_apk(declared_permissions):
    if not os.path.exists(apk_model_path):
        return {"error": "MODEL_UNAVAILABLE", "message": "Android malware model artifact not found"}
    model = joblib.load(apk_model_path)
    
    with open(apk_schema_path, "r") as f:
        schema = json.load(f)
    features_list = schema.get("features", [])
    
    norm_declared = set([p if p.startswith('android.permission.') else f'android.permission.{p}' for p in (declared_permissions or [])])
    vector = [1 if perm in norm_declared else 0 for perm in features_list]
    
    prob = model.predict_proba([vector])[0][1]
    score = int(round(prob * 100))
    category = "BENIGN" if score < 30 else ("POTENTIALLY_HARMFUL" if score < 65 else "MALICIOUS_PREDATORY")
    
    # Identify high-risk matched permissions
    dangerous_matches = [p for p in norm_declared if p in ["android.permission.READ_CONTACTS", "android.permission.READ_SMS", "android.permission.READ_CALL_LOG", "android.permission.SYSTEM_ALERT_WINDOW", "android.permission.BIND_ACCESSIBILITY_SERVICE"]]
    
    return {
        "task": "android_malware_classification",
        "model_version": "vertex_android_malware_v1.0.0",
        "algorithm": "Calibrated_RandomForest",
        "risk_score": score,
        "risk_category": category,
        "calibrated_confidence": round(float(prob if prob >= 0.5 else 1 - prob), 4),
        "is_malicious": bool(score >= 50),
        "critical_permissions_flagged": dangerous_matches,
        "explanation": f"Ensemble tree classifier evaluated permission profile: risk score {score}%. Flagged {len(dangerous_matches)} high-risk data-access vectors.",
        "limitations": "Evaluates static AndroidManifest declared permissions; runtime dynamic reflection requires device sandbox execution."
    }

def predict_harassment(text):
    if not os.path.exists(h_model_path) or not os.path.exists(h_vec_path):
        return {"error": "MODEL_UNAVAILABLE", "message": "Harassment threat model artifact not found"}
    model = joblib.load(h_model_path)
    vec = joblib.load(h_vec_path)
    clean = normalize_sms(text)
    X = vec.transform([clean])
    prob = model.predict_proba(X)[0][1]
    score = int(round(prob * 100))
    meta_ver = "vertex_harassment_threat_v3.0.0"
    if os.path.exists(h_meta_path):
        try:
            with open(h_meta_path, "r", encoding="utf-8") as mf:
                meta_ver = json.load(mf).get("model_id", meta_ver)
        except Exception:
            pass
    category = "LOW" if score < 30 else ("SUSPICIOUS_COLLECTION" if score < 65 else "COERCIVE_HARASSMENT")
    
    return {
        "task": "recovery_harassment_nlp",
        "model_version": meta_ver,
        "algorithm": "Calibrated_LinearSVC",
        "risk_score": score,
        "risk_category": category,
        "calibrated_confidence": round(float(prob if prob >= 0.5 else 1 - prob), 4),
        "is_extortionate": bool(score >= 50),
        "explanation": f"NLP analysis categorized recovery message as {category.replace('_', ' ').lower()}.",
        "limitations": "Trained on Indian recovery incident telemetry; relies on language tokens."
    }

def predict_reviews(reviews_input):
    try:
        import sys
        if BASE_DIR not in sys.path:
            sys.path.insert(0, BASE_DIR)
        from training.train_model_b import ReviewIntelligenceAnalyzer
        analyzer = ReviewIntelligenceAnalyzer()
        if isinstance(reviews_input, str):
            try:
                parsed = json.loads(reviews_input)
            except Exception:
                parsed = [reviews_input]
        else:
            parsed = reviews_input
        if not isinstance(parsed, list):
            parsed = [parsed]
        items = [r if isinstance(r, dict) else {"text": str(r)} for r in parsed]
        res = analyzer.analyze_batch(items)
        res["task"] = "review_intelligence_nlp"
        res["model_version"] = "borrowbeacon_reviews_nlp_v2.0.0"
        return res
    except Exception as exc:
        return {"error": "MODEL_UNAVAILABLE", "message": f"Review intelligence inference failed: {exc}"}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--task", choices=["sms", "url", "apk", "harassment", "reviews"], required=True)
    parser.add_argument("--input", required=True)
    args = parser.parse_args()
    
    res = {}
    if args.task == "sms":
        res = predict_sms(args.input)
    elif args.task == "url":
        res = predict_url(args.input)
    elif args.task == "apk":
        try:
            perms = json.loads(args.input)
        except:
            perms = [p.strip() for p in args.input.split(",")]
        res = predict_apk(perms)
    elif args.task == "harassment":
        res = predict_harassment(args.input)
    elif args.task == "reviews":
        res = predict_reviews(args.input)
        
    print(json.dumps(res, indent=2))

if __name__ == "__main__":
    main()

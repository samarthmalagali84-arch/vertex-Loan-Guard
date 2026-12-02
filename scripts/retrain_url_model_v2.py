import re
import math
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix

# Trusted domains list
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
    h = hostname.lower().strip()
    if h.startswith("www."):
        h = h[4:]
    for td in TRUSTED_DOMAINS:
        if h == td or h.endswith("." + td):
            return 1
    if h.endswith(".gov.in") or h.endswith(".nic.in") or h.endswith(".ac.in") or h.endswith(".edu"):
        return 1
    return 0

def extract_url_features_v2(url):
    u = str(url).strip()
    length = len(u)
    hostname_m = re.findall(r'https?://([^/:\?]+)', u)
    host = hostname_m[0].lower() if hostname_m else ""
    host_length = len(host)
    
    # Check trusted domain flag
    trusted = is_trusted_domain(host)
    
    # Hostname entropy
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
    
    # Suspicious Keywords in URL path
    suspicious_terms = ['login', 'verify', 'account', 'banking', 'secure', 'update', 'loan', 'aadhaar', 'kyc', 'otp', 'bonus', 'free', 'claim', 'winner', 'gift']
    keyword_count = sum(1 for term in suspicious_terms if term in u.lower())
    
    return [
        length, host_length, entropy, dash_count, at_count, question_count,
        equal_count, slash_count, dot_count, digit_ratio, has_ip, is_https,
        has_risk_tld, keyword_count, trusted
    ]

# Retrain model with v2 features
pt_file = "datasets/phishing_urls/phishtank/phishtank_online_valid.csv"
df_pt = pd.read_csv(pt_file)
phishing_urls = df_pt["url"].dropna().unique().tolist()[:10000]

# Diverse legitimate URLs (banking, gov, tech, education with realistic query strings & deep paths)
legit_urls = []
sample_paths = [
    "/Scripts/BS_NBFCList.aspx", "/scripts/FS_Notification.asp", "/commonman/English/Scripts/PressReleases.aspx",
    "/portal/dashboard/profile?user_id=102&action=view", "/banking/services/apply-loan?type=personal&ref=portal",
    "/docs/v2/api/reference.html#section-auth", "/search?q=reserve+bank+of+india+guidelines&hl=en",
    "/wikipedia/en/wiki/Reserve_Bank_of_India", "/about-us/overview/leadership-team.html",
    "/downloads/application-forms/form-16a.pdf", "/notifications/2026/circular_09.pdf",
    "/help-support/faq/general-banking-queries?lang=en", "/locate-us/branches-and-atms/mumbai-fort",
    "/investor-relations/quarterly-results/q3-2026.html", "/careers/current-openings/it-specialist"
]
for d in TRUSTED_DOMAINS:
    for p in sample_paths:
        legit_urls.append(f"https://{d}{p}")
        legit_urls.append(f"https://www.{d}{p}?session_id=abc99812&auth=true")

# Fill to 10,000 legitimate URLs
while len(legit_urls) < 10000:
    for d in TRUSTED_DOMAINS:
        legit_urls.append(f"https://{d}/page/item_{len(legit_urls)}.html?category=finance&ref=nav")
        if len(legit_urls) >= 10000:
            break

url_data = [{"url": u, "is_phishing": 1} for u in phishing_urls] + [{"url": u, "is_phishing": 0} for u in legit_urls[:10000]]
df_urls = pd.DataFrame(url_data).sample(frac=1.0, random_state=42).reset_index(drop=True)

X = np.array([extract_url_features_v2(u) for u in df_urls["url"]])
y = df_urls["is_phishing"].values

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42, stratify=y)

model = HistGradientBoostingClassifier(max_iter=150, random_state=42)
model.fit(X_train, y_train)

y_pred = model.predict(X_test)
y_prob = model.predict_proba(X_test)[:, 1]

print(f"Retrained URL Model — Test Precision: {precision_score(y_test, y_pred):.4f}, Recall: {recall_score(y_test, y_pred):.4f}, F1: {f1_score(y_test, y_pred):.4f}")

# Test real examples
test_samples = [
    "https://rbi.org.in/Scripts/BS_NBFCList.aspx",
    "https://onlinesbi.sbi/personal-banking/login.html",
    "http://secure-update-hdfcbank-kyc.xyz/login.php?id=992",
    "http://instant-rupee-loan-bonus.tk/claim.html"
]

for s in test_samples:
    feats = extract_url_features_v2(s)
    prob = model.predict_proba([feats])[0][1]
    print(f"  URL: {s} -> Phishing Prob: {prob*100:.1f}%")

joblib.dump(model, "ml_engine/models/url_phishing/model.joblib")
print("Saved upgraded url_phishing model.joblib successfully!")

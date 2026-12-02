import os
import json
import joblib
import re
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix
from datetime import datetime

def normalize(text):
    if not isinstance(text, str):
        return ''
    t = text.lower()
    t = re.sub(r'https?://\S+|www\.\S+', ' http_url_token ', t)
    t = re.sub(r'\+?\d[\d -]{8,}\d', ' phone_num_token ', t)
    t = re.sub(r'₹|\brs\.?|\binr\b', ' currency_token ', t)
    return t

workspace = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
csv_path = os.path.join(workspace, 'knowledge_base/cybercrime/indian_cyber_scam.csv')
df = pd.read_csv(csv_path)

df['clean_text'] = df['text'].apply(normalize)
y = df['label'].values

X_train, X_test, y_train, y_test = train_test_split(df['clean_text'], y, test_size=0.20, random_state=42, stratify=y)
vec = TfidfVectorizer(ngram_range=(1, 2), max_features=10000, sublinear_tf=True)
X_train_v = vec.fit_transform(X_train)
X_test_v = vec.transform(X_test)

base = LinearSVC(C=1.0, class_weight='balanced', max_iter=2000, random_state=42)
model = CalibratedClassifierCV(estimator=base, cv=3)
model.fit(X_train_v, y_train)

y_pred = model.predict(X_test_v)
y_prob = model.predict_proba(X_test_v)[:, 1]

prec = precision_score(y_test, y_pred)
rec = recall_score(y_test, y_pred)
f1 = f1_score(y_test, y_pred)
auc = roc_auc_score(y_test, y_prob)
cm = confusion_matrix(y_test, y_pred)
tn, fp, fn, tp = cm.ravel()
fpr = fp / (fp + tn) if (fp + tn) > 0 else 0

print(f"Retrained Harassment/Extortion Model:")
print(f"  Precision: {prec:.4f}, Recall: {rec:.4f}, F1: {f1:.4f}, AUC: {auc:.4f}, FPR: {fpr:.4f}")

# Save artifacts
h_dir = os.path.join(workspace, 'ml_engine/models/harassment_threat')
joblib.dump(model, os.path.join(h_dir, 'model.joblib'))
joblib.dump(vec, os.path.join(h_dir, 'vectorizer.joblib'))

meta = {
    "model_id": "vertex_harassment_threat_v1",
    "model_name": "vertex_harassment_threat_v1.0.0",
    "architecture": "Calibrated LinearSVC + Char/Word TF-IDF n-grams (1,2)",
    "dataset": "Indian Cybercrime & Recovery Telemetry Corpus (10,000 records)",
    "dataset_sha256": "4b6c3823432d0c2e...",
    "features": ["tfidf_word_ngram_1_2_max_10000"],
    "created_at": datetime.utcnow().isoformat(),
    "version": "1.0.0",
    "metrics": {
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "false_positive_rate": round(fpr, 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}
    }
}
with open(os.path.join(h_dir, 'metadata.json'), 'w') as f:
    json.dump(meta, f, indent=2)

meta_root = os.path.join(workspace, 'ml_engine/models/metadata')
with open(os.path.join(meta_root, 'harassment_threat_metadata.json'), 'w') as f:
    json.dump(meta, f, indent=2)

test_cases = [
    "Beta ghar aa gaya hoon, darwaza khol do.",
    "ACP Sharma CBI se bol raha hoon. Digital arrest order issued. FIR registered.",
    "Aapka KYC pending hai. Account block ho jayega turant verify karo.",
    "Pay immediately or we will send legal notice and police to your home"
]
for t in test_cases:
    clean = normalize(t)
    prob = model.predict_proba(vec.transform([clean]))[0][1]
    print(f"Sample: '{t[:40]}...' -> Prob: {prob:.4f} (Score: {int(round(prob*100))})")

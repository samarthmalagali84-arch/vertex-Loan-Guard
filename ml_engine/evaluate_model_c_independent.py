import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR.parent))

import json
import re
import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, VotingClassifier
from sklearn.pipeline import Pipeline
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.metrics import classification_report, confusion_matrix, f1_score, precision_score, recall_score

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data/processed/sms_messaging/indian_loan_fraud_messages.csv"
METRICS_PATH = BASE_DIR / "models/model_c_sms_messaging/metrics.json"

def run_independent_audit():
    print("=" * 80)
    print("SCAMSCOPE — INDEPENDENT EVALUATION OF MODEL C (SMS THREAT CLASSIFIER)")
    print("=" * 80)

    if not DATA_PATH.exists():
        print(f"Error: {DATA_PATH} not found.")
        return

    df = pd.read_csv(DATA_PATH)
    print(f"Loaded dataset: {DATA_PATH}")
    print(f"Total records: {len(df)}")
    print(f"Unique texts: {df['text'].nunique()}")

    # 1. Check Class Imbalance
    print("\n--- 1. Class Distribution & Imbalance ---")
    dist = df["category"].value_counts()
    for cat, count in dist.items():
        print(f"  {cat:32s}: {count:2d} samples ({count/len(df)*100:.1f}%)")

    # 2. Near-Duplicate & Template Leakage Analysis
    print("\n--- 2. Template / Near-Duplicate Analysis ---")
    texts = df["text"].tolist()
    near_dups = []
    for i in range(len(texts)):
        for j in range(i + 1, len(texts)):
            w1 = set(re.findall(r"\w+", texts[i].lower()))
            w2 = set(re.findall(r"\w+", texts[j].lower()))
            jaccard = len(w1 & w2) / len(w1 | w2) if (w1 | w2) else 0
            if jaccard > 0.65:
                near_dups.append((i, j, jaccard, df["category"].iloc[i], df["category"].iloc[j]))
    print(f"Pairs with high lexical similarity (Jaccard > 0.65): {len(near_dups)}")
    for i, j, sim, c1, c2 in near_dups[:5]:
        print(f"  [{c1}] vs [{c2}] (sim={sim:.2f}):")
        print(f"    1: {texts[i][:70]}...")
        print(f"    2: {texts[j][:70]}...")

    # 3. Reproduced Training Resubstitution vs Out-of-Fold Cross-Validation
    print("\n--- 3. Evaluation: Resubstitution vs Proper Out-of-Fold Pipeline ---")

    X = df["text"].fillna("")
    y = df["category"]
    labels = sorted(list(set(y)))

    # A: The original method in train_model_c: Fit vectorizer on ALL data, then evaluate on training data
    vec_leaky = TfidfVectorizer(ngram_range=(1, 2), max_features=2500, sublinear_tf=True)
    X_vec_all = vec_leaky.fit_transform(X)

    lr_resub = LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42)
    rf_resub = RandomForestClassifier(n_estimators=100, max_depth=10, class_weight="balanced", random_state=42)
    ensemble_resub = VotingClassifier(estimators=[('lr', lr_resub), ('rf', rf_resub)], voting='soft')
    ensemble_resub.fit(X_vec_all, y)
    preds_resub = ensemble_resub.predict(X_vec_all)

    resub_macro = f1_score(y, preds_resub, average="macro", zero_division=0)
    resub_weighted = f1_score(y, preds_resub, average="weighted", zero_division=0)
    print(f"Reported Resubstitution Metrics (Fit on All, Test on All):")
    print(f"  Macro F1:    {resub_macro:.4f}")
    print(f"  Weighted F1: {resub_weighted:.4f}")

    # Read previous metrics.json to check what was claimed
    if METRICS_PATH.exists():
        with open(METRICS_PATH, "r") as f:
            saved_m = json.load(f)
        print(f"Claimed in metrics.json:")
        print(f"  Macro F1:    {saved_m.get('macro_f1')}")
        print(f"  Weighted F1: {saved_m.get('weighted_f1')}")

    # B: Proper Strict Out-of-Fold Pipeline (TF-IDF fit ONLY inside each fold)
    print("\n--- 4. Strict Out-of-Fold Cross-Validation (Zero Feature Leakage) ---")
    pipe_lr = Pipeline([
        ('tfidf', TfidfVectorizer(ngram_range=(1, 2), max_features=2500, sublinear_tf=True)),
        ('clf', LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42))
    ])
    pipe_nb = Pipeline([
        ('tfidf', TfidfVectorizer(ngram_range=(1, 2), max_features=2500, sublinear_tf=True)),
        ('clf', MultinomialNB())
    ])
    pipe_rf = Pipeline([
        ('tfidf', TfidfVectorizer(ngram_range=(1, 2), max_features=2500, sublinear_tf=True)),
        ('clf', RandomForestClassifier(n_estimators=100, max_depth=10, class_weight="balanced", random_state=42))
    ])
    pipe_ensemble = Pipeline([
        ('tfidf', TfidfVectorizer(ngram_range=(1, 2), max_features=2500, sublinear_tf=True)),
        ('clf', VotingClassifier(
            estimators=[
                ('lr', LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42)),
                ('rf', RandomForestClassifier(n_estimators=100, max_depth=10, class_weight="balanced", random_state=42))
            ],
            voting='soft'
        ))
    ])

    skf = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)

    for m_name, pipe in [
        ("MultinomialNB Pipeline", pipe_nb),
        ("LogisticRegression Pipeline", pipe_lr),
        ("RandomForest Pipeline", pipe_rf),
        ("Ensemble (Voting LR+RF) Pipeline", pipe_ensemble)
    ]:
        oof_preds = cross_val_predict(pipe, X, y, cv=skf)
        m_f1 = f1_score(y, oof_preds, average="macro", zero_division=0)
        w_f1 = f1_score(y, oof_preds, average="weighted", zero_division=0)
        print(f"  {m_name:35s}: Out-of-Fold Macro F1 = {m_f1:.4f}, Weighted F1 = {w_f1:.4f}")

    # Detailed Per-Class Report on True Out-of-Fold Predictions for Selected Ensemble
    oof_ensemble_preds = cross_val_predict(pipe_ensemble, X, y, cv=skf)
    print("\n--- 5. True Out-of-Fold Classification Report (Selected Ensemble) ---")
    print(classification_report(y, oof_ensemble_preds, labels=labels, digits=4, zero_division=0))

    cm_oof = confusion_matrix(y, oof_ensemble_preds, labels=labels)
    print("Confusion Matrix (Out-of-Fold):")
    cm_df = pd.DataFrame(cm_oof, index=labels, columns=labels)
    print(cm_df.to_string())

    # 6. Evaluation of SMSThreatClassifier (Rules + ML Ensemble)
    print("\n--- 6. SMSThreatClassifier (Rules + ML Ensemble) on Dataset ---")
    from ml_engine.training.train_model_c_sms_threats import SMSThreatClassifier
    classifier = SMSThreatClassifier()
    
    clf_preds = []
    rule_hits = 0
    for idx, row in df.iterrows():
        t = row["text"]
        res = classifier.classify_message(t)
        clf_preds.append(res["category"])
        if "Rule Heuristic" in res.get("detection_method", ""):
            rule_hits += 1

    print(f"Total samples caught by deterministic rules: {rule_hits} / {len(df)} ({rule_hits/len(df)*100:.1f}%)")
    clf_macro = f1_score(y, clf_preds, average="macro", zero_division=0)
    clf_weighted = f1_score(y, clf_preds, average="weighted", zero_division=0)
    print(f"End-to-end (Rules + Resubstituted ML) Macro F1: {clf_macro:.4f}, Weighted F1: {clf_weighted:.4f}")
    
    # Check how many mismatches exist
    mismatches = [(df['category'].iloc[i], clf_preds[i], df['text'].iloc[i]) for i in range(len(df)) if df['category'].iloc[i] != clf_preds[i]]
    print(f"Total classification mismatches on dataset: {len(mismatches)}")
    for tc, pc, tx in mismatches:
        print(f"  True: {tc:28s} | Predicted: {pc:28s} | Text: {tx[:60]}...")

if __name__ == "__main__":
    run_independent_audit()

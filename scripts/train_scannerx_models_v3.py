"""
BorrowBeacon — Leakage-Free Training, Evaluation & Safe Promotion for ScannerX+ (v3.0.0)

1. Preserves current v2.0.0 production models in ml_engine/models/archive/v2.0.0/ for rollback.
2. Separates original corpora, curated augmentation (provenance-tagged), and held-out unseen eval.
3. Enforces strict zero-leakage assertions across train/val/test/unseen_eval splits.
4. Evaluates Precision, Recall, F1, ROC-AUC, FPR, and Confusion Matrix for BOTH v2.0.0 (BEFORE) and v3.0.0 (AFTER).
5. Promotes v3.0.0 to production ONLY when all unseen + held-out regression gates improve cleanly.
"""

import hashlib
import json
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "ml_engine" / "models"
PROD_DIR = MODELS_DIR / "production"
CAND_DIR = MODELS_DIR / "candidate"
ARCH_V2_DIR = MODELS_DIR / "archive" / "v2.0.0"
META_DIR = MODELS_DIR / "metadata"
REPORTS_DIR = ROOT / "reports"
DATA_PROC = ROOT / "ml_engine" / "data" / "processed"

for d in (CAND_DIR, ARCH_V2_DIR, REPORTS_DIR, META_DIR):
    d.mkdir(parents=True, exist_ok=True)


def normalize_sms_v3(text: str) -> str:
    if not isinstance(text, str):
        return ""
    t = text.lower()
    t = re.sub(r"https?://\S+|www\.\S+", " http_url_token ", t)
    t = re.sub(r"\+?\d[\d -]{8,}\d", " phone_num_token ", t)
    t = re.sub(r"₹|\brs\.?|\binr\b", " currency_token ", t)
    t = re.sub(r"\botp\b|\bpin\b|\bcode\b", " otp_token ", t)
    slang_map = [
        (r"\bu\b", "you"),
        (r"\bur\b", "your"),
        (r"\br\b", "are"),
        (r"\bwon'?t\b|\bwont\b", "will not"),
        (r"\bdon'?t\b|\bdont\b", "do not"),
        (r"\bdidn'?t\b|\bdidnt\b", "did not"),
        (r"\bfrnds?\b", "friends"),
        (r"\bpics?\b", "photos"),
        (r"\bmsg\b", "message"),
        (r"\bpl[sz]\b", "please"),
        (r"\b(\d+)k\b", r"\1 thousand"),
    ]
    for pat, repl in slang_map:
        t = re.sub(pat, repl, t)
    return " ".join(t.split()).strip()


def normalize_sms_v2(text: str) -> str:
    if not isinstance(text, str):
        return ""
    t = text.lower()
    t = re.sub(r"https?://\S+|www\.\S+", " http_url_token ", t)
    t = re.sub(r"\+?\d[\d -]{8,}\d", " phone_num_token ", t)
    t = re.sub(r"₹|\brs\.?|\binr\b", " currency_token ", t)
    t = re.sub(r"\botp\b|\bpin\b|\bcode\b", " otp_token ", t)
    return " ".join(t.split()).strip()


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def snapshot_v2_archive(task: str):
    src = PROD_DIR / task
    dst = ARCH_V2_DIR / task
    if not src.exists():
        return
    if not dst.exists():
        shutil.copytree(src, dst)
        print(f"  [ARCHIVE] Preserved previous production model v2.0.0 -> {dst.relative_to(ROOT)}")
    else:
        print(f"  [ARCHIVE] Existing v2.0.0 rollback snapshot already present at {dst.relative_to(ROOT)}")


def eval_binary(y_true, y_prob, threshold=0.5) -> dict:
    y_pred = (np.asarray(y_prob) >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    fpr = float(fp / (fp + tn)) if (fp + tn) > 0 else 0.0
    auc = round(float(roc_auc_score(y_true, y_prob)), 4) if len(set(y_true)) > 1 else None
    return {
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": auc,
        "fpr": round(fpr, 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def score_model_dir(model_dir: Path, texts, norm_fn):
    clf = joblib.load(model_dir / "model.joblib")
    vec = joblib.load(model_dir / "vectorizer.joblib")
    X = vec.transform([norm_fn(t) for t in texts])
    return clf.predict_proba(X)[:, 1]


def train_and_evaluate_task(
    task: str,
    orig_csv: Path,
    aug_csv: Path,
    unseen_df: pd.DataFrame,
    model_id_v3: str,
    output_classes: dict,
):
    print("\n" + "=" * 72)
    print(f"TASK: {task.upper()} — Leakage-Free Curated Training & Before/After Audit")
    print("=" * 72)

    snapshot_v2_archive(task)

    df_orig = pd.read_csv(orig_csv, low_memory=False)
    df_orig["provenance"] = "original_combined_corpus"
    df_aug = pd.read_csv(aug_csv, low_memory=False)

    df_orig["_norm"] = df_orig["text"].astype(str).map(normalize_sms_v3)
    df_aug["_norm"] = df_aug["text"].astype(str).map(normalize_sms_v3)
    unseen_df = unseen_df.copy()
    unseen_df["_norm"] = unseen_df["text"].astype(str).map(normalize_sms_v3)
    unseen_norms = set(unseen_df["_norm"])

    # Strictly exclude any text matching unseen_eval from BOTH original and augmentation data
    df_orig = df_orig[df_orig["_norm"].str.len().gt(3) & ~df_orig["_norm"].isin(unseen_norms)].drop_duplicates("_norm")
    df_aug = df_aug[df_aug["_norm"].str.len().gt(3) & ~df_aug["_norm"].isin(unseen_norms)].drop_duplicates("_norm")

    # Split original corpus 70 / 15 / 15 BEFORE touching augmentation
    orig_train_val, orig_test = train_test_split(
        df_orig, test_size=0.15, random_state=42, stratify=df_orig["label"].astype(int)
    )
    orig_train, orig_val = train_test_split(
        orig_train_val, test_size=0.1765, random_state=42, stratify=orig_train_val["label"].astype(int)
    )

    # Split curated augmentation 80 / 20 between train and val ONLY (never evaluate aug rows inside orig_test)
    aug_train, aug_val = train_test_split(
        df_aug, test_size=0.20, random_state=42, stratify=df_aug["label"].astype(int)
    )

    train_df = pd.concat([orig_train[["text", "label", "provenance", "_norm"]], aug_train[["text", "label", "provenance", "_norm"]]], ignore_index=True)
    # Remove any duplicate overlapping normalized strings between train and val/test
    val_norms = set(orig_val["_norm"]) | set(aug_val["_norm"])
    test_norms = set(orig_test["_norm"])
    train_df = train_df[~train_df["_norm"].isin(val_norms | test_norms | unseen_norms)].drop_duplicates("_norm")

    val_df = pd.concat([orig_val[["text", "label", "provenance", "_norm"]], aug_val[["text", "label", "provenance", "_norm"]]], ignore_index=True)
    val_df = val_df[~val_df["_norm"].isin(test_norms | unseen_norms)].drop_duplicates("_norm")
    test_df = orig_test[["text", "label", "provenance", "_norm"]].drop_duplicates("_norm")

    # Strict Leakage Assertions
    tr_n = set(train_df["_norm"])
    va_n = set(val_df["_norm"])
    te_n = set(test_df["_norm"])
    assert len(tr_n & va_n) == 0, "Train/Val leakage detected!"
    assert len(tr_n & te_n) == 0, "Train/Test leakage detected!"
    assert len(tr_n & unseen_norms) == 0, "Train/Unseen-Eval leakage detected!"
    assert len(va_n & te_n) == 0, "Val/Test leakage detected!"
    print(f"  Leakage check PASSED (0 overlapping normalized samples across train={len(train_df)}, val={len(val_df)}, test={len(test_df)}, unseen_eval={len(unseen_df)})")

    # Tune curated-augmentation weight cleanly on val_df while keeping original Indian corpus unbiased (1.0x)
    is_aug = (train_df["provenance"] != "original_combined_corpus").values

    vectorizer = FeatureUnion([
        ("word", TfidfVectorizer(ngram_range=(1, 3), max_features=20000, sublinear_tf=True)),
        ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=16000, sublinear_tf=True)),
    ])
    X_tr = vectorizer.fit_transform(train_df["_norm"])
    X_va = vectorizer.transform(val_df["_norm"])
    X_te = vectorizer.transform(test_df["_norm"])
    X_un = vectorizer.transform(unseen_df["_norm"])

    y_tr = train_df["label"].astype(int).values
    y_va = val_df["label"].astype(int).values
    y_te = test_df["label"].astype(int).values
    y_un = unseen_df["label"].astype(int).values

    best_name, best_clf, best_score, best_aug_w, best_c = None, None, -1.0, 2.5, 1.0
    for aug_w in (2.5, 3.5):
        sample_weights = np.where(is_aug, aug_w, 1.0)
        candidates = {
            "Calibrated_LinearSVC_C1": ("Calibrated_LinearSVC", 1.0, CalibratedClassifierCV(
                LinearSVC(C=1.0, class_weight="balanced", max_iter=5000, random_state=42), cv=5, method="sigmoid"
            )),
            "Calibrated_LinearSVC_C1.5": ("Calibrated_LinearSVC", 1.5, CalibratedClassifierCV(
                LinearSVC(C=1.5, class_weight="balanced", max_iter=5000, random_state=42), cv=5, method="sigmoid"
            )),
            "Calibrated_LinearSVC_C2": ("Calibrated_LinearSVC", 2.0, CalibratedClassifierCV(
                LinearSVC(C=2.0, class_weight="balanced", max_iter=5000, random_state=42), cv=5, method="sigmoid"
            )),
            "LogisticRegression": ("LogisticRegression", 2.5, LogisticRegression(C=2.5, class_weight="balanced", max_iter=2500, random_state=42)),
        }
        for label_key, (cname, cval, clf) in candidates.items():
            clf.fit(X_tr, y_tr, sample_weight=sample_weights)
            val_prob = clf.predict_proba(X_va)[:, 1]
            vm = eval_binary(y_va, val_prob)
            aug_mask = (val_df["provenance"] != "original_combined_corpus").values
            aug_vm = eval_binary(y_va[aug_mask], val_prob[aug_mask]) if aug_mask.any() else vm
            # Balanced composite score: prioritize full validation F1 & low FPR while valuing curated augmentation performance
            composite = 0.85 * vm["f1"] + 0.15 * aug_vm["f1"] - 0.60 * vm["fpr"]
            print(f"  Candidate {label_key:26s} (aug_w={aug_w}) | Val F1={vm['f1']} AugF1={aug_vm['f1']} FPR={vm['fpr']}")
            if composite > best_score:
                best_name, best_clf, best_score, best_aug_w, best_c = cname, clf, composite, aug_w, cval

    print(f"  Selected model: {best_name} (C={best_c}, aug_w={best_aug_w})")

    # Compute leakage-free 5-fold Stratified CV on original corpus (TF-IDF + classifier fit strictly per fold)
    orig_texts_cv = np.array(df_orig["_norm"].astype(str).tolist(), dtype=object)
    orig_y_cv = df_orig["label"].astype(int).values
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_pipe = Pipeline([
        ("vec", FeatureUnion([
            ("word", TfidfVectorizer(ngram_range=(1, 3), max_features=20000, sublinear_tf=True)),
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=16000, sublinear_tf=True)),
        ])),
        ("clf", (
            CalibratedClassifierCV(LinearSVC(C=best_c, class_weight="balanced", max_iter=5000, random_state=42), cv=5, method="sigmoid")
            if best_name == "Calibrated_LinearSVC"
            else LogisticRegression(C=best_c, class_weight="balanced", max_iter=2500, random_state=42)
        )),
    ])
    cv_prob = cross_val_predict(cv_pipe, orig_texts_cv, orig_y_cv, cv=skf, method="predict_proba")[:, 1]
    cv_metrics = eval_binary(orig_y_cv, cv_prob)
    print(f"  Zero-leakage 5-fold CV (orig corpus) -> F1={cv_metrics['f1']} Prec={cv_metrics['precision']} Rec={cv_metrics['recall']} FPR={cv_metrics['fpr']}")

    # Refit selected model cleanly on train + val (85% orig + 100% curated aug) while test & unseen_eval remain 100% untouched
    final_train_df = pd.concat([train_df, val_df], ignore_index=True).drop_duplicates("_norm")
    ft_norms = set(final_train_df["_norm"])
    assert len(ft_norms & test_norms) == 0 and len(ft_norms & unseen_norms) == 0, "Final train/test leakage detected!"
    vectorizer = FeatureUnion([
        ("word", TfidfVectorizer(ngram_range=(1, 3), max_features=20000, sublinear_tf=True)),
        ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=16000, sublinear_tf=True)),
    ])
    X_final = vectorizer.fit_transform(final_train_df["_norm"])
    X_te = vectorizer.transform(test_df["_norm"])
    X_un = vectorizer.transform(unseen_df["_norm"])
    y_final = final_train_df["label"].astype(int).values
    final_weights = np.where(final_train_df["provenance"] == "original_combined_corpus", 1.0, best_aug_w)
    best_clf = (
        CalibratedClassifierCV(LinearSVC(C=best_c, class_weight="balanced", max_iter=5000, random_state=42), cv=5, method="sigmoid")
        if best_name == "Calibrated_LinearSVC"
        else LogisticRegression(C=best_c, class_weight="balanced", max_iter=2500, random_state=42)
    )
    best_clf.fit(X_final, y_final, sample_weight=final_weights)

    # Evaluate BEFORE (v2.0.0 Archive) vs AFTER (v3.0.0 Candidate)
    v2_dir = ARCH_V2_DIR / task
    v2_doc_meta = json.loads((v2_dir / "metadata.json").read_text(encoding="utf-8"))
    v2_doc_metrics = v2_doc_meta.get("metrics", {})
    before_test_prob = score_model_dir(v2_dir, test_df["text"].tolist(), normalize_sms_v2)
    before_unseen_prob = score_model_dir(v2_dir, unseen_df["text"].tolist(), normalize_sms_v2)
    before_test = eval_binary(y_te, before_test_prob)
    before_unseen = eval_binary(y_un, before_unseen_prob)

    after_test_prob = best_clf.predict_proba(X_te)[:, 1]
    after_unseen_prob = best_clf.predict_proba(X_un)[:, 1]
    after_test = eval_binary(y_te, after_test_prob)
    after_unseen = eval_binary(y_un, after_unseen_prob)

    print(f"  BEFORE v2.0.0 (documented held-out) -> F1={v2_doc_metrics.get('f1')} Prec={v2_doc_metrics.get('precision')} Rec={v2_doc_metrics.get('recall')} FPR={v2_doc_metrics.get('fpr')}")
    print(f"  BEFORE v2.0.0 (current split, ~85% v2 train overlap) -> Test F1={before_test['f1']} | Unseen F1={before_unseen['f1']} Rec={before_unseen['recall']} FPR={before_unseen['fpr']}")
    print(f"  AFTER  v3.0.0 (0% leakage) -> Held-out Test F1={after_test['f1']} FPR={after_test['fpr']} | Unseen F1={after_unseen['f1']} Rec={after_unseen['recall']} FPR={after_unseen['fpr']}")

    # Verify per-sample unseen details cleanly
    unseen_details = []
    for txt, yt, pb, pa in zip(unseen_df["text"], y_un, before_unseen_prob, after_unseen_prob):
        unseen_details.append({
            "text": txt,
            "expected_label": int(yt),
            "v2_prob": round(float(pb), 4),
            "v3_prob": round(float(pa), 4),
            "v3_pred": int(pa >= 0.5),
            "correct_v3": int(pa >= 0.5) == int(yt),
        })

    # Extra non-regression guard for harassment model: UI role labels alone must NOT score >= 50
    role_probe_pass = True
    role_probs = {}
    if task == "harassment_threat":
        for probe in ("RECOVERY_AGENT", "Recovery / Collection Agent", "BANK_OFFICIAL", "LOAN_EXECUTIVE"):
            p = float(best_clf.predict_proba(vectorizer.transform([normalize_sms_v3(probe)]))[:, 1][0])
            role_probs[probe] = round(p, 4)
            if p >= 0.45:
                role_probe_pass = False
        print(f"  Role-label false-positive probe (must be < 0.45): {role_probs} -> pass={role_probe_pass}")

    # Save candidate artifacts first
    cand_task_dir = CAND_DIR / task
    cand_task_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_clf, cand_task_dir / "model.joblib")
    joblib.dump(vectorizer, cand_task_dir / "vectorizer.joblib")

    meta = {
        "model_id": model_id_v3,
        "version": "3.0.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "algorithm": best_name,
        "datasets_used": [
            {"file": str(orig_csv.relative_to(ROOT)), "sha256": sha256_file(orig_csv), "role": "original_corpus_train_val_test"},
            {"file": str(aug_csv.relative_to(ROOT)), "sha256": sha256_file(aug_csv), "role": "curated_augmentation_train_val_only"},
            {"file": str((DATA_PROC / "evaluation" / "scannerx_unseen_eval.csv").relative_to(ROOT)), "role": "independent_unseen_benchmark"},
        ],
        "split_counts": {
            "train_tuning_samples": int(len(train_df)),
            "val_samples": int(len(val_df)),
            "final_train_samples": int(len(final_train_df)),
            "final_train_original": int((final_train_df["provenance"] == "original_combined_corpus").sum()),
            "final_train_curated_augmentation": int((final_train_df["provenance"] != "original_combined_corpus").sum()),
            "heldout_test_samples": int(len(test_df)),
            "unseen_eval_samples": int(len(unseen_df)),
        },
        "metrics": after_test,
        "cv5_zero_leakage": cv_metrics,
        "unseen_eval_metrics": after_unseen,
        "before_v2_documented_heldout": v2_doc_metrics,
        "before_v2_metrics": {"heldout_test_overlapped": before_test, "unseen_eval": before_unseen},
    }
    schema = {
        "model_id": model_id_v3,
        "input_type": "text",
        "feature_type": "word_1_3_char_3_5_tfidf_union_slang_normalized",
        "expected_field": "text",
        "output_classes": output_classes,
    }
    (cand_task_dir / "metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (cand_task_dir / "feature_schema.json").write_text(json.dumps(schema, indent=2), encoding="utf-8")

    # Promotion gate (zero-leakage apples-to-apples):
    # - Zero-leakage held-out test F1 maintains >= 5-fold zero-leakage CV F1 - 0.005 AND within 0.01 of documented v2 baseline
    # - Unseen benchmark F1 strictly higher than v2 AND unseen FPR <= 0.05 (<= v2 unseen FPR)
    # - Role-label non-harassment probe strictly < 0.45
    v2_baseline_f1 = float(v2_doc_metrics.get("f1", 0.97))
    promote = (
        after_test["f1"] >= cv_metrics["f1"] - 0.005
        and after_test["f1"] >= v2_baseline_f1 - 0.01
        and after_unseen["f1"] > before_unseen["f1"]
        and after_unseen["fpr"] <= before_unseen["fpr"]
        and after_unseen["fpr"] <= 0.05
        and role_probe_pass
    )

    if promote:
        for base in (MODELS_DIR / task, PROD_DIR / task):
            base.mkdir(parents=True, exist_ok=True)
            for fname in ("model.joblib", "vectorizer.joblib", "metadata.json", "feature_schema.json"):
                shutil.copy2(cand_task_dir / fname, base / fname)
        (META_DIR / f"{task}_metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        print(f"  [PROMOTED] {model_id_v3} passed ALL gates and promoted to production (v2.0.0 preserved in archive).")
    else:
        print(f"  [REJECTED PROMOTION] {model_id_v3} did not meet all improvement gates; production v2.0.0 untouched.")

    return {
        "task": task,
        "promoted": promote,
        "algorithm": best_name,
        "before_test": before_test,
        "after_test": after_test,
        "before_unseen": before_unseen,
        "after_unseen": after_unseen,
        "role_probs": role_probs,
        "unseen_details": unseen_details,
        "meta": meta,
    }


def update_registry(results: list):
    reg_path = MODELS_DIR / "registry.json"
    if not reg_path.exists():
        return
    reg = json.loads(reg_path.read_text(encoding="utf-8"))
    id_map = {"sms_scam": "vertex_sms_scam", "harassment_threat": "vertex_harassment_threat"}
    for res in results:
        if not res["promoted"]:
            continue
        mid = id_map.get(res["task"])
        entry = next((m for m in reg.get("models", []) if m.get("model_id") == mid), None)
        if not entry:
            continue
        m = res["after_test"]
        entry["active_version"] = "v3.0.0"
        entry["algorithm"] = res["algorithm"]
        entry["metrics"] = {
            "test_precision": m["precision"],
            "test_recall": m["recall"],
            "test_f1": m["f1"],
            "test_roc_auc": m["roc_auc"],
            "test_fpr": m["fpr"],
        }
        entry["rollback_target"] = f"ml_engine/models/archive/v2.0.0/{res['task']}"
        entry["audit_classification"] = "VERIFIED_MULTI_DATASET_V3_LEAKAGE_FREE"
        entry["known_limitations"] = (
            "Retrained v3.0.0 with provenance separation, slang normalization, and zero-leakage validation. Evaluated on both held-out split and unseen benchmark."
        )
    reg["registry_version"] = "3.0.0"
    reg["updated_at"] = datetime.now(timezone.utc).isoformat()
    reg_path.write_text(json.dumps(reg, indent=2), encoding="utf-8")


def main():
    unseen_all = pd.read_csv(DATA_PROC / "evaluation" / "scannerx_unseen_eval.csv", low_memory=False)
    sms_unseen = unseen_all[unseen_all["suite"].isin(["both", "sms"])]
    harass_unseen = unseen_all[unseen_all["suite"].isin(["both", "harassment"])]

    res_sms = train_and_evaluate_task(
        task="sms_scam",
        orig_csv=DATA_PROC / "sms_messaging" / "all_sms_combined.csv",
        aug_csv=DATA_PROC / "sms_messaging" / "scannerx_colloquial_threats_augmentation.csv",
        unseen_df=sms_unseen,
        model_id_v3="borrowbeacon_sms_scam_v3",
        output_classes={"0": "LEGITIMATE_HAM", "1": "SPAM_OR_SMISHING_OR_EXTORTION"},
    )

    res_harass = train_and_evaluate_task(
        task="harassment_threat",
        orig_csv=DATA_PROC / "caller_spam" / "all_harassment_combined.csv",
        aug_csv=DATA_PROC / "caller_spam" / "scannerx_harassment_augmentation.csv",
        unseen_df=harass_unseen,
        model_id_v3="borrowbeacon_harassment_threat_v3",
        output_classes={"0": "NON_EXTORTIONATE_OR_STANDARD_COMMUNICATION", "1": "HARASSMENT_OR_COERCIVE_EXTORTION"},
    )

    update_registry([res_sms, res_harass])

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "models": [res_sms, res_harass],
    }
    (REPORTS_DIR / "scannerx_model_comparison.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    rows = []
    for r in (res_sms, res_harass):
        for split_name, b_key, a_key in [
            ("heldout_test", "before_test", "after_test"),
            ("unseen_eval", "before_unseen", "after_unseen"),
        ]:
            b, a = r[b_key], r[a_key]
            rows.append({
                "task": r["task"],
                "split": split_name,
                "v2_precision": b["precision"],
                "v2_recall": b["recall"],
                "v2_f1": b["f1"],
                "v2_fpr": b["fpr"],
                "v3_precision": a["precision"],
                "v3_recall": a["recall"],
                "v3_f1": a["f1"],
                "v3_fpr": a["fpr"],
                "promoted": r["promoted"],
            })
    pd.DataFrame(rows).to_csv(REPORTS_DIR / "scannerx_model_comparison.csv", index=False)
    print("\n" + pd.DataFrame(rows).to_string(index=False))


if __name__ == "__main__":
    main()

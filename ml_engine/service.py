"""
ScamScope — Python Inference Microservice
Exposes REST API and CLI interface for:
- Model A: Android Security Classifier (Permissions & Aggressive Profiling)
- Model B: Review Intelligence NLP Classifier (Complaints & Harassment)
- Model C: SMS & Messaging Scam Intelligence Classifier (10 Threat Categories)
- Module C: Authoritative RBI Regulated Entities Directory & DLA Matching
- Module D: Caller Reputation & Threat Intelligence Engine (Privacy-Preserving SHA-256)
- Module E: Android APK Static Security & Predatory Behavior Analyzer (Androguard)
- Module F: AI Loan Agreement & Key Fact Statement (KFS) Analyzer (pypdf + RBI Directives)
"""

import sys
import json
import base64
import argparse
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Any, List, Optional

# Ensure ml_engine root is in path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from engine.risk_engine import ScamScopeRiskEngine
from engine.caller_intelligence import CallerThreatEngine
from engine.apk_analyzer import APKStaticAnalyzer
from engine.loan_agreement_analyzer import LoanAgreementAnalyzer
from training.train_model_c_sms_threats import SMSThreatClassifier
from pipelines.download_pipeline import check_kaggle_credentials

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

# Initialize FastAPI App
app = FastAPI(
    title="ScamScope ML Detection Engine",
    description="Inference API for App Risk, SMS Scams, Caller Reputation, APK Analysis, and Loan Agreements",
    version="2.1.0"
)

# Instantiate engines once at startup
engine = ScamScopeRiskEngine()
caller_engine = CallerThreatEngine()
apk_analyzer = APKStaticAnalyzer()
loan_doc_analyzer = LoanAgreementAnalyzer()
try:
    sms_classifier = SMSThreatClassifier()
except Exception:
    sms_classifier = None

BASE_DIR = Path(__file__).resolve().parent


class EvaluateRequest(BaseModel):
    app_name: str = Field(..., min_length=1, description="Application display name")
    package_name: Optional[str] = Field(None, description="Android package name / appId")
    developer_name: Optional[str] = Field(None, description="Developer or company name")
    developer_website: Optional[str] = Field(None, description="Official developer website URL")
    developer_email: Optional[str] = Field(None, description="Developer support email")
    privacy_policy: Optional[str] = Field(None, description="Privacy policy link")
    claimed_lender: Optional[str] = Field(None, description="Lender or NBFC claimed in app")
    declared_permissions: Optional[List[str]] = Field(None, description="List of permissions")
    permissions_available: Optional[bool] = Field(None, description="Whether permissions data was retrieved/available")
    reviews: Optional[List[Dict[str, Any]]] = Field(None, description="Array of customer review objects")
    reviews_available: Optional[bool] = Field(None, description="Whether reviews data was retrieved/available")
    source_urls: Optional[List[str]] = Field(default_factory=list, description="Discovered source links")
    checked_sources: Optional[List[Dict[str, Any]]] = Field(default_factory=list, description="Checked sources breakdown")


class MessageEvaluateRequest(BaseModel):
    text: str = Field(..., min_length=1, description="Raw message text to evaluate")
    platform: Optional[str] = Field("SMS", description="Source platform (SMS, WhatsApp, Email)")
    sender: Optional[str] = Field(None, description="Sender header or phone number")


class CallerEvaluateRequest(BaseModel):
    phone_number: str = Field(..., min_length=5, description="Phone number to evaluate")


class APKInspectRequest(BaseModel):
    apk_base64: Optional[str] = Field(None, description="Base64 encoded APK file bytes")
    declared_permissions: Optional[List[str]] = Field(None, description="List of permissions if raw file unavailable")
    filename: Optional[str] = Field("uploaded.apk", description="Filename")


class LoanDocInspectRequest(BaseModel):
    pdf_base64: str = Field(..., description="Base64 encoded PDF file bytes")
    filename: Optional[str] = Field("loan_agreement.pdf", description="Filename")


@app.get("/health")
def health_check():
    return {
        "status": "online",
        "service": "ScamScope ML Detection Engine",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "models_loaded": {
            "model_a_android_security": True,
            "model_b_review_intelligence": True,
            "model_c_sms_messaging": sms_classifier is not None,
            "module_c_lender_verifier": True,
            "module_d_caller_intelligence": True,
            "module_e_apk_static_analyzer": apk_analyzer.androguard_available,
            "module_f_loan_doc_analyzer": loan_doc_analyzer.pypdf_available
        }
    }


@app.get("/models/status")
def models_status():
    model_a_metrics_path = BASE_DIR / "models" / "model_a_android_security" / "metrics.json"
    model_a_meta_path = BASE_DIR / "models" / "model_a_android_security" / "metadata.json"
    model_b_metrics_path = BASE_DIR / "models" / "model_b_review_intelligence" / "metrics.json"
    model_b_meta_path = BASE_DIR / "models" / "model_b_review_intelligence" / "metadata.json"
    model_c_metrics_path = BASE_DIR / "models" / "model_c_sms_messaging" / "metrics.json"
    model_c_meta_path = BASE_DIR / "models" / "model_c_sms_messaging" / "metadata.json"

    model_a_metrics = json.loads(model_a_metrics_path.read_text(encoding="utf-8")) if model_a_metrics_path.exists() else {}
    model_a_meta = json.loads(model_a_meta_path.read_text(encoding="utf-8")) if model_a_meta_path.exists() else {}
    model_b_metrics = json.loads(model_b_metrics_path.read_text(encoding="utf-8")) if model_b_metrics_path.exists() else {}
    model_b_meta = json.loads(model_b_meta_path.read_text(encoding="utf-8")) if model_b_meta_path.exists() else {}
    model_c_metrics = json.loads(model_c_metrics_path.read_text(encoding="utf-8")) if model_c_metrics_path.exists() else {}
    model_c_meta = json.loads(model_c_meta_path.read_text(encoding="utf-8")) if model_c_meta_path.exists() else {}

    return {
        "engine_version": "2.1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "models": {
            "model_a_android_security": {
                "name": model_a_meta.get("model_name", "Android Security Classifier"),
                "version": model_a_meta.get("version", "1.0.0"),
                "algorithm": model_a_meta.get("algorithm", "LogisticRegression + CalibratedCV"),
                "test_metrics": {
                    "precision": model_a_metrics.get("precision"),
                    "recall": model_a_metrics.get("recall"),
                    "f1_score": model_a_metrics.get("f1_score"),
                    "roc_auc": model_a_metrics.get("roc_auc"),
                    "false_positive_rate": model_a_metrics.get("false_positive_rate")
                },
                "feature_count": model_a_meta.get("feature_count", 26),
                "limitation": model_a_meta.get("strict_limitation")
            },
            "model_b_review_intelligence": {
                "name": model_b_meta.get("model_name", "Review Intelligence NLP Classifier"),
                "version": model_b_meta.get("version", "1.0.0"),
                "vectorizer": model_b_meta.get("vectorizer", "TF-IDF"),
                "classifier": model_b_meta.get("classifier", "LogisticRegression"),
                "categories_tracked": model_b_meta.get("categories", []),
                "test_metrics": {
                    "macro_f1": model_b_metrics.get("macro_f1"),
                    "weighted_f1": model_b_metrics.get("weighted_f1"),
                    "weighted_precision": model_b_metrics.get("weighted_precision"),
                    "weighted_recall": model_b_metrics.get("weighted_recall")
                },
                "limitation": model_b_meta.get("strict_limitation")
            },
            "model_c_sms_messaging": {
                "name": model_c_meta.get("model_name", "SMS & Messaging Threat Intelligence Classifier"),
                "version": model_c_meta.get("version", "1.0.0"),
                "architecture": model_c_meta.get("architecture", "Ensemble (Voting LR+RF)"),
                "categories_tracked": model_c_meta.get("categories", []),
                "test_metrics": {
                    "macro_f1": model_c_metrics.get("macro_f1"),
                    "weighted_f1": model_c_metrics.get("weighted_f1"),
                    "weighted_precision": model_c_metrics.get("weighted_precision"),
                    "weighted_recall": model_c_metrics.get("weighted_recall")
                },
                "limitation": model_c_meta.get("strict_limitation")
            },
            "module_c_regulatory_verification": {
                "name": "Authoritative RBI Regulated Entities Directory",
                "version": "rbi_lenders_registry_v1",
                "regulated_entities_count": len(engine.lender_verifier.regulated_lenders),
                "confirmed_dlas_count": len(engine.lender_verifier.known_dlas),
                "sachet_alerts_count": len(engine.lender_verifier.sachet_alerts),
                "authoritative_sources": ["https://www.rbi.org.in/", "https://sachet.rbi.org.in/"]
            },
            "module_d_caller_intelligence": {
                "name": "Privacy-Preserving Caller Reputation Engine",
                "version": "caller_reputation_v1",
                "indexed_records": len(caller_engine.registry_df),
                "hashing_algorithm": "SHA-256",
                "truecaller_adapter_ready": caller_engine.truecaller_adapter.is_configured
            },
            "module_e_apk_analyzer": {
                "name": "Android APK Static Security Analyzer",
                "tool": f"Androguard {apk_analyzer.tool_version}",
                "status": "READY" if apk_analyzer.androguard_available else "UNAVAILABLE"
            },
            "module_f_loan_document_analyzer": {
                "name": "AI Loan Agreement & KFS Compliance Analyzer",
                "parser": "pypdf 6.20.1",
                "status": "READY" if loan_doc_analyzer.pypdf_available else "UNAVAILABLE"
            }
        }
    }


@app.get("/datasets/status")
def datasets_status():
    manifest_path = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    has_kaggle, kaggle_msg = check_kaggle_credentials()

    return {
        "manifest_version": manifest.get("manifest_version", "3.0.0"),
        "kaggle_integration": {
            "credentials_configured": has_kaggle,
            "status_message": kaggle_msg
        },
        "datasets": manifest.get("datasets", {})
    }


@app.get("/datasets")
def datasets_endpoint():
    manifest_path = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    return {
        "manifest_version": manifest.get("manifest_version", "3.0.0"),
        "total_datasets": len(manifest.get("datasets", {})),
        "datasets": manifest.get("datasets", {})
    }


@app.get("/datasets/{dataset_id}")
def dataset_single_endpoint(dataset_id: str):
    manifest_path = BASE_DIR / "data" / "manifests" / "dataset_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    datasets = manifest.get("datasets", {})
    if dataset_id in datasets:
        return {"key": dataset_id, **datasets[dataset_id]}
    for k, v in datasets.items():
        if v.get("dataset_id") == dataset_id:
            return {"key": k, **v}
    raise HTTPException(status_code=404, detail=f"Dataset '{dataset_id}' not found.")


@app.post("/evaluate")
def evaluate_endpoint(req: EvaluateRequest):
    try:
        result = engine.evaluate(
            app_name=req.app_name,
            package_name=req.package_name,
            developer_name=req.developer_name,
            developer_website=req.developer_website,
            developer_email=req.developer_email,
            privacy_policy=req.privacy_policy,
            claimed_lender=req.claimed_lender,
            declared_permissions=req.declared_permissions,
            permissions_available=req.permissions_available,
            reviews=req.reviews,
            reviews_available=req.reviews_available,
            source_urls=req.source_urls,
            checked_sources=req.checked_sources
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference error: {str(e)}")


@app.post("/evaluate/message")
def evaluate_message_endpoint(req: MessageEvaluateRequest):
    if not sms_classifier:
        raise HTTPException(status_code=503, detail="SMS Threat Classifier not loaded.")
    try:
        res = sms_classifier.classify_message(req.text)
        res["platform"] = req.platform
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Message evaluation error: {str(e)}")


@app.post("/evaluate/caller")
def evaluate_caller_endpoint(req: CallerEvaluateRequest):
    try:
        return caller_engine.evaluate_caller(req.phone_number)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Caller evaluation error: {str(e)}")


@app.post("/evaluate/apk")
def evaluate_apk_endpoint(req: APKInspectRequest):
    try:
        if req.apk_base64:
            apk_bytes = base64.b64decode(req.apk_base64)
            return apk_analyzer.inspect_apk_bytes(apk_bytes, filename=req.filename or "uploaded.apk")
        elif req.declared_permissions:
            return apk_analyzer.evaluate_declared_permissions_only(req.declared_permissions)
        else:
            return {
                "evaluated": False,
                "status": "NOT_EVALUATED",
                "message": "No APK file content or permissions list provided."
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"APK analysis error: {str(e)}")


@app.post("/evaluate/loan-document")
def evaluate_loan_doc_endpoint(req: LoanDocInspectRequest):
    try:
        pdf_bytes = base64.b64decode(req.pdf_base64)
        return loan_doc_analyzer.analyze_document_bytes(pdf_bytes, filename=req.filename or "loan_doc.pdf")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Loan document analysis error: {str(e)}")


def run_cli():
    parser = argparse.ArgumentParser(description="ScamScope Python Inference Engine CLI")
    parser.add_argument("--eval", type=str, help="JSON string payload to evaluate")
    parser.add_argument("--eval-stdin", action="store_true", help="Read JSON payload from standard input")
    parser.add_argument("--eval-file", type=str, help="Path to JSON payload file")
    parser.add_argument("--eval-message", type=str, help="Text message to classify")
    parser.add_argument("--eval-caller", type=str, help="Phone number to check")
    parser.add_argument("--port", type=int, default=5055, help="Port to run FastAPI service on")
    parser.add_argument("--serve", action="store_true", help="Start the uvicorn web server")
    args = parser.parse_args()

    if args.eval_message and sms_classifier:
        res = sms_classifier.classify_message(args.eval_message)
        print(json.dumps(res))
        sys.exit(0)

    if args.eval_caller:
        res = caller_engine.evaluate_caller(args.eval_caller)
        print(json.dumps(res))
        sys.exit(0)

    payload = None
    if args.eval_stdin:
        raw = sys.stdin.read()
        payload = json.loads(raw)
    elif args.eval_file:
        raw = Path(args.eval_file).read_text(encoding="utf-8")
        payload = json.loads(raw)
    elif args.eval:
        payload = json.loads(args.eval)

    if payload:
        try:
            action = payload.get("action", "evaluate_app")
            if action == "datasets_status":
                print(json.dumps(datasets_status()))
                sys.exit(0)
            elif action == "models_status":
                print(json.dumps(models_status()))
                sys.exit(0)
            elif action == "message" or "message_text" in payload:
                text = payload.get("message_text") or payload.get("text", "")
                res = sms_classifier.classify_message(text) if sms_classifier else {"error": "Classifier not loaded"}
                print(json.dumps(res))
                sys.exit(0)
            elif action == "caller" or "phone_number" in payload:
                phone = payload.get("phone_number") or payload.get("phone", "")
                res = caller_engine.evaluate_caller(phone)
                print(json.dumps(res))
                sys.exit(0)
            elif action == "apk" or "apk_base64" in payload:
                apk_b64 = payload.get("apk_base64")
                if apk_b64:
                    raw_b = base64.b64decode(apk_b64)
                    res = apk_analyzer.inspect_apk_bytes(raw_b, filename=payload.get("filename", "uploaded.apk"))
                else:
                    perms = payload.get("declared_permissions") or payload.get("declaredPermissions") or []
                    res = apk_analyzer.evaluate_declared_permissions_only(perms)
                print(json.dumps(res))
                sys.exit(0)
            elif action == "loan_document" or "pdf_base64" in payload:
                pdf_b64 = payload.get("pdf_base64")
                raw_b = base64.b64decode(pdf_b64)
                res = loan_doc_analyzer.analyze_document_bytes(raw_b, filename=payload.get("filename", "agreement.pdf"))
                print(json.dumps(res))
                sys.exit(0)
            else:
                # Default app evaluation
                result = engine.evaluate(
                    app_name=payload.get("app_name") or payload.get("appName", "Unknown App"),
                    package_name=payload.get("package_name") or payload.get("packageName"),
                    developer_name=payload.get("developer_name") or payload.get("developer"),
                    developer_website=payload.get("developer_website") or payload.get("developerWebsite"),
                    developer_email=payload.get("developer_email") or payload.get("developerEmail"),
                    privacy_policy=payload.get("privacy_policy") or payload.get("privacyPolicy"),
                    claimed_lender=payload.get("claimed_lender") or payload.get("claimedLender"),
                    declared_permissions=payload.get("declared_permissions") if "declared_permissions" in payload else payload.get("declaredPermissions"),
                    permissions_available=payload.get("permissions_available") if "permissions_available" in payload else payload.get("permissionsAvailable"),
                    reviews=payload.get("reviews"),
                    reviews_available=payload.get("reviews_available") if "reviews_available" in payload else payload.get("reviewsAvailable"),
                    source_urls=payload.get("source_urls") or payload.get("sourceUrls") or [],
                    checked_sources=payload.get("checked_sources") or payload.get("checkedSources") or []
                )
                print(json.dumps(result))
                sys.exit(0)
        except Exception as err:
            sys.stderr.write(f"CLI Evaluation Failed: {err}\n")
            sys.exit(1)

    if args.serve or len(sys.argv) == 1:
        import uvicorn
        print(f"Starting ScamScope ML Inference Service on port {args.port}...")
        uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="info")


if __name__ == "__main__":
    run_cli()

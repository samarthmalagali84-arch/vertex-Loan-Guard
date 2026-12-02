"""
ScamScope — Unified Risk Assessment Engine
Combines Model A (Android Security), Model B (Review Intelligence),
and Module C (Authoritative Lender Verification) via transparent evidence-based rules.
"""

import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Any, List

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from training.train_model_a import AndroidSecurityPredictor
from training.train_model_b import ReviewIntelligenceAnalyzer
from verification.lender_verifier import LenderVerifier
from engine.killerloanapps_loader import KillerLoanAppsEvidenceLoader


class ScamScopeRiskEngine:
    def __init__(self):
        self.security_predictor = AndroidSecurityPredictor()
        self.review_analyzer = ReviewIntelligenceAnalyzer()
        self.lender_verifier = LenderVerifier()
        self.storefront_loader = KillerLoanAppsEvidenceLoader()

    def evaluate(
        self,
        app_name: str,
        package_name: str = None,
        developer_name: str = None,
        developer_website: str = None,
        developer_email: str = None,
        privacy_policy: str = None,
        claimed_lender: str = None,
        declared_permissions: List[str] = None,
        permissions_available: bool = None,
        reviews: List[Dict[str, Any]] = None,
        reviews_available: bool = None,
        source_urls: List[str] = None,
        checked_sources: List[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Executes unified evaluation combining:
        1. Module C: Regulatory & Lender Identity
        2. Model A: Android Permissions & Security
        3. Model B: Review Intelligence & Fraud Complaints
        """
        timestamp = datetime.now(timezone.utc).isoformat()

        # 1. Execute Module C: Authoritative Regulatory Verification
        reg_result = self.lender_verifier.verify_application(
            app_name=app_name,
            package_name=package_name,
            developer_name=developer_name,
            developer_website=developer_website,
            developer_email=developer_email,
            privacy_policy=privacy_policy,
            claimed_lender=claimed_lender
        )

        # 2. Execute Model A: Android Security Classification
        if permissions_available is None:
            permissions_available = (declared_permissions is not None)
        sec_result = self.security_predictor.predict(
            declared_permissions=declared_permissions,
            permissions_available=permissions_available
        )

        # 3. Execute Model B: Review Intelligence NLP Analysis
        if reviews_available is None:
            reviews_available = (reviews is not None and len(reviews) > 0)
        reviews_list = reviews if (reviews and isinstance(reviews, list)) else []
        review_result = self.review_analyzer.analyze_batch(reviews_list)
        review_result["evaluated"] = bool(reviews_available and len(reviews_list) > 0)
        review_result["status"] = "EVALUATED" if review_result["evaluated"] else "NO_REVIEWS_AVAILABLE"

        # ====================================================
        # TRANSPARENT EVIDENCE-BASED RISK AGGREGATION RULES
        # ====================================================
        evidence_risk_indicators = []
        positive_trust_indicators = []
        missing_information = []
        rule_triggers = []

        # Collect evidence from all modules
        evidence_risk_indicators.extend(reg_result.get("risk_indicators", []))
        positive_trust_indicators.extend(reg_result.get("trust_factors", []))
        if reg_result.get("missing_disclosures"):
            missing_information.extend(reg_result.get("missing_disclosures"))

        # Technical security indicators
        if sec_result.get("evaluated") and sec_result["risk_level"] == "HIGH_TECHNICAL_RISK":
            evidence_risk_indicators.append(
                f"Technical Security: Declares aggressive or predatory permissions ({', '.join(sec_result['top_risk_drivers'][:3])})."
            )
        elif sec_result.get("evaluated") and sec_result["risk_level"] == "LOWER_TECHNICAL_RISK" and sec_result.get("declared_permissions_count", 0) > 0:
            positive_trust_indicators.append(
                "Technical Security: Declared permissions profile aligns with standard baseline without aggressive spyware features."
            )
        elif not sec_result.get("evaluated") or sec_result.get("risk_level") == "NOT_EVALUATED":
            missing_information.append("APK permissions list was not available for technical security analysis. (No APK or permissions data provided).")

        # Review complaint indicators
        for f_sig in review_result.get("fraud_indicators_detected", []):
            evidence_risk_indicators.append(
                f"User Complaint Signal: {f_sig['signal']} ({f_sig['count']} occurrences in analyzed reviews)."
            )

        if review_result.get("positive_experience_count", 0) >= 3 and len(review_result.get("fraud_indicators_detected", [])) == 0:
            positive_trust_indicators.append(
                f"Customer Feedback: {review_result['positive_experience_count']} reviews reported transparent repayment terms."
            )

        if not review_result.get("evaluated") or review_result.get("reviews_analyzed", 0) == 0:
            missing_information.append("User reviews were not available for complaint analysis. (No store reviews retrieved).")

        if review_result.get("astroturfing_pattern_detected", False):
            evidence_risk_indicators.append(
                "Review Anomaly: High proportion of duplicate or repetitive review text detected (possible coordinated ratings manipulation)."
            )

        # Storefront risk signals lookup (KillerLoanApps safe loader - risk signals only, never a fraud verdict)
        storefront_signals = self.storefront_loader.lookup_signals(
            package_name=package_name,
            app_name=app_name
        )
        if storefront_signals.get("matched"):
            score_val = storefront_signals.get("storefront_risk_score")
            score_txt = f" (Risk score: {score_val})" if score_val is not None else ""
            evidence_risk_indicators.append(
                f"Storefront Metadata Signal (KillerLoanApps): Listing recorded in storefront risk signal tracker (Jurisdiction: {storefront_signals.get('jurisdiction')}){score_txt}. Note: Risk signals are exposure evidence requiring corroboration, not a fraud verdict."
            )

        # Determine Overall Risk Category & Calculate Genuine Evidence-Based Score
        reg_status = reg_result.get("regulatory_status")
        fraud_signals_count = len(review_result.get("fraud_indicators_detected", []))
        has_severe_reviews = any(
            f["severity"] == "CRITICAL" for f in review_result.get("fraud_indicators_detected", [])
        )
        has_permission_evidence = bool(sec_result.get("evaluated") and sec_result.get("declared_permissions_count", 0) > 0)
        has_review_evidence = bool(review_result.get("evaluated") and review_result.get("reviews_analyzed", 0) > 0)
        has_store_data = bool(package_name and package_name != "Not available" and not package_name.startswith("com.fake") and not package_name.startswith("com.unknown"))

        # Compute dynamic evidence-based score & confidence
        scoring_res = self.compute_evidence_risk_score(
            reg_result=reg_result,
            sec_result=sec_result,
            review_result=review_result,
            has_store_metadata=has_store_data
        )

        overall_score = scoring_res["overall_risk_score"]
        risk_band = scoring_res["risk_band"]
        confidence_val = scoring_res["confidence_score"]
        confidence_level = scoring_res["confidence_level"]
        score_breakdown = scoring_res["score_breakdown"]

        # RULE 1: Regulatory Alert or Impersonation -> Absolute HIGH RISK
        if reg_status in ["CONFIRMED_UNAUTHORIZED_ALERT", "SUSPECTED_IMPERSONATION_CLONE"]:
            overall_category = "HIGH RISK"
            explanation = (
                f"CRITICAL REGULATORY ALERT: {reg_result['status_label']}. "
                "Financial authorities have flagged this entity or package for illegal/predatory practices."
            )
            rule_triggers.append("RULE_1_REGULATORY_ALERT_OR_CLONE")
            recommended_steps = [
                "DO NOT install this application or submit identity documents (PAN / Aadhaar).",
                "Do NOT pay any advance fees, processing deposits, or verification charges.",
                "If harassment calls have started, immediately revoke all app permissions in Android Settings.",
                "Report unauthorized lending or extortion to the National Cyber Crime Helpline (1930) or https://cybercrime.gov.in and RBI Sachet (https://sachet.rbi.org.in)."
            ]

        # RULE 2: Confirmed Regulated DLA
        elif reg_status == "CONFIRMED_REGULATED_DLA":
            # Priority 1.6: Preserve HIGH RISK when credible negative evidence exists, even for confirmed DLA
            if has_severe_reviews or (sec_result.get("evaluated") and sec_result["risk_level"] == "HIGH_TECHNICAL_RISK"):
                overall_category = "HIGH RISK"
                explanation = (
                    f"HIGH RISK: Although this application is documented under an RBI-regulated lending entity ({reg_result.get('primary_lender', 'a regulated entity')}), "
                    "credible critical negative evidence was detected (severe recovery harassment or critical malicious permissions). "
                    "Regulatory documentation does not shield an application from scrutiny when severe abusive practices are documented."
                )
                rule_triggers.append("RULE_2A_VERIFIED_DLA_WITH_CRITICAL_FLAGS")
                recommended_steps = [
                    "Exercise extreme caution. Do not borrow if abusive collection calls or invasive permissions are active.",
                    "File an immediate grievance directly with the lender's designated Grievance Redressal Officer.",
                    "Escalate to the RBI Integrated Ombudsman (https://cms.rbi.org.in) and Cyber Helpline (1930) if harassment occurs."
                ]
            elif fraud_signals_count >= 1:
                overall_category = "ELEVATED RISK"
                explanation = (
                    f"ELEVATED RISK: While this application is confirmed as an official DLA of {reg_result.get('primary_lender', 'a regulated entity')}, "
                    "analyzed customer reviews indicate recurring disputes or elevated consumer friction."
                )
                rule_triggers.append("RULE_2B_VERIFIED_DLA_WITH_COMPLAINTS")
                recommended_steps = [
                    "Carefully inspect the Key Fact Statement (KFS) for APR, penalty interest, and fee disclosures before borrowing.",
                    "If you experience recovery harassment or billing disputes, file a complaint directly with the lender's Grievance Redressal Officer.",
                    "If unresolved within 30 days, escalate to the RBI Integrated Ombudsman (https://cms.rbi.org.in)."
                ]
            elif not has_permission_evidence and not has_review_evidence:
                # Priority 1.5: Inadequate operational evidence -> CAUTION, not green
                overall_category = "CAUTION"
                explanation = (
                    f"CAUTION: Application package matches an official RBI-registered DLA record ({reg_result.get('primary_lender', 'a regulated entity')}), "
                    "but neither APK permissions nor customer reviews were available for technical security or operational conduct analysis. "
                    "Independent verification of loan terms and Key Fact Statement is advised."
                )
                rule_triggers.append("RULE_2C_VERIFIED_DLA_INADEQUATE_EVIDENCE")
                recommended_steps = [
                    "Verify the lender's physical loan agreement and formal Key Fact Statement (KFS).",
                    "Do not share unnecessary permissions (Contacts, Gallery) unless strictly required.",
                    "Ensure the loan sanction letter is issued directly by the registered NBFC or Bank."
                ]
            else:
                overall_category = "LOWER OBSERVED RISK"
                perm_note = " Technical permissions were not evaluated (no APK provided); this does not constitute a technical safety warranty." if not has_permission_evidence else ""
                explanation = (
                    f"LOWER OBSERVED RISK: Application package matches an authoritative RBI-regulated lending entity ({reg_result.get('primary_lender', 'a regulated entity')}). "
                    f"Analyzed customer reviews show no extortion patterns.{perm_note}"
                )
                rule_triggers.append("RULE_2B_VERIFIED_REGULATED_DLA_CLEAN")
                recommended_steps = [
                    "Always review the Key Fact Statement (KFS) for APR, processing fees, and repayment schedule.",
                    "Ensure you understand the EMI terms and late repayment consequences before signing.",
                    "Keep copies of the sanction letter and loan agreement for your records."
                ]

        # RULE 3: Critical Extortion / Advance Fee Fraud Signals in Unverified Reviews -> HIGH RISK
        elif has_severe_reviews or (fraud_signals_count >= 2 and sec_result.get("risk_level") != "LOWER_TECHNICAL_RISK"):
            overall_category = "HIGH RISK"
            explanation = (
                "CRITICAL CONSUMER RISK: Multiple independent user reports document abusive recovery practices, "
                "contact list harassment, or advance fee demands without verified regulatory authorization."
            )
            rule_triggers.append("RULE_3_EXTORTION_OR_ADVANCE_FEE_SIGNALS")
            recommended_steps = [
                "Avoid borrowing from this application.",
                "Legitimate RBI-registered lenders are strictly prohibited from harassing phone contacts or demanding advance deposits.",
                "Revoke Contact, Storage, and SMS permissions immediately in Android Settings."
            ]

        # RULE 4: Unverified / Unknown Entity without regulatory backing
        elif reg_status == "UNVERIFIED_UNKNOWN_ENTITY":
            if (sec_result.get("evaluated") and sec_result["risk_level"] == "HIGH_TECHNICAL_RISK") or fraud_signals_count >= 1:
                overall_category = "HIGH RISK"
                explanation = (
                    "HIGH RISK: The lending entity is unverified in RBI registries AND exhibits suspicious technical "
                    "permissions or recurring user complaints."
                )
                rule_triggers.append("RULE_4A_UNVERIFIED_LENDER_WITH_TECHNICAL_OR_REVIEW_FLAGS")
                recommended_steps = [
                    "Avoid borrowing from this application.",
                    "The entity is not documented in RBI registries and presents high technical or complaint risk.",
                    "Report suspicious lending to RBI Sachet (https://sachet.rbi.org.in)."
                ]
            elif not has_permission_evidence and not has_review_evidence:
                overall_category = "INSUFFICIENT EVIDENCE"
                explanation = (
                    "INSUFFICIENT EVIDENCE / UNVERIFIED: No documented RBI registration found in local registries, "
                    "and neither technical permissions nor customer reviews could be retrieved for empirical analysis. "
                    "Cannot establish safety or risk level without verifiable evidence."
                )
                rule_triggers.append("RULE_4C_UNVERIFIED_INSUFFICIENT_EVIDENCE")
                recommended_steps = [
                    "Provide the complete Google Play Store URL or upload APK manifest for detailed technical analysis.",
                    "Verify if the lender provides a formal Key Fact Statement (KFS) naming an RBI-registered NBFC or Bank before proceeding.",
                    "Do not share confidential financial information or advance fees."
                ]
            else:
                overall_category = "ELEVATED RISK"
                explanation = (
                    "ELEVATED RISK: No documented RBI banking or NBFC registration found for this entity. "
                    "In India, digital lenders must be or partner with an RBI-regulated bank or NBFC."
                )
                rule_triggers.append("RULE_4B_UNVERIFIED_LENDER_ENTITY")
                recommended_steps = [
                    "Request the formal Key Fact Statement (KFS) and Sanction Letter naming the underlying RBI-registered NBFC or Bank.",
                    "Independently verify whether the named lender exists on the RBI website (https://www.rbi.org.in).",
                    "Do not share confidential bank credentials, OTPs, or UPI PINs."
                ]

        # RULE 5: Claimed Lender Registered, but App Partnership Unverified
        elif reg_status == "CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED":
            overall_category = "ELEVATED RISK"
            explanation = (
                f"ELEVATED RISK: While the claimed lender ({reg_result.get('matched_lender_entity')}) is an RBI-regulated entity, "
                "the application's specific partnership as an authorized Loan Service Provider (LSP) could not be independently verified."
            )
            rule_triggers.append("RULE_5_CLAIMED_LENDER_APP_PARTNERSHIP_UNVERIFIED")
            recommended_steps = [
                f"Visit the official website of {reg_result.get('matched_lender_entity')} and verify their published list of authorized Digital Lending Apps (DLAs) and LSPs.",
                "Ensure loan agreement explicitly names the registered NBFC before accepting any disbursement."
            ]

        # RULE 6: Fallback for Insufficient Evidence
        else:
            overall_category = "INSUFFICIENT EVIDENCE"
            explanation = "Insufficient verifiable evidence was retrieved to determine safety or risk level."
            rule_triggers.append("RULE_6_INSUFFICIENT_EVIDENCE")
            recommended_steps = [
                "Provide the complete Google Play Store URL or exact APK package name for detailed analysis."
            ]

        # Harmonize category with scoring if sufficient evidence is available (no hard clamping)
        if overall_category == "INSUFFICIENT EVIDENCE":
            overall_score = None
            risk_band = "GREY"
        elif overall_category == "LOWER OBSERVED RISK":
            risk_band = "GREEN"
        elif overall_category in ["ELEVATED RISK", "CAUTION"]:
            risk_band = "YELLOW"
        elif overall_category == "HIGH RISK":
            risk_band = "RED"

        # Compile sources
        all_sources = []
        for s in reg_result.get("evidence_provenance", []):
            all_sources.append(s.get("source_url") or "Official Regulatory Data")
        if source_urls:
            all_sources.extend(source_urls)
        all_sources = list(dict.fromkeys(all_sources))  # deduplicate

        # Compile checked sources list
        compiled_checked_sources = checked_sources or [
            {"source": "RBI Regulated Entities Directory", "status": "CHECKED_NO_MATCH" if reg_status == "UNVERIFIED_UNKNOWN_ENTITY" else "MATCH_FOUND"},
            {"source": "RBI Known DLAs Registry", "status": "CONFIRMED" if reg_status == "CONFIRMED_REGULATED_DLA" else "NOT_LISTED"},
            {"source": "RBI Sachet Warnings", "status": "FLAGGED" if reg_status == "CONFIRMED_UNAUTHORIZED_ALERT" else "NO_ALERTS"},
            {"source": "Android Security (Model A)", "status": "EVALUATED" if sec_result.get("evaluated") else "NOT_EVALUATED_NO_PERMISSIONS"},
            {"source": "Review Intelligence (Model B)", "status": f"ANALYZED_{review_result.get('reviews_analyzed', 0)}_REVIEWS" if review_result.get("evaluated") else "NO_REVIEWS_AVAILABLE"}
        ]

        # Map to the 4 explicit assessment states:
        # 1. HIGH RISK: Multiple material risk indicators supported by evidence.
        # 2. CAUTION: Some meaningful concerns or unresolved inconsistencies.
        # 3. NO MAJOR ISSUES DETECTED: Checks completed without material warning signals; this is not a guarantee of safety.
        # 4. INSUFFICIENT EVIDENCE: Not enough reliable information for a defensible conclusion.
        if overall_category == "HIGH RISK":
            assessment_state = "HIGH RISK"
        elif overall_category in ["ELEVATED RISK", "CAUTION"]:
            assessment_state = "CAUTION"
        elif overall_category in ["LOWER OBSERVED RISK", "NO MAJOR ISSUES DETECTED"]:
            assessment_state = "NO MAJOR ISSUES DETECTED"
        else:
            assessment_state = "INSUFFICIENT EVIDENCE"

        return {
            "app_name": app_name,
            "package_name": package_name or "Not available",
            "developer": developer_name or "Not available",
            "identified_lender": reg_result.get("primary_lender") or reg_result.get("matched_lender_entity") or "Unverified / Not Identified",
            "primary_lender": reg_result.get("primary_lender"),
            "co_lenders": reg_result.get("co_lenders", []),
            "documented_lending_partners": reg_result.get("documented_lending_partners", []),
            "total_registry_records": reg_result.get("total_registry_records", len(reg_result.get("documented_lending_partners", []))),
            "distinct_entities_count": reg_result.get("distinct_entities_count", len(reg_result.get("documented_lending_partners", []))),
            "regulatory_verification_status": reg_status,
            "regulatory_status_label": reg_result.get("status_label"),
            "technical_security_assessment": sec_result,
            "review_complaint_summary": {
                "reviews_analyzed": review_result.get("reviews_analyzed", 0),
                "unique_reviews": review_result.get("unique_reviews_count", 0),
                "fraud_indicators_detected": review_result.get("fraud_indicators_detected", []),
                "category_distribution": review_result.get("category_distribution", {}),
                "complaint_severity_index": review_result.get("complaint_severity_index", 0.0)
            },
            "evidence_backed_risk_indicators": evidence_risk_indicators,
            "positive_trust_indicators": positive_trust_indicators,
            "missing_information": missing_information,
            "source_urls": all_sources,
            "checked_sources": compiled_checked_sources,
            "last_verification_timestamp": timestamp,
            "model_versions": {
                "model_a_android_security": sec_result.get("model_version"),
                "model_b_review_intelligence": self.review_analyzer.metadata.get("version"),
                "module_c_regulatory": "rbi_lenders_registry_v1",
                "risk_engine": "scamscope_engine_v2.0"
            },
            "overall_risk_score": overall_score,
            "observed_risk_score": overall_score,
            "overall_risk_category": overall_category,
            "assessment_state": assessment_state,
            "risk_band": risk_band,
            "confidence_score": confidence_val,
            "confidence_level": confidence_level,
            "evidence_coverage": scoring_res.get("evidence_coverage"),
            "assessment_confidence": scoring_res.get("assessment_confidence"),
            "technical_security_status": sec_result.get("status"),
            "score_breakdown": score_breakdown,
            "explanation": explanation,
            "applied_decision_rules": rule_triggers,
            "recommended_next_steps": recommended_steps,
            "provenance_evidence": reg_result.get("evidence_provenance", []),
            "storefront_risk_signals": storefront_signals,
            "disclaimer": (
                "NOTICE: ScamScope provides risk assessments based on technical permissions analysis, "
                "NLP review intelligence, and authoritative RBI regulatory cross-referencing. "
                "'No Major Issues Detected' does NOT constitute a financial guarantee, endorsement, or safety warranty. "
                "Always inspect the lender's Key Fact Statement (KFS) before entering into any credit agreement."
            )
        }

    def compute_evidence_risk_score(
        self,
        reg_result: Dict[str, Any],
        sec_result: Dict[str, Any],
        review_result: Dict[str, Any],
        has_store_metadata: bool = True
    ) -> Dict[str, Any]:
        """
        Computes dynamic, evidence-backed 0-100 risk score and confidence.
        Categories:
        - GREEN: LOWER OBSERVED RISK (0–29)
        - YELLOW: CAUTION / ELEVATED RISK (30–69)
        - RED: HIGH RISK (70–100)
        - GREY: INSUFFICIENT EVIDENCE / UNVERIFIED (score is None)
        """
        reg_status = reg_result.get("regulatory_status")

        # 1. Regulatory Risk Component (R_reg: 0 - 100)
        reg_score = None
        if reg_status == "CONFIRMED_UNAUTHORIZED_ALERT":
            reg_score = 100.0
        elif reg_status == "SUSPECTED_IMPERSONATION_CLONE":
            reg_score = 95.0
        elif reg_status == "CONFIRMED_REGULATED_DLA":
            has_cor = bool(reg_result.get("license_number"))
            reg_score = 8.0 if has_cor else 12.0
        elif reg_status == "CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED":
            reg_score = 52.0
        elif reg_status == "UNVERIFIED_UNKNOWN_ENTITY":
            missing_disclosures = reg_result.get("missing_disclosures", [])
            reg_score = 65.0 if missing_disclosures else 50.0

        # 2. Review Intelligence Component (R_rev: 0 - 100)
        rev_score = None
        reviews_analyzed = review_result.get("reviews_analyzed", 0)
        reviews_evaluated = review_result.get("evaluated", False) and reviews_analyzed > 0

        if reviews_evaluated:
            csi = float(review_result.get("complaint_severity_index", 0.0))
            base_rev = min(100.0, csi * 75.0)

            fraud_indicators = review_result.get("fraud_indicators_detected", [])
            critical_signals = [f for f in fraud_indicators if f.get("severity") == "CRITICAL"]
            high_signals = [f for f in fraud_indicators if f.get("severity") == "HIGH"]
            med_signals = [f for f in fraud_indicators if f.get("severity") == "MEDIUM"]

            penalties = (len(critical_signals) * 25.0) + (len(high_signals) * 12.0) + (len(med_signals) * 6.0)
            if review_result.get("astroturfing_pattern_detected", False):
                penalties += 10.0

            pos_count = review_result.get("positive_experience_count", 0)
            if pos_count >= 5 and len(critical_signals) == 0:
                pos_ratio = pos_count / max(reviews_analyzed, 1)
                if pos_ratio >= 0.70:
                    base_rev = max(4.0, base_rev * 0.4)

            rev_score = min(100.0, max(5.0, round(base_rev + penalties, 1)))

        # 3. Technical Security Component (R_sec: 0 - 100)
        sec_score = None
        sec_evaluated = sec_result.get("evaluated", False) and (sec_result.get("declared_permissions_count", 0) > 0 or sec_result.get("status") == "EVALUATED")

        if sec_evaluated:
            prob_malicious = float(sec_result.get("malicious_probability", 0.0))
            raw_sec = prob_malicious * 100.0
            flagged = sec_result.get("flagged_dangerous_permissions", [])
            raw_sec += len(flagged) * 5.0
            sec_score = min(100.0, max(0.0, round(raw_sec, 1)))

        # 4. Data Reliability & Confidence Score (C: 0.0 - 1.0)
        confidence_pillars = {
            "regulatory_registry_verified": 0.35,
            "play_store_metadata_verified": 0.20 if has_store_metadata else 0.0,
            "review_samples_analyzed": 0.25 if reviews_analyzed >= 20 else (0.15 if reviews_analyzed >= 5 else (0.08 if reviews_analyzed >= 1 else 0.0)),
            "apk_permissions_analyzed": 0.20 if sec_evaluated else 0.0
        }
        confidence_val = min(1.0, max(0.10, round(sum(confidence_pillars.values()), 2)))
        confidence_level = "HIGH" if confidence_val >= 0.75 else ("MEDIUM" if confidence_val >= 0.45 else "LOW")

        # 5. Check if Evidence is Sufficient to compute a numeric score
        evidence_coverage = {
            "regulatory_verified": bool(reg_status in ["CONFIRMED_REGULATED_DLA", "CONFIRMED_UNAUTHORIZED_ALERT", "CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED"]),
            "play_store_metadata_verified": has_store_metadata,
            "reviews_analyzed": reviews_evaluated,
            "reviews_count": reviews_analyzed,
            "apk_permissions_analyzed": sec_evaluated,
            "permissions_count": sec_result.get("declared_permissions_count", 0),
            "coverage_score": confidence_val,
            "is_adequate": bool((sec_evaluated or reviews_evaluated) and has_store_metadata)
        }

        assessment_confidence = {
            "score": confidence_val,
            "level": confidence_level,
            "pillars": confidence_pillars
        }

        if reg_status == "UNVERIFIED_UNKNOWN_ENTITY" and not reviews_evaluated and not sec_evaluated:
            return {
                "is_sufficient": False,
                "overall_risk_score": None,
                "risk_band": "GREY",
                "overall_risk_category": "INSUFFICIENT EVIDENCE",
                "confidence_score": min(0.35, confidence_val),
                "confidence_level": "LOW",
                "evidence_coverage": evidence_coverage,
                "assessment_confidence": assessment_confidence,
                "score_breakdown": {
                    "regulatory_score": reg_score,
                    "review_score": None,
                    "security_score": None,
                    "confidence_pillars": confidence_pillars,
                    "status_note": "No empirical reviews or APK permissions data available to compute a validated score."
                }
            }

        # Dynamic weighting based on active components
        active_components = []
        if reg_score is not None:
            active_components.append(("reg", reg_score, 0.45 if (reviews_evaluated and sec_evaluated) else (0.50 if (reviews_evaluated or sec_evaluated) else 1.0)))
        if rev_score is not None:
            active_components.append(("rev", rev_score, 0.35 if sec_evaluated else 0.50))
        if sec_score is not None:
            active_components.append(("sec", sec_score, 0.20 if reviews_evaluated else 0.50))

        total_weight = sum(w for _, _, w in active_components)
        if total_weight > 0:
            weighted_raw = sum(score * (w / total_weight) for _, score, w in active_components)
        else:
            weighted_raw = reg_score or 50.0

        computed_score = round(weighted_raw)

        # 6. Apply Deterministic Overrides based on empirical severity
        has_critical_harassment = bool(reviews_evaluated and any(f.get("severity") == "CRITICAL" for f in review_result.get("fraud_indicators_detected", [])))
        has_critical_security = bool(sec_evaluated and sec_result.get("risk_level") == "HIGH_TECHNICAL_RISK")

        if reg_status == "CONFIRMED_UNAUTHORIZED_ALERT":
            computed_score = max(95, computed_score)
        elif reg_status == "SUSPECTED_IMPERSONATION_CLONE":
            computed_score = max(90, computed_score)
        elif has_critical_harassment or has_critical_security:
            # Priority 1.6: Credible critical negative evidence forces high risk regardless of regulatory match
            computed_score = max(75, computed_score)
        elif reg_status == "CONFIRMED_REGULATED_DLA":
            if review_result.get("fraud_indicators_detected"):
                computed_score = max(35, computed_score)
            else:
                # Natural computed score from weighted active components without artificial clamping
                computed_score = computed_score
        elif reg_status == "UNVERIFIED_UNKNOWN_ENTITY":
            computed_score = max(35, min(95, computed_score))

        computed_score = max(0, min(100, int(computed_score)))

        # 7. Map to Bands
        if computed_score <= 29:
            risk_band = "GREEN"
            category = "LOWER OBSERVED RISK"
        elif computed_score <= 69:
            risk_band = "YELLOW"
            category = "ELEVATED RISK"
        else:
            risk_band = "RED"
            category = "HIGH RISK"

        return {
            "is_sufficient": True,
            "overall_risk_score": computed_score,
            "risk_band": risk_band,
            "overall_risk_category": category,
            "confidence_score": confidence_val,
            "confidence_level": confidence_level,
            "evidence_coverage": evidence_coverage,
            "assessment_confidence": assessment_confidence,
            "score_breakdown": {
                "regulatory_score": reg_score,
                "review_score": rev_score,
                "security_score": sec_score,
                "active_weights": {k: round(w / total_weight, 2) for k, _, w in active_components} if total_weight > 0 else {},
                "confidence_pillars": confidence_pillars
            }
        }


if __name__ == "__main__":
    engine = ScamScopeRiskEngine()
    test_eval = engine.evaluate(
        app_name="KreditBee",
        package_name="com.kreditbee.android",
        developer_name="Finnovation Tech Solutions Pvt Ltd",
        declared_permissions=["android.permission.INTERNET", "android.permission.CAMERA"],
        reviews=[{"text": "Smooth disbursal, transparent EMI and reasonable interest rate.", "score": 5}]
    )
    print("\n--- Unified Evaluation Test (Official KreditBee) ---")
    print(f"Overall Risk Category: {test_eval['overall_risk_category']}")
    print(f"Explanation: {test_eval['explanation']}")
    print(f"Identified Lender: {test_eval['identified_lender']}")

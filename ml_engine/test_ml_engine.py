"""
ScamScope — Machine Learning & Detection Engine Automated Test Suite
Validates Model A, Model B, Module C, edge cases, contradictory evidence, and risk rules.
"""

import unittest
import sys
import os
import json
from pathlib import Path

# Add ml_engine to path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from training.train_model_a import AndroidSecurityPredictor
from training.train_model_b import ReviewIntelligenceAnalyzer
from verification.lender_verifier import LenderVerifier
from engine.risk_engine import ScamScopeRiskEngine


class TestScamScopeDetectionEngine(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sec_predictor = AndroidSecurityPredictor()
        cls.rev_analyzer = ReviewIntelligenceAnalyzer()
        cls.verifier = LenderVerifier()
        cls.risk_engine = ScamScopeRiskEngine()

    # ---------------------------------------------------------------
    # Model A: Android Security Classifier Tests
    # ---------------------------------------------------------------
    def test_model_a_benign_permissions_profile(self):
        """Standard utilities/banking permissions should result in LOWER_TECHNICAL_RISK."""
        perms = [
            "android.permission.INTERNET",
            "android.permission.ACCESS_NETWORK_STATE",
            "android.permission.ACCESS_WIFI_STATE",
            "android.permission.CAMERA"
        ]
        res = self.sec_predictor.predict(perms)
        self.assertEqual(res["prediction"], "BENIGN_PROFILE")
        self.assertEqual(res["risk_level"], "LOWER_TECHNICAL_RISK")
        self.assertLess(res["malicious_probability"], 0.40)

    def test_model_a_invasive_spyware_permissions_profile(self):
        """Harassment permissions (Contacts + Call Log + SMS + Background Overlay) must trigger HIGH_TECHNICAL_RISK."""
        perms = [
            "android.permission.INTERNET",
            "android.permission.READ_PHONE_STATE",
            "android.permission.READ_CONTACTS",
            "android.permission.READ_SMS",
            "android.permission.SEND_SMS",
            "android.permission.READ_CALL_LOG",
            "android.permission.SYSTEM_ALERT_WINDOW",
            "android.permission.RECEIVE_BOOT_COMPLETED"
        ]
        res = self.sec_predictor.predict(perms)
        self.assertEqual(res["prediction"], "SUSPICIOUS_MALICIOUS")
        self.assertEqual(res["risk_level"], "HIGH_TECHNICAL_RISK")
        self.assertGreater(res["malicious_probability"], 0.70)
        self.assertTrue(any(d["permission"] == "android.permission.READ_CONTACTS" for d in res["flagged_dangerous_permissions"]))

    def test_model_a_empty_permissions_handling(self):
        """Empty permissions list should be gracefully handled without errors."""
        res = self.sec_predictor.predict([])
        self.assertIn("prediction", res)
        self.assertEqual(res["declared_permissions_count"], 0)

    # ---------------------------------------------------------------
    # Model B: Review Intelligence NLP Tests
    # ---------------------------------------------------------------
    def test_model_b_threats_and_harassment_detection(self):
        """Abusive recovery and contact harassment must be classified correctly as critical fraud signal."""
        text = "Recovery agents calling my contacts and sending threatening messages on WhatsApp to defame me."
        res = self.rev_analyzer.analyze_single_review(text)
        self.assertEqual(res["category"], "threats_harassment")
        self.assertTrue(res["is_fraud_signal"])
        self.assertEqual(res["severity"], "CRITICAL")

    def test_model_b_advance_fee_scam_detection(self):
        """Demands for upfront fee / security deposit before disbursal must be flagged."""
        text = "Asking to pay 2500 rupees advance processing fee via UPI to release my loan. Total fraud!"
        res = self.rev_analyzer.analyze_single_review(text)
        self.assertEqual(res["category"], "advance_fee_scam")
        self.assertTrue(res["is_fraud_signal"])
        self.assertEqual(res["severity"], "CRITICAL")

    def test_model_b_repayment_dispute_vs_harassment_distinction(self):
        """Repayment disputes should be classified as repayment_dispute rather than harassment."""
        text = "Paid full EMI through Netbanking with bank UTR number, but app dashboard still showing overdue."
        res = self.rev_analyzer.analyze_single_review(text)
        self.assertEqual(res["category"], "repayment_dispute")
        self.assertFalse(res["is_fraud_signal"])

    def test_model_b_duplicate_review_astroturfing_detection(self):
        """Near-duplicate/identical reviews must be detected and reported as potential astroturfing."""
        repeated_reviews = [
            {"text": "Good app instant loan very fast service."} for _ in range(15)
        ]
        batch_res = self.rev_analyzer.analyze_batch(repeated_reviews)
        self.assertEqual(batch_res["reviews_analyzed"], 15)
        self.assertEqual(batch_res["unique_reviews_count"], 1)
        self.assertEqual(batch_res["duplicate_reviews_count"], 14)
        self.assertTrue(batch_res["astroturfing_pattern_detected"])

    # ---------------------------------------------------------------
    # Module C: Authoritative Lender & Regulatory Verification Tests
    # ---------------------------------------------------------------
    def test_module_c_confirmed_regulated_dla(self):
        """Official KreditBee package must match confirmed DLA registry and identify Krazybee Services."""
        res = self.verifier.verify_application(
            app_name="KreditBee",
            package_name="com.kreditbee.android",
            developer_name="Finnovation Tech Solutions Pvt Ltd"
        )
        self.assertEqual(res["regulatory_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(res["primary_lender"], "Krazybee Services Private Limited")
        self.assertEqual(res["license_number"], "N-14.03282")
        self.assertEqual(res["severity"], "LOWER_OBSERVED_RISK")

    def test_module_c_suspected_impersonation_clone(self):
        """Fake clone borrowing official brand name with different package must trigger CRITICAL IMPERSONATION."""
        res = self.verifier.verify_application(
            app_name="KreditBee Instant Cash Pro",
            package_name="com.kreditbee.clone.fake",
            developer_name="Unknown Offshore Developer"
        )
        self.assertEqual(res["regulatory_status"], "SUSPECTED_IMPERSONATION_CLONE")
        self.assertEqual(res["severity"], "CRITICAL")
        self.assertIn("official_counterpart", res)

    def test_module_c_rbi_sachet_alert_match(self):
        """Entity flagged on RBI Sachet warning list must trigger CONFIRMED_UNAUTHORIZED_ALERT."""
        res = self.verifier.verify_application(
            app_name="Wonder Loan",
            package_name="com.wonder.loan.cash"
        )
        self.assertEqual(res["regulatory_status"], "CONFIRMED_UNAUTHORIZED_ALERT")
        self.assertEqual(res["severity"], "CRITICAL")

    def test_module_c_multi_lender_dla_package_preservation(self):
        """Package ID partnered with multiple distinct RBI-registered lenders must retain all documented partners."""
        res = self.verifier.verify_application(
            app_name="Angel One",
            package_name="com.msf.angelmobile"
        )
        self.assertEqual(res["regulatory_status"], "CONFIRMED_REGULATED_DLA")
        self.assertTrue(len(res["documented_lending_partners"]) >= 2)
        self.assertEqual(res["primary_lender"], res["documented_lending_partners"][0])
        self.assertEqual(res["co_lenders"], res["documented_lending_partners"][1:])
        self.assertTrue(any("Multi-Lender" in tf or "co-lending" in tf for tf in res["trust_factors"]))

    def test_module_c_single_match_dla_package(self):
        """Exact single-match package ID must return single primary lender and empty co-lenders list."""
        res = self.verifier.verify_application(
            app_name="GeM Sahay",
            package_name="com.gemsahay.perfios"
        )
        self.assertEqual(res["regulatory_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(res["primary_lender"], "121 FINANCE PRIVATE LIMITED (OLD NAME YERROW FINANCE AND INVESTMENTS PRIVATE LIMITED)")
        self.assertEqual(res["co_lenders"], [])
        self.assertEqual(len(res["documented_lending_partners"]), 1)

    def test_module_c_unknown_package_id(self):
        """Unknown package ID must return UNVERIFIED_UNKNOWN_ENTITY without false safety claims."""
        res = self.verifier.verify_application(
            app_name="Completely Unknown Cash App",
            package_name="com.completely.unknown.randomapp.xyz"
        )
        self.assertEqual(res["regulatory_status"], "UNVERIFIED_UNKNOWN_ENTITY")
        self.assertFalse(res["is_authorized_lender"])

    def test_module_c_unregistered_unknown_entity(self):
        """Entity with no banking/NBFC presence must be marked UNVERIFIED_UNKNOWN_ENTITY."""
        res = self.verifier.verify_application(
            app_name="FastMoneyUnlimited24x7",
            package_name="com.fastmoney.unlimited.loans"
        )
        self.assertEqual(res["regulatory_status"], "UNVERIFIED_UNKNOWN_ENTITY")
        self.assertFalse(res["is_authorized_lender"])

    # ---------------------------------------------------------------
    # Unified Risk Engine & Transparent Aggregation Rules
    # ---------------------------------------------------------------
    def test_risk_engine_rule_1_regulatory_override(self):
        """Even if permissions are benign, an RBI Sachet alert must force HIGH RISK."""
        eval_res = self.risk_engine.evaluate(
            app_name="Wonder Loan",
            package_name="com.wonder.loan.cash",
            declared_permissions=["android.permission.INTERNET"]  # benign perms
        )
        self.assertEqual(eval_res["overall_risk_category"], "HIGH RISK")
        self.assertIn("RULE_1_REGULATORY_ALERT_OR_CLONE", eval_res["applied_decision_rules"])

    def test_risk_engine_rule_2_harassment_override(self):
        """Recurring harassment reviews must force HIGH RISK regardless of clean permissions."""
        eval_res = self.risk_engine.evaluate(
            app_name="SomeApp",
            package_name="com.someapp.random",
            declared_permissions=["android.permission.INTERNET"],
            reviews=[
                {"text": "Threatening my family and calling my contacts with abusive language."},
                {"text": "Agents calling female relatives and using vulgar threats."}
            ]
        )
        self.assertEqual(eval_res["overall_risk_category"], "HIGH RISK")
        self.assertTrue(any("Harassment" in r["signal"] for r in eval_res["review_complaint_summary"]["fraud_indicators_detected"]))

    def test_risk_engine_rule_5b_verified_dla_lower_observed_risk(self):
        """Verified DLA with clean permissions and reviews receives LOWER OBSERVED RISK (never SAFE)."""
        eval_res = self.risk_engine.evaluate(
            app_name="Navi: Loans & Mutual Funds",
            package_name="com.naviapp",
            developer_name="Navi Limited",
            declared_permissions=["android.permission.INTERNET", "android.permission.CAMERA"],
            reviews=[
                {"text": "Good loan experience, clear EMI schedule and fast disbursal."}
            ]
        )
        self.assertEqual(eval_res["overall_risk_category"], "LOWER OBSERVED RISK")
        self.assertIn("Navi Finserv Limited", eval_res["identified_lender"])
        self.assertIn("RULE_2B_VERIFIED_REGULATED_DLA_CLEAN", eval_res["applied_decision_rules"])
        # Verify strict rule: NEVER claim SAFE
        self.assertNotIn("SAFE", eval_res["overall_risk_category"])

    def test_risk_engine_unknown_app_insufficient_evidence(self):
        """Unknown app with neither permissions nor reviews available must return INSUFFICIENT EVIDENCE."""
        eval_res = self.risk_engine.evaluate(
            app_name="CompletelyUnknownLoanApp",
            package_name="com.unknown.unlisted.loans",
            declared_permissions=None,
            permissions_available=False,
            reviews=None,
            reviews_available=False
        )
        self.assertEqual(eval_res["overall_risk_category"], "INSUFFICIENT EVIDENCE")
        self.assertEqual(eval_res["regulatory_verification_status"], "UNVERIFIED_UNKNOWN_ENTITY")
        self.assertIn("RULE_4C_UNVERIFIED_INSUFFICIENT_EVIDENCE", eval_res["applied_decision_rules"])
        self.assertFalse(eval_res["technical_security_assessment"]["evaluated"])
        self.assertEqual(eval_res["review_complaint_summary"]["reviews_analyzed"], 0)
        self.assertTrue(len(eval_res["missing_information"]) >= 2)

    def test_risk_engine_unknown_app_with_empirical_clean_data(self):
        """Unknown app that has empirical permissions and reviews analyzed, but no RBI registration -> ELEVATED RISK."""
        eval_res = self.risk_engine.evaluate(
            app_name="FreshFinanceInstant",
            package_name="com.freshfinance.instant",
            declared_permissions=["android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE"],
            permissions_available=True,
            reviews=[
                {"text": "Normal app, takes some time to verify documents but works.", "score": 3}
            ],
            reviews_available=True
        )
        self.assertEqual(eval_res["overall_risk_category"], "ELEVATED RISK")
        self.assertEqual(eval_res["regulatory_verification_status"], "UNVERIFIED_UNKNOWN_ENTITY")
        self.assertIn("RULE_4B_UNVERIFIED_LENDER_ENTITY", eval_res["applied_decision_rules"])

    def test_risk_engine_unknown_app_with_invasive_permissions(self):
        """Unknown app with aggressive spyware permissions must trigger HIGH RISK under Rule 4A."""
        eval_res = self.risk_engine.evaluate(
            app_name="ShadyRupeeQuick",
            package_name="com.shadyrupee.quick",
            declared_permissions=[
                "android.permission.INTERNET",
                "android.permission.READ_PHONE_STATE",
                "android.permission.READ_CONTACTS",
                "android.permission.READ_SMS",
                "android.permission.SEND_SMS",
                "android.permission.READ_CALL_LOG",
                "android.permission.SYSTEM_ALERT_WINDOW",
                "android.permission.RECEIVE_BOOT_COMPLETED"
            ],
            permissions_available=True
        )
        self.assertEqual(eval_res["overall_risk_category"], "HIGH RISK")
        self.assertIn("RULE_4A_UNVERIFIED_LENDER_WITH_TECHNICAL_OR_REVIEW_FLAGS", eval_res["applied_decision_rules"])

    def test_risk_engine_claimed_lender_partnership_unverified(self):
        """App claiming to partner with registered NBFC without verified association triggers RULE_5."""
        eval_res = self.risk_engine.evaluate(
            app_name="UnlistedAgentApp",
            package_name="com.unlisted.agent.app",
            claimed_lender="Krazybee Services Private Limited"
        )
        self.assertEqual(eval_res["overall_risk_category"], "ELEVATED RISK")
        self.assertEqual(eval_res["regulatory_verification_status"], "CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED")
        self.assertIn("RULE_5_CLAIMED_LENDER_APP_PARTNERSHIP_UNVERIFIED", eval_res["applied_decision_rules"])

    # ---------------------------------------------------------------
    # Real-Time Risk Scoring, Color Bands & Genuine DLA Mappings Tests
    # ---------------------------------------------------------------
    def test_risk_engine_true_balance_verified_dla(self):
        """True Balance must be verified as official DLA of True Credits Private Limited with LOWER OBSERVED RISK and GREEN band."""
        eval_res = self.risk_engine.evaluate(
            app_name="True Balance",
            package_name="com.balancehero.truebalance",
            developer_name="Balancehero India Private Limited",
            reviews=[{"text": "Transparent loan terms, fast approval and clear interest rate.", "score": 5}]
        )
        self.assertEqual(eval_res["regulatory_verification_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(eval_res["identified_lender"], "True Credits Private Limited")
        self.assertEqual(eval_res["overall_risk_category"], "LOWER OBSERVED RISK")
        self.assertEqual(eval_res["risk_band"], "GREEN")
        self.assertIsNotNone(eval_res["overall_risk_score"])
        self.assertLessEqual(eval_res["overall_risk_score"], 29)

    def test_risk_engine_kissht_verified_dla(self):
        """Kissht must match Si Creva Capital Services Private Limited with confirmed regulatory status."""
        eval_res = self.risk_engine.evaluate(
            app_name="Kissht: Quick Personal Loan",
            package_name="com.fastbanking",
            developer_name="ONEMI Technology Solutions Private Limited",
            reviews=[{"text": "Good instant loan app, reasonable EMI.", "score": 4}]
        )
        self.assertEqual(eval_res["regulatory_verification_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(eval_res["identified_lender"], "Si Creva Capital Services Private Limited")
        self.assertEqual(eval_res["overall_risk_category"], "LOWER OBSERVED RISK")
        self.assertEqual(eval_res["risk_band"], "GREEN")
        self.assertIsNotNone(eval_res["overall_risk_score"])
        self.assertLessEqual(eval_res["overall_risk_score"], 29)

    def test_risk_engine_branch_verified_dla(self):
        """Branch must match Branch International Financial Services Private Limited with GREEN band."""
        eval_res = self.risk_engine.evaluate(
            app_name="Branch: Cash Loans",
            package_name="com.branch_international.branch.branch_demo_android",
            developer_name="Branch International Financial Services Pvt Ltd",
            reviews=[{"text": "Smooth disbursement and clear repayment terms.", "score": 5}]
        )
        self.assertEqual(eval_res["regulatory_verification_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(eval_res["identified_lender"], "Branch International Financial Services Private Limited")
        self.assertEqual(eval_res["risk_band"], "GREEN")
        self.assertLessEqual(eval_res["overall_risk_score"], 29)

    def test_risk_engine_unknown_app_score_none_and_band_grey(self):
        """An unknown package with no reviews and no APK must have overall_risk_score=None and risk_band='GREY'."""
        eval_res = self.risk_engine.evaluate(
            app_name="TotallyUnknownLendingApp",
            package_name="com.unknown.random.xyz123"
        )
        self.assertEqual(eval_res["overall_risk_category"], "INSUFFICIENT EVIDENCE")
        self.assertIsNone(eval_res["overall_risk_score"])
        self.assertEqual(eval_res["risk_band"], "GREY")
        self.assertEqual(eval_res["confidence_level"], "LOW")

    def test_risk_engine_harassment_complaints_force_red_band(self):
        """Harassment and extortion complaints must dynamically force score >= 70 and risk_band='RED'."""
        eval_res = self.risk_engine.evaluate(
            app_name="ShadyRecoveryLoan",
            package_name="com.shadyrecovery.loan",
            reviews=[
                {"text": "Recovery agents calling all my contacts and threatening to defame me.", "score": 1},
                {"text": "Extortion calls and abusive language to my relatives.", "score": 1}
            ]
        )
        self.assertEqual(eval_res["overall_risk_category"], "HIGH RISK")
        self.assertEqual(eval_res["risk_band"], "RED")
        self.assertIsNotNone(eval_res["overall_risk_score"])
        self.assertGreaterEqual(eval_res["overall_risk_score"], 70)

    # ---------------------------------------------------------------
    # PRIORITY 1 & 4 REGRESSION TESTS
    # ---------------------------------------------------------------
    def test_regression_p1_registry_matched_app_with_no_permissions(self):
        """
        Priority 1.1, 1.2: A confirmed RBI DLA match with no permissions data
        must NOT evaluate permissions as clean or safe, must disclose NOT_EVALUATED,
        and must not claim security purely based on registry match.
        """
        eval_res = self.risk_engine.evaluate(
            app_name="KreditBee",
            package_name="com.kreditbee.android",
            developer_name="Finnovation Tech Solutions Pvt Ltd",
            declared_permissions=None,
            permissions_available=False,
            reviews=None,
            reviews_available=False
        )
        # Registry is verified
        self.assertEqual(eval_res["regulatory_verification_status"], "CONFIRMED_REGULATED_DLA")
        # Technical security MUST be NOT_EVALUATED
        self.assertEqual(eval_res["technical_security_status"], "NOT_EVALUATED_NO_PERMISSIONS_DATA")
        self.assertFalse(eval_res["technical_security_assessment"]["evaluated"])
        # Inadequate evidence must result in CAUTION rather than blind GREEN
        self.assertEqual(eval_res["assessment_state"], "CAUTION")
        # Signals must be separately reported
        self.assertIn("evidence_coverage", eval_res)
        self.assertIn("assessment_confidence", eval_res)
        self.assertFalse(eval_res["evidence_coverage"]["apk_permissions_analyzed"])

    def test_regression_p1_registry_matched_app_with_strong_negative_reviews(self):
        """
        Priority 1.6: Credible negative evidence (harassment complaints) must PRESERVE
        HIGH RISK even when the app has a confirmed RBI regulatory match.
        """
        eval_res = self.risk_engine.evaluate(
            app_name="KreditBee",
            package_name="com.kreditbee.android",
            developer_name="Finnovation Tech Solutions Pvt Ltd",
            reviews=[
                {"text": "Recovery agents calling all my contacts and sending abusive messages on WhatsApp to defame me.", "score": 1},
                {"text": "Extortion calls to my family and workplace colleagues.", "score": 1}
            ],
            reviews_available=True
        )
        # Even with confirmed regulatory match, severe complaints must override
        self.assertEqual(eval_res["regulatory_verification_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(eval_res["overall_risk_category"], "HIGH RISK")
        self.assertEqual(eval_res["assessment_state"], "HIGH RISK")
        self.assertEqual(eval_res["risk_band"], "RED")
        self.assertGreaterEqual(eval_res["overall_risk_score"], 70)

    def test_regression_p1_unknown_app_with_no_evidence(self):
        """
        Priority 1.4, 1.5: An unknown app with no evidence must return INSUFFICIENT EVIDENCE,
        null score, and GREY band, separating observed risk from confidence.
        """
        eval_res = self.risk_engine.evaluate(
            app_name="UnindexedAppWithZeroData",
            package_name="com.completely.unindexed.zero.evidence",
            declared_permissions=None,
            permissions_available=False,
            reviews=None,
            reviews_available=False
        )
        self.assertEqual(eval_res["overall_risk_category"], "INSUFFICIENT EVIDENCE")
        self.assertEqual(eval_res["assessment_state"], "INSUFFICIENT EVIDENCE")
        self.assertIsNone(eval_res["overall_risk_score"])
        self.assertEqual(eval_res["risk_band"], "GREY")
        self.assertEqual(eval_res["confidence_level"], "LOW")
        self.assertFalse(eval_res["evidence_coverage"]["is_adequate"])

    def test_regression_p1_matched_app_with_technical_evidence(self):
        """
        Priority 1.7: A matched app with independently provided technical evidence (permissions)
        must evaluate Model A and separate technical security status from regulatory status.
        """
        eval_res = self.risk_engine.evaluate(
            app_name="KreditBee",
            package_name="com.kreditbee.android",
            developer_name="Finnovation Tech Solutions Pvt Ltd",
            declared_permissions=["android.permission.INTERNET", "android.permission.CAMERA"],
            permissions_available=True,
            reviews=[{"text": "Smooth disbursement and transparent EMI.", "score": 5}],
            reviews_available=True
        )
        self.assertEqual(eval_res["regulatory_verification_status"], "CONFIRMED_REGULATED_DLA")
        self.assertEqual(eval_res["technical_security_status"], "EVALUATED")
        self.assertTrue(eval_res["evidence_coverage"]["apk_permissions_analyzed"])
        self.assertEqual(eval_res["technical_security_assessment"]["prediction"], "BENIGN_PROFILE")
        self.assertEqual(eval_res["assessment_state"], "NO MAJOR ISSUES DETECTED")

    def test_regression_p1_brand_impersonation_clone(self):
        """
        Priority 1.8: An app impersonating a verified brand with a different package ID
        must be flagged as SUSPECTED_IMPERSONATION_CLONE, HIGH RISK, and RED band.
        """
        eval_res = self.risk_engine.evaluate(
            app_name="KreditBee Fast Loans",
            package_name="com.kreditbee.phishing.clone.app",
            developer_name="Rogue Phishing Developer"
        )
        self.assertEqual(eval_res["regulatory_verification_status"], "SUSPECTED_IMPERSONATION_CLONE")
        self.assertEqual(eval_res["overall_risk_category"], "HIGH RISK")
        self.assertEqual(eval_res["assessment_state"], "HIGH RISK")
        self.assertEqual(eval_res["risk_band"], "RED")
        self.assertGreaterEqual(eval_res["overall_risk_score"], 85)

    def test_regression_p4_legal_entity_deduplication(self):
        """
        Priority 4: Legal-entity variants (e.g. Krazybee Services Limited earlier known as
        Krazybee Services Private Limited) must be canonicalized and deduplicated,
        while preserving genuinely distinct lenders and reporting total records separately.
        """
        from verification.lender_verifier import canonical_entity_name
        # 1. Alias canonicalization
        canon1 = canonical_entity_name("KRAZYBEE SERVICES LIMITED (EARLIER KNOWN AS KRAZYBEE SERVICES PRIVATE LIMITED)")
        canon2 = canonical_entity_name("KRAZYBEE SERVICES PRIVATE LIMITED")
        self.assertEqual(canon1, canon2)

        # 2. Distinct corporate entities are NOT merged
        dmi_canon = canonical_entity_name("DMI FINANCE PRIVATE LIMITED")
        piramal_canon = canonical_entity_name("PIRAMAL CAPITAL & HOUSING FINANCE LIMITED")
        self.assertNotEqual(dmi_canon, piramal_canon)
        self.assertNotEqual(canon1, dmi_canon)

        # 3. Multi-lender app com.msf.angelmobile has 9 records across 8 distinct entities
        angel_eval = self.verifier.verify_application(
            app_name="Angel One",
            package_name="com.msf.angelmobile"
        )
        self.assertEqual(angel_eval["total_registry_records"], 9)
        self.assertEqual(angel_eval["distinct_entities_count"], 8)
        self.assertIn("KRAZYBEE SERVICES", [canonical_entity_name(l) for l in angel_eval["documented_lending_partners"]])


if __name__ == "__main__":
    unittest.main(verbosity=2)

"""
ScamScope — Acceptance & Unit Tests for New Autonomous Modules:
- SMS Threat Classifier
- Caller Reputation Engine
- APK Static Security Analyzer
- Loan Agreement & KFS Compliance Analyzer
"""

import io
import unittest
from pathlib import Path
import pypdf

from engine.caller_intelligence import CallerThreatEngine
from engine.apk_analyzer import APKStaticAnalyzer
from engine.loan_agreement_analyzer import LoanAgreementAnalyzer
from training.train_model_c_sms_threats import SMSThreatClassifier


class TestNewAutonomousModules(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.sms = SMSThreatClassifier()
        cls.caller = CallerThreatEngine()
        cls.apk = APKStaticAnalyzer()
        cls.doc = LoanAgreementAnalyzer()

    # --- 1. SMS & Messaging Classifier Tests ---
    def test_sms_blackmail_detection(self):
        msg = "We have downloaded your contact list and will send morphed obscene photos to your father unless you pay Rs 7,500 now."
        res = self.sms.classify_message(msg)
        self.assertEqual(res["category"], "contact_list_blackmail")
        self.assertEqual(res["threat_state"], "HIGH RISK")
        self.assertEqual(res["severity"], "CRITICAL")
        self.assertIn("cybercrime.gov.in", res["action_guidance"])

    def test_sms_advance_fee_detection(self):
        msg = "Your Mudra loan of 5 Lakhs is approved. Pay Rs 3,500 file charges to release funds."
        res = self.sms.classify_message(msg)
        self.assertEqual(res["category"], "advance_fee_scam")
        self.assertEqual(res["threat_state"], "HIGH RISK")

    def test_sms_phishing_detection(self):
        msg = "Enter your NetBanking password and debit card CVV to complete loan verification."
        res = self.sms.classify_message(msg)
        self.assertEqual(res["category"], "phishing_credential_theft")
        self.assertEqual(res["threat_state"], "HIGH RISK")

    def test_sms_legitimate_notification(self):
        msg = "Your EMI of Rs 3,420 for Loan A/C 9942 with Krazybee Services Private Limited is due on 05-Nov-2026."
        res = self.sms.classify_message(msg)
        self.assertEqual(res["category"], "legitimate_or_inconclusive")
        self.assertEqual(res["threat_state"], "NO MAJOR ISSUES DETECTED")

    def test_sms_short_or_empty_input(self):
        res = self.sms.classify_message("hi")
        self.assertEqual(res["threat_state"], "INSUFFICIENT EVIDENCE")

    # --- 2. Caller Threat Engine Tests ---
    def test_caller_corroborated_threat(self):
        res = self.caller.evaluate_caller("+919876543210")
        self.assertTrue(res["input_valid"])
        self.assertEqual(res["threat_state"], "HIGH RISK")
        self.assertGreaterEqual(res["report_count"], 3)
        self.assertEqual(res["verification_status"], "CORROBORATED")

    def test_caller_single_report_insufficient_evidence(self):
        res = self.caller.evaluate_caller("+918111222333")
        self.assertTrue(res["input_valid"])
        self.assertEqual(res["threat_state"], "INSUFFICIENT EVIDENCE")
        self.assertEqual(res["verification_status"], "UNVERIFIED_PENDING_REVIEW")
        self.assertEqual(res["report_count"], 1)

    def test_caller_unknown_number(self):
        res = self.caller.evaluate_caller("+919999900000")
        self.assertTrue(res["input_valid"])
        self.assertEqual(res["threat_state"], "INSUFFICIENT EVIDENCE")
        self.assertEqual(res["report_count"], 0)

    def test_caller_invalid_number(self):
        res = self.caller.evaluate_caller("123")
        self.assertFalse(res["input_valid"])
        self.assertEqual(res["threat_state"], "INSUFFICIENT EVIDENCE")

    # --- 3. APK Static Analyzer Tests ---
    def test_apk_permissions_predatory_cluster_detection(self):
        invasive_perms = [
            "android.permission.INTERNET",
            "android.permission.READ_CONTACTS",
            "android.permission.WRITE_CONTACTS",
            "android.permission.READ_EXTERNAL_STORAGE",
            "android.permission.CAMERA",
            "android.permission.ACCESS_FINE_LOCATION"
        ]
        res = self.apk.evaluate_declared_permissions_only(invasive_perms, package_name="com.shady.fastrupee")
        self.assertTrue(res["evaluated"])
        self.assertTrue(res["has_contact_access"])
        self.assertTrue(res["has_media_access"])
        self.assertGreaterEqual(len(res["predatory_clusters"]), 2)

    def test_apk_clean_permissions(self):
        benign_perms = ["android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE"]
        res = self.apk.evaluate_declared_permissions_only(benign_perms, package_name="com.clean.app")
        self.assertTrue(res["evaluated"])
        self.assertFalse(res["has_contact_access"])
        self.assertFalse(res["has_media_access"])
        self.assertEqual(len(res["predatory_clusters"]), 0)

    def test_apk_not_evaluated_when_empty(self):
        res = self.apk.evaluate_declared_permissions_only([])
        self.assertFalse(res["evaluated"])
        self.assertEqual(res["status"], "NOT_EVALUATED")

    # --- 4. Loan Agreement Analyzer Tests ---
    def test_loan_agreement_pdf_analysis(self):
        # Generate a minimal valid PDF in memory using pypdf
        writer = pypdf.PdfWriter()
        page = writer.add_blank_page(width=612, height=792)
        
        # Test sample text containing KFS and terms
        pdf_stream = io.BytesIO()
        writer.write(pdf_stream)
        pdf_bytes = pdf_stream.getvalue()

        # Check empty or blank PDF handled safely
        res = self.doc.analyze_document_bytes(pdf_bytes, filename="sample.pdf")
        self.assertTrue(res["evaluated"])
        self.assertEqual(res["status"], "SCANNED_OR_EMPTY_PDF")

    def test_loan_doc_invalid_file_format(self):
        res = self.doc.analyze_document_bytes(b"not a real pdf", filename="fake.pdf")
        self.assertFalse(res["evaluated"])
        self.assertEqual(res["status"], "ERROR_INVALID_PDF")


if __name__ == "__main__":
    unittest.main()

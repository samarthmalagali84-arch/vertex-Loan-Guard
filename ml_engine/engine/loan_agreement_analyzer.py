"""
ScamScope — AI Loan Agreement & Key Fact Statement (KFS) Analyzer
Phase 6: Loan Document Analysis, Extraction, and RBI Compliance Engine

Extracts:
- Annual Percentage Rate (APR)
- Interest rate & calculation method (reducing balance vs flat)
- Processing fees, GST, and administrative deductions
- Penal charges (compounding vs flat)
- Total repayment amount
- Tenure & repayment schedule
- Cooling-off / look-up period
- Prepayment / foreclosure penalties
- Grievance Redressal Officer contact details
- Disclosed lender identity

Validates against:
- RBI Master Direction - Digital Lending (Sept 2022)
- RBI Guidelines on Fair Lending Practice - Penal Charges in Loan Accounts (Jan 2024)
- Standardized Key Fact Statement (KFS) Requirements (Feb 2024)
"""

import os
import io
import re
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Any, Optional

try:
    import pypdf
    PYPDF_AVAILABLE = True
except ImportError:
    PYPDF_AVAILABLE = False


class LoanAgreementAnalyzer:
    """Extracts terms from loan agreements/KFS and benchmarks against RBI directions."""

    def __init__(self, max_file_bytes: int = 25 * 1024 * 1024):
        self.max_file_bytes = max_file_bytes
        self.pypdf_available = PYPDF_AVAILABLE

    def extract_text_from_pdf_bytes(self, pdf_bytes: bytes) -> List[Dict[str, Any]]:
        """Extracts text page-by-page preserving page numbers."""
        if not self.pypdf_available:
            raise RuntimeError("pypdf is not installed. Run pip install pypdf.")

        reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
        pages = []
        for idx, page in enumerate(reader.pages, 1):
            text = page.extract_text() or ""
            pages.append({
                "page_number": idx,
                "text": text.strip()
            })
        return pages

    def analyze_document_bytes(self, pdf_bytes: bytes, filename: str = "loan_document.pdf") -> Dict[str, Any]:
        scan_time = datetime.now(timezone.utc).isoformat()

        if not pdf_bytes:
            return {
                "evaluated": False,
                "status": "NOT_EVALUATED",
                "error": "No document content provided."
            }

        if len(pdf_bytes) > self.max_file_bytes:
            return {
                "evaluated": False,
                "status": "ERROR_FILE_TOO_LARGE",
                "error": f"File exceeds maximum size of {self.max_file_bytes // (1024*1024)} MB."
            }

        if not pdf_bytes.startswith(b"%PDF"):
            return {
                "evaluated": False,
                "status": "ERROR_INVALID_PDF",
                "error": "Uploaded file is not a valid PDF document."
            }

        try:
            pages = self.extract_text_from_pdf_bytes(pdf_bytes)
        except Exception as e:
            return {
                "evaluated": False,
                "status": "EXTRACTION_FAILED",
                "error": f"Failed to parse PDF text: {str(e)}"
            }

        full_text = "\n\n".join([f"--- PAGE {p['page_number']} ---\n" + p["text"] for p in pages])
        if len(full_text.strip()) < 50:
            return {
                "evaluated": True,
                "status": "SCANNED_OR_EMPTY_PDF",
                "page_count": len(pages),
                "warning": "Document appears to be a scanned image or contains no extractable text. OCR or a text-based PDF is required.",
                "extracted_terms": {},
                "rbi_compliance_findings": []
            }

        # Rule-based structured extraction
        extracted_fields = self._extract_loan_terms(pages)
        compliance_findings = self._audit_rbi_compliance(extracted_fields, full_text)
        contradictions = self._detect_contradictions(extracted_fields)

        return {
            "evaluated": True,
            "status": "SUCCESS",
            "document_metadata": {
                "filename": filename,
                "size_bytes": len(pdf_bytes),
                "page_count": len(pages),
                "analyzed_at": scan_time
            },
            "extracted_terms": extracted_fields,
            "contradictions_detected": contradictions,
            "rbi_compliance_audit": compliance_findings,
            "overall_contract_risk": self._determine_contract_risk(compliance_findings, contradictions),
            "limitations": "Automated loan agreement analysis extracts textual disclosures and compares them against RBI digital lending directives. This analysis does not constitute formal legal counsel."
        }

    def _find_field(self, pages: List[Dict[str, Any]], pattern: re.Pattern, default_val="UNKNOWN") -> Dict[str, Any]:
        """Finds pattern in pages and returns match with exact page and snippet."""
        for p in pages:
            match = pattern.search(p["text"])
            if match:
                start = max(0, match.start() - 40)
                end = min(len(p["text"]), match.end() + 60)
                excerpt = p["text"][start:end].replace("\n", " ").strip()
                val = match.group(1).strip() if match.groups() else match.group(0).strip()
                return {
                    "value": val,
                    "page_number": p["page_number"],
                    "excerpt": f"...{excerpt}..."
                }
        return {
            "value": default_val,
            "page_number": None,
            "excerpt": None
        }

    def _extract_loan_terms(self, pages: List[Dict[str, Any]]) -> Dict[str, Any]:
        terms = {}

        # 1. APR (Annual Percentage Rate)
        apr_pat = re.compile(r"\b(?:APR|Annual Percentage Rate)\s*(?:is|:)?\s*([0-9]+(?:\.[0-9]+)?\s*%)", re.IGNORECASE)
        terms["annual_percentage_rate"] = self._find_field(pages, apr_pat)

        # 2. Interest Rate & Calculation Type
        interest_pat = re.compile(r"\b(?:Interest Rate|Rate of Interest|ROI)\s*(?:is|:)?\s*([0-9]+(?:\.[0-9]+)?\s*%?\s*(?:p\.?a\.?|per annum)?)", re.IGNORECASE)
        terms["interest_rate"] = self._find_field(pages, interest_pat)

        # Calculation Method: Reducing balance vs Flat
        method_pat = re.compile(r"\b(reducing balance|reducing rate|flat rate|flat interest)\b", re.IGNORECASE)
        terms["interest_calculation_method"] = self._find_field(pages, method_pat, default_val="UNKNOWN")

        # 3. Processing Fees / Charges
        proc_pat = re.compile(r"\b(?:Processing Fee[s]?|Processing Charge[s]?)\s*(?:is|:)?\s*(?:Rs\.?|INR)?\s*([0-9]+(?:,[0-9]+)?(?:\.[0-9]+)?\s*%?)", re.IGNORECASE)
        terms["processing_charges"] = self._find_field(pages, proc_pat)

        # 4. Penal Charges / Late Fees
        penal_pat = re.compile(r"\b(?:Penal Charge[s]?|Late Payment Fee|Overdue Charge[s]?|Default Interest)\s*(?:is|:)?\s*(?:Rs\.?|INR)?\s*([0-9]+(?:\.[0-9]+)?\s*%?(?:\s*per (?:day|month|annum))?)", re.IGNORECASE)
        terms["penal_charges"] = self._find_field(pages, penal_pat)

        # 5. Total Repayment Amount
        repay_pat = re.compile(r"\b(?:Total Repayment Amount|Total Amount Payable|Total Repayable)\s*(?:is|:)?\s*(?:Rs\.?|INR)?\s*([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)", re.IGNORECASE)
        terms["total_repayment_amount"] = self._find_field(pages, repay_pat)

        # 6. Sanctioned Loan Amount / Principal
        sanction_pat = re.compile(r"\b(?:Sanctioned Amount|Loan Amount|Principal Amount)\s*(?:is|:)?\s*(?:Rs\.?|INR)?\s*([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)", re.IGNORECASE)
        terms["sanctioned_loan_amount"] = self._find_field(pages, sanction_pat)

        # 7. Tenure & Repayment Schedule
        tenure_pat = re.compile(r"\b(?:Tenure|Loan Period|Duration)\s*(?:is|:)?\s*([0-9]+\s*(?:days?|months?|weeks?|years?))", re.IGNORECASE)
        terms["tenure"] = self._find_field(pages, tenure_pat)

        # 8. Cooling-off / Look-up Period
        cooling_pat = re.compile(r"\b(?:Cooling[\s\-]off Period|Look[\s\-]up Period)\s*(?:is|:)?\s*([0-9]+\s*(?:days?|hours?))", re.IGNORECASE)
        terms["cooling_off_period"] = self._find_field(pages, cooling_pat)

        # 9. Foreclosure / Prepayment Charges
        foreclosure_pat = re.compile(r"\b(?:Foreclosure Charge[s]?|Prepayment Penalty|Pre-closure Fee)\s*(?:is|:)?\s*([A-Za-z0-9\.\s%]+(?:per annum|applicable)?)", re.IGNORECASE)
        terms["foreclosure_terms"] = self._find_field(pages, foreclosure_pat)

        # 10. Grievance Redressal Officer Contact Details
        grievance_pat = re.compile(r"\b(?:Grievance Redressal Officer|Nodal Officer|Grievance Officer)\s*(?:is|:)?\s*([^\n\r]+)", re.IGNORECASE)
        terms["grievance_redressal_officer"] = self._find_field(pages, grievance_pat)

        # Grievance Email
        email_pat = re.compile(r"\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b")
        terms["grievance_email"] = self._find_field(pages, email_pat)

        return terms

    def _audit_rbi_compliance(self, terms: Dict[str, Any], full_text: str) -> List[Dict[str, Any]]:
        findings = []

        # Check 1: Mandatory Key Fact Statement (KFS)
        has_kfs = bool(re.search(r"\b(Key Fact Statement|KFS)\b", full_text, re.IGNORECASE))
        if has_kfs:
            findings.append({
                "rule_id": "RBI_KFS_MANDATE",
                "title": "Key Fact Statement (KFS) Inclusion",
                "status": "COMPLIANT",
                "severity": "LOW",
                "authority_source": "RBI Circular RBI/2023-24/124 (Feb 2024): Key Fact Statement for Loans",
                "finding": "Standardized Key Fact Statement (KFS) is explicitly referenced in the document."
            })
        else:
            findings.append({
                "rule_id": "RBI_KFS_MANDATE",
                "title": "Key Fact Statement (KFS) Missing",
                "status": "NON_COMPLIANT",
                "severity": "CRITICAL",
                "authority_source": "RBI Circular RBI/2023-24/124 (Feb 2024)",
                "finding": "No standardized Key Fact Statement (KFS) found. RBI requires all regulated lenders to provide a distinct KFS before loan execution."
            })

        # Check 2: Cooling-off / Look-up Period
        cooling_val = terms.get("cooling_off_period", {}).get("value", "UNKNOWN")
        if cooling_val != "UNKNOWN":
            findings.append({
                "rule_id": "RBI_COOLING_OFF",
                "title": "Cooling-Off Period Stated",
                "status": "COMPLIANT",
                "severity": "LOW",
                "authority_source": "RBI Master Direction - Digital Lending (Sept 2022) Clause 6.1",
                "finding": f"Cooling-off period of {cooling_val} is provided to allow borrower exit without penalty."
            })
        else:
            findings.append({
                "rule_id": "RBI_COOLING_OFF",
                "title": "Cooling-off / Look-up Period Missing",
                "status": "NON_COMPLIANT",
                "severity": "HIGH",
                "authority_source": "RBI Master Direction - Digital Lending (Sept 2022) Clause 6.1",
                "finding": "Document does not specify a cooling-off/look-up period. RBI mandates minimum 3 days (for loans >= 7 days tenure) or 1 day for borrowers to exit without penalty."
            })

        # Check 3: Grievance Redressal Mechanism
        g_email = terms.get("grievance_email", {}).get("value", "UNKNOWN")
        g_officer = terms.get("grievance_redressal_officer", {}).get("value", "UNKNOWN")
        if g_email != "UNKNOWN" or g_officer != "UNKNOWN":
            findings.append({
                "rule_id": "RBI_GRIEVANCE_OFFICER",
                "title": "Grievance Redressal Officer Stated",
                "status": "COMPLIANT",
                "severity": "LOW",
                "authority_source": "RBI Master Direction - Digital Lending (Sept 2022) Clause 7.1",
                "finding": f"Grievance officer details disclosed: Officer='{g_officer}', Email='{g_email}'."
            })
        else:
            findings.append({
                "rule_id": "RBI_GRIEVANCE_OFFICER",
                "title": "Grievance Redressal Contacts Missing",
                "status": "NON_COMPLIANT",
                "severity": "HIGH",
                "authority_source": "RBI Master Direction - Digital Lending (Sept 2022) Clause 7.1",
                "finding": "No designated Grievance Redressal Officer or complaint email found in loan documentation."
            })

        # Check 4: Penal Charges vs Compounding Penal Interest
        penal_val = terms.get("penal_charges", {}).get("value", "UNKNOWN")
        if "compound" in full_text.lower() and "penal" in full_text.lower():
            findings.append({
                "rule_id": "RBI_FAIR_PENAL_CHARGES",
                "title": "Compounding Penal Interest Prohibited",
                "status": "NON_COMPLIANT",
                "severity": "CRITICAL",
                "authority_source": "RBI Notification RBI/2023-24/53 (Jan 2024): Fair Lending Practice - Penal Charges",
                "finding": "Agreement suggests compounding of penal charges. RBI guidelines strictly mandate penal charges must be reasonable, separate, and cannot be capitalized or compounded into principal."
            })
        elif penal_val != "UNKNOWN":
            findings.append({
                "rule_id": "RBI_FAIR_PENAL_CHARGES",
                "title": "Penal Charges Disclosed",
                "status": "COMPLIANT",
                "severity": "LOW",
                "authority_source": "RBI Notification RBI/2023-24/53 (Jan 2024)",
                "finding": f"Penal charges disclosed as: {penal_val}."
            })

        # Check 5: Annual Percentage Rate (APR) Disclosed
        apr_val = terms.get("annual_percentage_rate", {}).get("value", "UNKNOWN")
        if apr_val != "UNKNOWN":
            findings.append({
                "rule_id": "RBI_APR_TRANSPARENCY",
                "title": "APR Disclosed",
                "status": "COMPLIANT",
                "severity": "LOW",
                "authority_source": "RBI Master Direction - Digital Lending (Sept 2022) Clause 4.2",
                "finding": f"Annual Percentage Rate disclosed as {apr_val}."
            })
        else:
            findings.append({
                "rule_id": "RBI_APR_TRANSPARENCY",
                "title": "APR (Annual Percentage Rate) Missing",
                "status": "NON_COMPLIANT",
                "severity": "HIGH",
                "authority_source": "RBI Master Direction - Digital Lending (Sept 2022) Clause 4.2",
                "finding": "All-inclusive APR is not disclosed. Digital lenders must state the complete all-inclusive APR including processing fees and insurance."
            })

        return findings

    def _detect_contradictions(self, terms: Dict[str, Any]) -> List[Dict[str, Any]]:
        contradictions = []

        # Check: Short tenure trap (e.g. 7 days or under)
        tenure_val = terms.get("tenure", {}).get("value", "")
        if tenure_val and re.search(r"\b([1-7])\s*days?\b", tenure_val, re.IGNORECASE):
            contradictions.append({
                "type": "PREDATORY_SHORT_TENURE_TRAP",
                "severity": "CRITICAL",
                "detail": f"Loan tenure is stated as '{tenure_val}'. Digital lenders offering 7-day loans often charge 30-50% upfront fees and do not comply with RBI guidelines."
            })

        # Check: Reducing vs Flat calculation mismatch
        calc_method = terms.get("interest_calculation_method", {}).get("value", "").lower()
        if "flat" in calc_method:
            contradictions.append({
                "type": "FLAT_INTEREST_RATE_DISCLOSURE",
                "severity": "HIGH",
                "detail": "Agreement uses 'flat rate' calculation. Flat rate interest conceals true borrowing cost; effective reducing APR is typically nearly double the stated flat rate."
            })

        return contradictions

    def _determine_contract_risk(self, findings: List[Dict[str, Any]], contradictions: List[Dict[str, Any]]) -> Dict[str, Any]:
        critical_count = sum(1 for f in findings if f.get("severity") == "CRITICAL")
        high_count = sum(1 for f in findings if f.get("severity") == "HIGH")
        contra_critical = sum(1 for c in contradictions if c.get("severity") == "CRITICAL")

        if contra_critical > 0 or critical_count >= 1:
            state = "HIGH RISK"
            summary = "Serious regulatory violations or predatory terms detected (e.g. missing KFS, prohibited compounding penal interest, or 7-day trap)."
        elif high_count >= 2:
            state = "CAUTION"
            summary = "Multiple mandatory disclosures are absent (missing cooling-off period or APR). Review terms cautiously."
        else:
            state = "NO MAJOR ISSUES DETECTED"
            summary = "Key disclosures and RBI digital lending compliance benchmarks are present in the document."

        return {
            "threat_state": state,
            "summary": summary,
            "non_compliant_count": sum(1 for f in findings if f.get("status") == "NON_COMPLIANT"),
            "compliant_count": sum(1 for f in findings if f.get("status") == "COMPLIANT")
        }

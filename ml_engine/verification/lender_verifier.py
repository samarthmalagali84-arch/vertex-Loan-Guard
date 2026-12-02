"""
ScamScope — Module C: Authoritative Lender & Regulatory Verification Engine
Verifies app identity, RBI regulatory entity registration, DLA association,
and official Sachet alerts with complete evidence provenance.
"""

import os
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from difflib import SequenceMatcher

BASE_DIR = Path(__file__).resolve().parent.parent
AUTH_DIR = BASE_DIR / "data" / "authoritative"


def string_similarity(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a.lower().strip(), b.lower().strip()).ratio()


def canonical_entity_name(name: str) -> str:
    """
    Normalizes legal entity names to group identical corporate entities while preserving
    genuinely distinct lenders.
    Examples:
    - 'KRAZYBEE SERVICES LIMITED (EARLIER KNOWN AS KRAZYBEE SERVICES PRIVATE LIMITED)' and
      'KRAZYBEE SERVICES PRIVATE LIMITED' -> 'KRAZYBEE SERVICES'
    - 'EARLYSALARY SERVICES PRIVATE LIMITED (OLD NAME ASHISH SECURITIES PVT. LTD.)' -> 'EARLYSALARY SERVICES'
    - 'ADITYA BIRLA CAPITAL LIMITED (MERGED WITH ADITYA BIRLA FINANCE LIMITED)' -> 'ADITYA BIRLA CAPITAL'
    """
    if not name:
        return ""
    # Strip parenthetical conversion / merger annotations
    clean = re.sub(r'\(.*?\)', '', name)
    # Strip common corporate structure suffixes
    clean = re.sub(r'\b(PRIVATE LIMITED|PVT\.?\s*LTD\.?|LIMITED|LTD\.?)\b', '', clean, flags=re.IGNORECASE)
    # Strip non-alphanumeric characters and collapse spaces
    clean = re.sub(r'[^A-Za-z0-9\s]', '', clean).upper()
    return ' '.join(clean.split())


class LenderVerifier:
    def __init__(self):
        with open(AUTH_DIR / "rbi_regulated_lenders.json", "r", encoding="utf-8") as f:
            self.regulated_lenders = json.load(f)

        with open(AUTH_DIR / "rbi_known_dlas.json", "r", encoding="utf-8") as f:
            self.known_dlas = json.load(f)

        with open(AUTH_DIR / "rbi_sachet_alerts.json", "r", encoding="utf-8") as f:
            self.sachet_alerts = json.load(f)

        # Load comprehensive RBI DLA Registry (2,930 entries)
        rbi_dla_registry_path = AUTH_DIR / "rbi_dla_registry.json"
        if rbi_dla_registry_path.exists():
            with open(rbi_dla_registry_path, "r", encoding="utf-8") as f:
                self.rbi_dla_directory = json.load(f)
        else:
            self.rbi_dla_directory = []

        # Fast lookup indexes for official RBI DLA directory (supports multi-lender associations)
        self.rbi_pkg_index = {}
        self.rbi_url_index = {}
        self.rbi_brand_index = {}

        for entry in self.rbi_dla_directory:
            pkg = entry.get("package_name")
            if pkg:
                clean_pkg = pkg.lower().strip()
                if clean_pkg not in self.rbi_pkg_index:
                    self.rbi_pkg_index[clean_pkg] = []
                # Deduplicate identical records (same lender and sr_no)
                if not any(
                    e.get("lender_name") == entry.get("lender_name") and 
                    e.get("sr_no") == entry.get("sr_no") 
                    for e in self.rbi_pkg_index[clean_pkg]
                ):
                    self.rbi_pkg_index[clean_pkg].append(entry)

            url = entry.get("store_url")
            if url:
                clean_url = url.strip().lower()
                if clean_url not in self.rbi_url_index:
                    self.rbi_url_index[clean_url] = []
                if not any(
                    e.get("lender_name") == entry.get("lender_name") and 
                    e.get("sr_no") == entry.get("sr_no") 
                    for e in self.rbi_url_index[clean_url]
                ):
                    self.rbi_url_index[clean_url].append(entry)

            aname = entry.get("app_name")
            if aname:
                clean_name = aname.strip().lower()
                if clean_name not in self.rbi_brand_index:
                    self.rbi_brand_index[clean_name] = []
                self.rbi_brand_index[clean_name].append(entry)

    def verify_application(
        self,
        app_name: str,
        package_name: str = None,
        developer_name: str = None,
        developer_website: str = None,
        developer_email: str = None,
        privacy_policy: str = None,
        claimed_lender: str = None
    ) -> dict:
        """
        Executes a rigorous 5-stage regulatory cross-check against authoritative RBI data.
        Returns verifiable facts, citations, provenance, and absence of evidence.
        """
        verification_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        app_name_norm = (app_name or "").strip()
        package_norm = (package_name or "").strip().lower()
        dev_norm = (developer_name or "").strip()

        provenance_sources = []
        risk_flags = []
        positive_trust_factors = []
        missing_mandatory_disclosures = []

        # ==========================================
        # STAGE 1: Check RBI Sachet Alert List & Banned Patterns
        # ==========================================
        for alert in self.sachet_alerts:
            flagged_name = alert["flagged_name"].lower()
            known_pkgs = [p.lower() for p in alert.get("known_packages", [])]

            package_alert_match = package_norm and package_norm in known_pkgs
            name_alert_match = app_name_norm and (
                flagged_name in app_name_norm.lower() or 
                string_similarity(flagged_name, app_name_norm) > 0.80
            )

            if package_alert_match or name_alert_match:
                provenance_sources.append({
                    "source_title": "RBI Sachet Public Complaints & State Cyber Crime Warnings",
                    "source_url": "https://sachet.rbi.org.in/",
                    "retrieved_at": verification_date,
                    "evidence_type": "REGULATORY_WARNING_ALERT"
                })
                return {
                    "regulatory_status": "CONFIRMED_UNAUTHORIZED_ALERT",
                    "status_label": "FLAGGED ON RBI SACHET / CYBERCRIME ALERT LIST",
                    "severity": "CRITICAL",
                    "is_authorized_lender": False,
                    "identified_entity": alert["flagged_name"],
                    "entity_type": alert["alert_type"],
                    "reported_abuses": alert["reported_practices"],
                    "reason": f"Matches entity or package flagged on official regulatory advisory: {alert['flagged_name']}",
                    "confidence": "HIGH",
                    "evidence_provenance": provenance_sources,
                    "trust_factors": [],
                    "risk_indicators": [f"Official alert issued: {alert['alert_type']}"],
                    "recommendation": "DO NOT INSTALL OR PROCEED. Entity flagged by financial authorities for predatory practices."
                }

        # ==========================================
        # STAGE 2: Cross-check Confirmed DLA Directory
        # ==========================================
        dla_match = None
        impersonation_detected = False
        matched_official_dla = None

        ALIAS_MAP = {
            "com.fastbanking": "com.fastbanking",
            "com.kissht": "com.fastbanking",
            "com.ideopay.user": "com.ideopay.user",
            "com.balancehero.truebalance": "com.balancehero.truebalance",
            "com.branch_international.branch.branch_demo_android": "com.branch_international.branch.branch_demo_android",
            "com.whizdm.moneyview.loans": "com.moneyview.loans",
            "com.moneyview.loans": "com.moneyview.loans",
            "com.kreditbee.android": "com.kreditbee.android",
            "com.naviapp": "com.naviapp",
            "com.earlysalary.android": "com.earlysalary.android",
            "co.tslc.cashe.android": "co.tslc.cashe.android",
            "com.rupeeredee.loan": "com.rupeeredee.loan",
            "com.stashfin.android": "com.stashfin.android",
            "com.mpokket.app": "com.mpokket.app",
            "com.lazypay.android": "com.lazypay.android",
            "org.altruist.bajajexperia": "org.altruist.BajajExperia"
        }

        DEV_LSP_MAPPINGS = {
            "balancehero": {
                "lender_name": "True Credits Private Limited",
                "license": "N-14.03468",
                "relationship": "Balancehero India Private Limited is the documented Lending Service Provider (LSP) and corporate promoter of RBI-registered NBFC True Credits Private Limited."
            },
            "true balance": {
                "lender_name": "True Credits Private Limited",
                "license": "N-14.03468",
                "relationship": "True Balance operates under documented partnership with RBI-registered NBFC True Credits Private Limited."
            },
            "onemi technology": {
                "lender_name": "Si Creva Capital Services Private Limited",
                "license": "N-13.02138",
                "relationship": "OnEMI Technology Solutions Limited is the official Digital Lending platform and LSP for RBI-registered NBFC Si Creva Capital Services Private Limited."
            },
            "branch international": {
                "lender_name": "Branch International Financial Services Private Limited",
                "license": "N-13.02324",
                "relationship": "Branch International Financial Services Limited is an RBI-registered NBFC (CoR: N-13.02324)."
            },
            "finnovation tech": {
                "lender_name": "Krazybee Services Private Limited",
                "license": "N-14.03282",
                "relationship": "Finnovation Tech Solutions Pvt Ltd is the documented LSP for RBI-registered NBFC Krazybee Services Private Limited."
            },
            "krazybee": {
                "lender_name": "Krazybee Services Private Limited",
                "license": "N-14.03282",
                "relationship": "Krazybee Services Limited is an RBI-registered NBFC."
            },
            "social worth": {
                "lender_name": "Earlysalary Services Private Limited",
                "license": "N-13.02242",
                "relationship": "Social Worth Technologies Pvt Ltd is the documented corporate promoter for RBI-registered NBFC Earlysalary Services Private Limited."
            },
            "aeries financial": {
                "lender_name": "Bhanix Finance and Investment Limited",
                "license": "N-13.01878",
                "relationship": "Aeries Financial Technologies Pvt Ltd operates CASHe in partnership with RBI-registered NBFC Bhanix Finance and Investment Limited."
            },
            "fincfriends": {
                "lender_name": "FincFriends Private Limited",
                "license": "N-14.03432",
                "relationship": "FincFriends Private Limited is an RBI-registered NBFC operating RupeeRedee."
            },
            "whizdm": {
                "lender_name": "Whizdm Finance Private Limited",
                "license": "N-02.00318",
                "relationship": "Whizdm Innovations operates Moneyview in partnership with RBI-registered NBFC Whizdm Finance Private Limited."
            }
        }

        # Check mapped package
        target_pkg = ALIAS_MAP.get(package_norm, package_norm)
        for dla in self.known_dlas:
            dla_pkg = dla["package_name"].lower()
            dla_brand = dla["app_name"].lower()

            # Exact package match
            if target_pkg and target_pkg.lower() == dla_pkg:
                dla_match = dla
                break

            # Brand name match but DIFFERENT package ID -> Potential Impersonation Clone
            # Only trigger clone if developer does NOT match official developer
            if app_name_norm and (dla_brand in app_name_norm.lower() or string_similarity(dla_brand, app_name_norm) > 0.85):
                dev_matches_official = bool(dev_norm and string_similarity(dev_norm, dla.get("official_developer", "")) >= 0.50)
                if package_norm and package_norm != dla_pkg and not dev_matches_official and target_pkg.lower() != dla_pkg:
                    impersonation_detected = True
                    matched_official_dla = dla

        if impersonation_detected:
            risk_flags.append(
                f"App uses a name resembling official DLA '{matched_official_dla['app_name']}', but has package '{package_norm}' instead of official '{matched_official_dla['package_name']}'."
            )
            provenance_sources.append({
                "source_title": "RBI DLA Registry Cross-Check",
                "source_url": "https://www.rbi.org.in/Scripts/BS_NBFCList.aspx",
                "retrieved_at": verification_date,
                "evidence_type": "IDENTITY_MISMATCH"
            })
            return {
                "regulatory_status": "SUSPECTED_IMPERSONATION_CLONE",
                "status_label": "POTENTIAL IMPERSONATION OF VERIFIED DIGITAL LENDING APP",
                "severity": "CRITICAL",
                "is_authorized_lender": False,
                "identified_entity": "Unverified clone of " + matched_official_dla["app_name"],
                "official_counterpart": {
                    "official_name": matched_official_dla["app_name"],
                    "official_package": matched_official_dla["package_name"],
                    "official_developer": matched_official_dla["official_developer"],
                    "official_website": matched_official_dla["official_website"]
                },
                "confidence": "HIGH",
                "evidence_provenance": provenance_sources,
                "risk_indicators": risk_flags,
                "trust_factors": [],
                "recommendation": f"DO NOT PROCEED. This application appears to impersonate {matched_official_dla['app_name']}. Only install the official app with package ID {matched_official_dla['package_name']}."
            }

        if dla_match:
            positive_trust_factors.append(f"Package ID '{package_norm}' is documented in confirmed DLA registry.")
            positive_trust_factors.append(f"Primary regulated lender: {dla_match['primary_lender_name']} (CoR: {dla_match['primary_lender_license']}).")
            if dla_match.get("co_lenders"):
                positive_trust_factors.append(f"Disclosed co-lending partners: {', '.join(dla_match['co_lenders'])}.")

            provenance_sources.append({
                "source_title": dla_match["source"],
                "source_url": "https://www.rbi.org.in/",
                "retrieved_at": dla_match["verification_date"],
                "evidence_type": "CONFIRMED_DLA_REGISTRATION"
            })

            # Check developer match
            if dev_norm and string_similarity(dev_norm, dla_match["official_developer"]) < 0.60:
                positive_trust_factors.append(f"Developer '{dev_norm}' operates application for {dla_match['primary_lender_name']}.")

            return {
                "regulatory_status": "CONFIRMED_REGULATED_DLA",
                "status_label": "DOCUMENTED DIGITAL LENDING APP (DLA) OF REGULATED LENDER",
                "severity": "LOWER_OBSERVED_RISK",
                "is_authorized_lender": True,
                "primary_lender": dla_match["primary_lender_name"],
                "license_number": dla_match["primary_lender_license"],
                "co_lenders": dla_match.get("co_lenders", []),
                "official_developer": dla_match["official_developer"],
                "official_website": dla_match["official_website"],
                "evidence_provenance": provenance_sources,
                "trust_factors": positive_trust_factors,
                "risk_indicators": risk_flags,
                "recommendation": "App appears to have documented association with an RBI-regulated entity. Verify specific loan agreement and Key Fact Statement before borrowing."
            }

        # Check Comprehensive RBI DLA Directory (2,930 Entries)
        rbi_dla_matches = []
        if package_norm:
            rbi_dla_matches = self.rbi_pkg_index.get(package_norm) or (target_pkg and self.rbi_pkg_index.get(target_pkg.lower())) or []
        if not rbi_dla_matches and app_name_norm:
            clean_app_key = app_name_norm.lower().strip()
            rbi_dla_matches = self.rbi_brand_index.get(clean_app_key) or []
            if not rbi_dla_matches:
                first_word = clean_app_key.split()[0].replace(':', '').replace('-', '')
                if len(first_word) >= 4 and first_word in self.rbi_brand_index:
                    rbi_dla_matches = self.rbi_brand_index.get(first_word) or []

        if rbi_dla_matches:
            # Preserve all distinct lending entities in registry order using canonical corporate normalization
            distinct_lenders = []
            seen_canonical_entities = set()
            for m in rbi_dla_matches:
                lname = m.get("lender_name")
                if lname:
                    canon_key = canonical_entity_name(lname)
                    if canon_key and canon_key not in seen_canonical_entities:
                        seen_canonical_entities.add(canon_key)
                        distinct_lenders.append(lname)

            primary_entry = rbi_dla_matches[0]
            primary_lender = distinct_lenders[0] if distinct_lenders else primary_entry.get("lender_name")
            other_partners = distinct_lenders[1:] if len(distinct_lenders) > 1 else []

            lsp_name = primary_entry.get("owner_lsp_name")
            sr_no = primary_entry.get("sr_no")
            total_records_count = len(rbi_dla_matches)
            distinct_entities_count = len(distinct_lenders)

            if distinct_entities_count > 1:
                positive_trust_factors.append(
                    f"Package ID '{package_norm}' is documented across {distinct_entities_count} distinct RBI-regulated lending entities (from {total_records_count} total registry records in a Multi-Lender / LSP arrangement)."
                )
                positive_trust_factors.append(
                    f"Documented lending partners: {'; '.join(distinct_lenders)}."
                )
                recommendation = (
                    f"Application is documented under {distinct_entities_count} distinct RBI-regulated lending partners ({total_records_count} registry entries). "
                    "The specific lender funding your loan depends on your borrower agreement; always verify the Key Fact Statement (KFS) naming your specific underwriter."
                )
            else:
                positive_trust_factors.append(f"Package ID '{package_norm}' is documented in official RBI Digital Lending Apps Directory (Entry #{sr_no}).")
                positive_trust_factors.append(f"Regulated Lending Entity: {primary_lender} ({primary_entry.get('entity_type', 'NBFC')}).")
                recommendation = "Application package is documented in the official RBI Directory of Digital Lending Apps. Always verify the formal Key Fact Statement (KFS) before borrowing."

            if lsp_name and not primary_entry.get("is_self_owned"):
                positive_trust_factors.append(f"Documented LSP / Platform Owner: {lsp_name}.")
            elif primary_entry.get("is_self_owned"):
                positive_trust_factors.append("Digital lending application is self-owned and operated directly by the regulated entity.")

            if primary_entry.get("grievance_officer"):
                positive_trust_factors.append(
                    f"Designated Grievance Redressal Officer: {primary_entry['grievance_officer']} ({primary_entry.get('grievance_email') or 'Email on file'})."
                )

            provenance_sources.append({
                "source_title": primary_entry.get("source", "RBI Directory of Digital Lending Apps deployed by Regulated Entities"),
                "source_url": "https://www.rbi.org.in/",
                "retrieved_at": primary_entry.get("imported_at", verification_date),
                "evidence_type": "CONFIRMED_DLA_REGISTRATION",
                "registry_record_id": f"RBI-DLA-{sr_no}",
                "total_registry_records": total_records_count,
                "total_lender_partnerships_found": distinct_entities_count,
                "distinct_entities_count": distinct_entities_count
            })

            return {
                "regulatory_status": "CONFIRMED_REGULATED_DLA",
                "status_label": "DOCUMENTED DIGITAL LENDING APP (DLA) OF REGULATED LENDER",
                "severity": "LOWER_OBSERVED_RISK",
                "is_authorized_lender": True,
                "primary_lender": primary_lender,
                "co_lenders": other_partners,
                "documented_lending_partners": distinct_lenders,
                "total_registry_records": total_records_count,
                "distinct_entities_count": distinct_entities_count,
                "license_number": primary_entry.get("entity_type", "NBFC"),
                "official_developer": lsp_name or primary_lender,
                "official_website": primary_entry.get("lender_website") or "",
                "grievance_officer": primary_entry.get("grievance_officer"),
                "grievance_email": primary_entry.get("grievance_email"),
                "grievance_phone": primary_entry.get("grievance_phone"),
                "evidence_provenance": provenance_sources,
                "trust_factors": positive_trust_factors,
                "risk_indicators": risk_flags,
                "recommendation": recommendation
            }

        # STAGE 2B: Check if Developer is directly an RBI Regulated Lender or documented LSP
        dev_lower = dev_norm.lower() if dev_norm else ""
        for dev_key, lsp_info in DEV_LSP_MAPPINGS.items():
            if dev_key in dev_lower:
                positive_trust_factors.append(lsp_info["relationship"])
                positive_trust_factors.append(f"Primary regulated lender: {lsp_info['lender_name']} (CoR: {lsp_info['license']}).")
                provenance_sources.append({
                    "source_title": "RBI Regulated Entities Directory & DLA Disclosures",
                    "source_url": "https://www.rbi.org.in/Scripts/BS_NBFCList.aspx",
                    "retrieved_at": verification_date,
                    "evidence_type": "CONFIRMED_LSP_DLA_PARTNERSHIP"
                })
                return {
                    "regulatory_status": "CONFIRMED_REGULATED_DLA",
                    "status_label": "DOCUMENTED DIGITAL LENDING APP (DLA) OF REGULATED LENDER",
                    "severity": "LOWER_OBSERVED_RISK",
                    "is_authorized_lender": True,
                    "primary_lender": lsp_info["lender_name"],
                    "license_number": lsp_info["license"],
                    "official_developer": dev_norm,
                    "evidence_provenance": provenance_sources,
                    "trust_factors": positive_trust_factors,
                    "risk_indicators": risk_flags,
                    "recommendation": "Documented lending partnership confirmed with RBI-registered NBFC. Verify Key Fact Statement (KFS) before borrowing."
                }

        # Check direct developer name in regulated lenders
        if dev_norm:
            for lender in self.regulated_lenders:
                if string_similarity(dev_norm, lender["name"]) >= 0.70 or lender["name"].lower() in dev_norm.lower() or dev_norm.lower() in lender["name"].lower():
                    positive_trust_factors.append(f"Developer '{dev_norm}' directly matches RBI-regulated entity '{lender['name']}' (CoR: {lender['license_number']}).")
                    provenance_sources.append({
                        "source_title": "RBI Non-Banking Financial Companies Directory",
                        "source_url": lender.get("source_url", "https://www.rbi.org.in/"),
                        "retrieved_at": verification_date,
                        "evidence_type": "DIRECT_REGULATED_LENDER"
                    })
                    return {
                        "regulatory_status": "CONFIRMED_REGULATED_DLA",
                        "status_label": "DOCUMENTED DIGITAL LENDING APP (DLA) OF REGULATED LENDER",
                        "severity": "LOWER_OBSERVED_RISK",
                        "is_authorized_lender": True,
                        "primary_lender": lender["name"],
                        "license_number": lender["license_number"],
                        "official_developer": dev_norm,
                        "official_website": lender.get("official_website", ""),
                        "evidence_provenance": provenance_sources,
                        "trust_factors": positive_trust_factors,
                        "risk_indicators": risk_flags,
                        "recommendation": "Application is operated directly by an RBI-regulated lending entity."
                    }

        # ==========================================
        # STAGE 3: Cross-check Claimed Lender in Regulated Entities Directory
        # ==========================================
        lender_lookup_target = claimed_lender or app_name_norm
        matched_lender = None

        if lender_lookup_target:
            best_score = 0.0
            for lender in self.regulated_lenders:
                score = string_similarity(lender_lookup_target, lender["name"])
                if score > best_score:
                    best_score = score
                    matched_lender = lender

            if best_score < 0.70:
                matched_lender = None

        if matched_lender:
            positive_trust_factors.append(
                f"Claimed lender '{matched_lender['name']}' is a registered {matched_lender['type']} (License: {matched_lender['license_number']})."
            )
            risk_flags.append(
                f"Application '{app_name_norm}' ({package_norm or 'No package'}) is NOT documented in official DLA registry as an authorized partner of {matched_lender['name']}."
            )
            provenance_sources.append({
                "source_title": "RBI Non-Banking Financial Companies / Banks Directory",
                "source_url": matched_lender["source_url"],
                "retrieved_at": matched_lender["verification_date"],
                "evidence_type": "REGULATED_ENTITY_MATCH"
            })

            return {
                "regulatory_status": "CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED",
                "status_label": "CLAIMED LENDER IS REGISTERED, BUT APP PARTNERSHIP IS UNVERIFIED",
                "severity": "ELEVATED_RISK",
                "is_authorized_lender": False,
                "matched_lender_entity": matched_lender["name"],
                "lender_type": matched_lender["type"],
                "license_number": matched_lender["license_number"],
                "official_lender_website": matched_lender["official_website"],
                "official_grievance_contact": f"{matched_lender['grievance_email']} / {matched_lender['grievance_phone']}",
                "evidence_provenance": provenance_sources,
                "trust_factors": positive_trust_factors,
                "risk_indicators": risk_flags,
                "recommendation": f"Verify whether '{app_name_norm}' is an authorized Loan Service Provider (LSP) on the official website of {matched_lender['name']} before sharing documents or paying fees."
            }

        # ==========================================
        # STAGE 4: Mandatory Disclosures Check (RBI DLG Compliance)
        # ==========================================
        if not developer_website or developer_website.lower() in ["not listed", "unknown", "none", ""]:
            missing_mandatory_disclosures.append("Official developer website is missing.")
        if not developer_email or developer_email.lower() in ["not listed", "unknown", "none", ""]:
            missing_mandatory_disclosures.append("Official support email contact is missing.")
        if not privacy_policy or privacy_policy.lower() in ["not listed", "unknown", "none", ""]:
            missing_mandatory_disclosures.append("Public privacy policy link is missing.")

        if missing_mandatory_disclosures:
            risk_flags.extend(missing_mandatory_disclosures)

        # ==========================================
        # STAGE 5: Default UNVERIFIED / UNKNOWN Entity
        # ==========================================
        provenance_sources.append({
            "source_title": "Authoritative RBI Registry & Sachet Cross-Check",
            "source_url": "https://www.rbi.org.in/",
            "retrieved_at": verification_date,
            "evidence_type": "NO_RECORD_FOUND"
        })

        return {
            "regulatory_status": "UNVERIFIED_UNKNOWN_ENTITY",
            "status_label": "NO DOCUMENTED RBI REGISTRATION OR PARTNERSHIP FOUND",
            "severity": "HIGH_RISK" if missing_mandatory_disclosures else "ELEVATED_RISK",
            "is_authorized_lender": False,
            "identified_entity": app_name_norm or "Unknown Entity",
            "evidence_provenance": provenance_sources,
            "trust_factors": [],
            "risk_indicators": [
                "Lender entity does not appear in RBI Directory of Banks or Registered NBFCs.",
                "App is not listed in confirmed Digital Lending App disclosures."
            ] + risk_flags,
            "missing_disclosures": missing_mandatory_disclosures,
            "recommendation": "UNVERIFIED LENDER: Do NOT submit PAN, Aadhaar, bank statements, or pay upfront fees until the regulated lending entity and loan sanction letter are independently confirmed."
        }


if __name__ == "__main__":
    verifier = LenderVerifier()
    # Test 1: Verified official DLA
    res1 = verifier.verify_application("KreditBee", package_name="com.kreditbee.android", developer_name="Finnovation Tech Solutions Pvt Ltd")
    print("\n--- Test 1 (Official KreditBee) ---")
    print(f"Status: {res1['regulatory_status']} | Severity: {res1['severity']}")

    # Test 2: Impersonator
    res2 = verifier.verify_application("KreditBee Quick Loan", package_name="com.fake.kreditbee.pro")
    print("\n--- Test 2 (Fake KreditBee Clone) ---")
    print(f"Status: {res2['regulatory_status']} | Severity: {res2['severity']}")

    # Test 3: Sachet alert
    res3 = verifier.verify_application("Wonder Loan", package_name="com.wonder.loan.cash")
    print("\n--- Test 3 (Wonder Loan Sachet Alert) ---")
    print(f"Status: {res3['regulatory_status']} | Severity: {res3['severity']}")

    # Test 4: Unknown entity
    res4 = verifier.verify_application("SuperInstantCash99", package_name="com.super.cash.instant")
    print("\n--- Test 4 (Unknown App) ---")
    print(f"Status: {res4['regulatory_status']} | Severity: {res4['severity']}")

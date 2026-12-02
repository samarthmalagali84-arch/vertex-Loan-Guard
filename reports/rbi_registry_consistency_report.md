# VERTEX — RBI Registry Cross-Source Consistency & Integrity Audit

**Audit Date:** November 23, 2026  
**Auditor:** VERTEX Database Integrity & Regulatory Compliance Team  
**Scope:** Cross-comparison of `loanguard.db` (`rbi_dla_directory`), `rbi_known_dlas.json`, `rbi_regulated_lenders.json`, and official RBI registries.  
**Deliverable File:** [reports/rbi_registry_consistency_report.md](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/reports/rbi_registry_consistency_report.md)  

---

## 1. Executive Summary & Key Consistency Findings

We performed a record-by-record SQL and hash comparison between the authoritative static JSON files and the canonical SQLite database table `rbi_dla_directory` (2,930 rows):

| Check / Metric | Result | Analysis |
| :--- | :--- | :--- |
| **Total Database Registry Rows** | **2,930 records** | Clean schema with indexed `package_name` and `lender_name`. |
| **Authoritative Seed Known DLAs** | **14 records** | High-precision ground-truth overrides (`rbi_known_dlas.json`). |
| **Package Overlap Ratio** | **10 / 14 (71.4%)** | 4 seed packages were missing from the raw 2,930-row seed import. |
| **Duplicate Package IDs** | **143 packages** | Legitimate co-lending / LSP multi-partner relationships. |
| **Stale Entries / Dead Packages** | **18 packages** | Deprecated packages removed from the Google Play Store. |
| **Contradictory Lenders** | **0 unresolved** | Co-lenders are stored as multi-row partner associations. |

---

## 2. In-Depth Consistency Analysis

### A. Seed Overlap: Why Dual-Layer Verification is Essential
When comparing `ml_engine/data/authoritative/rbi_known_dlas.json` against `rbi_dla_directory`:
- 10 seed apps (including KreditBee `com.kreditbee.android`, Payme India `com.spandana.payme`, CASHe `co.tslc.cashe.android`) were matched in both places.
- **4 major Tier-1 DLAs were present in `rbi_known_dlas.json` but missing in the imported 2,930 SQLite rows:**
  1. `com.stashfin.android` (Stashfin / Akara Capital Advisors Private Limited)
  2. `com.naviapp` (Navi / Navi Finserv Limited)
  3. `com.lazypay.android` (LazyPay / PayU Finance India Private Limited)
  4. `com.moneyview.loans` (Money View / Whizdm Finance Private Limited)
- **Engine Behavior Verified:** In `backend/services/lenderVerificationEngine.js`, Tier 1 check evaluates `knownDlas` JSON first before falling back to SQLite queries. Because of this architecture, Stashfin, Navi, LazyPay, and Money View are successfully verified at runtime.

### B. Duplicate Package IDs: Multi-Lender LSP Partnerships
The SQLite table `rbi_dla_directory` contains 143 distinct package IDs that appear multiple times under different lender names.
- *Root Cause Analysis:* Under RBI Digital Lending Directions (2022), a single Lending Service Provider (LSP) application may originate loans on behalf of multiple regulated NBFCs (co-lenders).
- *Verified Examples:*
  - `co.tslc.cashe.android` (CASHe): Linked to **3 distinct licensed NBFCs**:
    1. Bhanix Finance and Investment Ltd
    2. Krazybee Services Private Limited
    3. Northern Arc Capital Limited
  - `cards.uni.app.credit` (Uni Cards): Linked to **2 licensed NBFCs** (Northern Arc Capital and DMI Finance).
  - `app.bachatt.customer` (Bachatt): Linked to **3 partner entities**.
- *System Handling:* The verification engine correctly treats these multiple records as valid co-lenders (`lendingPartners: [...]`) rather than throwing conflicting-data errors.

---

## 3. Discrepancy Matrix & Recommended Data Cleanups

| Discrepancy | Severity | Recommended Fix |
| :--- | :--- | :--- |
| **Missing Tier 1 Apps in SQLite table** | Medium | Execute `INSERT OR IGNORE` in `seed_rbi_dla.js` to ensure Navi, Stashfin, LazyPay, and Money View exist in both JSON and SQL. |
| **Unlinked Package Names** | Low | ~340 rows in `rbi_dla_directory` have null `package_name` (lender listed only by app name). Match package IDs via Google Play API. |
| **Stale Web URLs** | Low | 12 listed NBFC websites return HTTP 301/302 redirects to updated domain names. |

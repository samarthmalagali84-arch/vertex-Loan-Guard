# Feature 2: Privacy Detective Implementation Report

## Overview
Implemented the full-stack BorrowBeacon AI Privacy Detective to inspect privacy policy URLs, uploaded PDF/DOCX/image policies, and pasted text against RBI Digital Lending Directions (2025, Para 12–14) and declared Android app permissions.

## Core Modules Built
1. **SSRF-Safe Policy URL Fetcher ([ssrfSafeFetcher.js](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/backend/services/ssrfSafeFetcher.js)):**
   - Allows `http://` and `https://` URLs only; blocks `file://`, `ftp://`, embedded credentials, and non-standard ports.
   - Pre-flight DNS resolution rejects loopback (`127.0.0.0/8`, `::1`), RFC1918 private networks (`10/8`, `172.16/12`, `192.168/16`), link-local / cloud metadata (`169.254.169.254`, `fe80::/10`), CGNAT (`100.64/10`), and `.local`/`.internal` hosts.
   - Manually inspects HTTP redirects up to `3` hops, re-validating every redirect destination IP before following.
   - Enforces `12s` timeout and `3 MB` max response size; parses readable sectioned text via `cheerio`.
2. **Privacy Inspection Engine ([privacyDetectiveService.js](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/backend/services/privacyDetectiveService.js)):**
   - Evaluates personal KYC data collection, prohibited mobile resources (Contacts, Call Logs, SMS, Files/Media/Storage under RBI 2025 Para 12(i)), Camera/Mic/Location (distinguishing permissible one-time e-KYC vs continuous background tracking), third-party/affiliate sharing, ad/analytics SDK tracking (FSDK context), retention limits, consent withdrawal, and biometric storage.
   - Sentence-level negation handling separates negative assurances (`"never sell or share"`, `"does not access contacts"`) from affirmative sharing or contradictory clauses (`PRV-CONTRADICTORY-DISCLOSURE`).
   - Cross-checks policy disclosures against supplied or cached app permissions (`POLICY_CLAIMS_NO_ACCESS_CONFLICT`) while explicitly warning that declared permissions/policies do not prove runtime device access or transmission.
   - Augments deterministic findings with centralized Gemini structured inspection anchored by verbatim quote validation.
3. **API Routes ([privacyRoutes.js](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/backend/routes/privacyRoutes.js)):**
   - `POST /api/privacy/analyze` (`optionalAuth`, supports URL, multipart file upload, base64 upload, or pasted text).
   - `GET /api/privacy`, `GET /api/privacy/:id`, `GET /api/privacy/:id/report.pdf`, `DELETE /api/privacy/:id` (`requireAuth`, strict owner checks + PDF report export + secure deletion).
4. **Frontend Page ([privacy-detective/page.tsx](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/src/app/privacy-detective/page.tsx)):**
   - Multi-mode Policy URL / Paste Text / Upload PDF UI, optional app name/package/declared permissions inputs, disclosure summary cards, permission conflict table, cited privacy risk findings, and authenticated saved history.

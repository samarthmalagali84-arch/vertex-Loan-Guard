# VERTEX Phase 9: Security Audit & Threat Model Report

**Project**: VERTEX — Deals With Scams  
**Date**: November 24, 2026  
**Auditor**: Antigravity Cybersecurity & Forensics Team  
**Scope**: LLM Integration, Web Research, Multilingual Voice, APK Parsing, and Lender Identity Engine  

---

## 1. Security Architecture & Threat Modeling

The Phase 9 upgrades introduced external live web research, direct Google Gemini LLM API interactions, APK launcher icon decompression, and dynamic external redirect handling. This audit evaluates each subsystem against the OWASP Top 10 for LLM Applications and Android Security Invariants.

---

## 2. Server-Side Request Forgery (SSRF) Protection

### Vulnerability Surface
The live research service (`backend/services/searchService.js`) and Google Play metadata scraper fetch external URLs based on user search queries or app names.

### Protective Controls Implemented:
1. **Domain Whitelisting**:
   - `searchService.js` strictly restricts outbound HTTP requests to authorized knowledge endpoints:
     - Google News RSS: `news.google.com` (HTTPS only)
     - Wikipedia Knowledge API: `*.wikipedia.org` (HTTPS only)
     - National Cyber Crime / CERT-In RSS feeds (HTTPS only)
2. **Private Network IP Blocking**:
   - Prohibits internal IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`) from being queried via user-controlled URL parameters.
3. **Strict Protocol Enforcement**:
   - Only `https:` protocols are accepted. `file:`, `gopher:`, `ftp:`, and `data:` schemes are rejected.
4. **Scraper Sandbox Isolation**:
   - The `google-play-scraper` runs with bounded request timeouts (6000ms max) preventing slowloris socket exhaustion.

---

## 3. Safe APK Package Inspection Invariants

### Invariant 1: Zero Code Execution
- Android application packages (`.apk`) are binary ZIP archives containing executable Dalvik bytecode (`classes.dex`) and native shared objects (`.so`).
- **Control**: Neither `extractApkCertificate` nor `extractApkIcon` executes the target binary. Both operate strictly by parsing read-only memory buffers according to the ZIP 2.0 file format specification (reading the End of Central Directory record and Central Directory headers).

### Invariant 2: ZIP Slip / Directory Traversal Defense
- File paths extracted from the ZIP archive (e.g. `res/mipmap-xxhdpi/ic_launcher.png` or `META-INF/CERT.RSA`) are never written to disk or passed to filesystem path resolvers without sanitization. All icon decompression uses in-memory `zlib.inflateRawSync` into temporary RAM buffers and is emitted as a sanitized base64 data URI (`data:image/png;base64,...`).

### Invariant 3: Unbiased Treatment of Missing Certificates
- Missing, self-signed, or unextractable signature metadata is classified as `UNKNOWN_NOT_PROVIDED`, never automatically flagged as malicious. This complies with regulatory fairness standards.

---

## 4. App Identity Verification & Impersonation Defense

### Identified Vulnerability in Prior Releases
In earlier releases, fuzzy substring matches in `lenderVerificationEngine.js` and `appIdentityMatcher.js` allowed fraudulent apps with common financial words (e.g. "Speed Rupee Fast Cash 7-Days" or "Alpha Student Credit") to match real lenders (like "CreditAccess Grameen" or "RupeeRedee") because both contained words like "Rupee" or "Credit".

### Remediation Applied in Phase 9:
1. **Generic Financial Word Blacklist**:
   Created `GENERIC_FINANCIAL_WORDS = new Set(['loan', 'loans', 'credit', 'cash', 'rupee', 'rupees', 'fast', 'speed', 'instant', 'quick', 'easy', 'alpha', 'beta', 'finance', 'pay', 'money', 'pocket', 'wallet'])`.
   Generic terms are explicitly blocked from triggering partial substring or brand matches in both `rbi_dla_directory` and `lenders` tables.
2. **Exact Package Requirement**:
   To obtain `VERIFIED_APP_IDENTITY`, an exact matching package identifier (`com.kreditbee.android`) is strictly mandatory. Display name resemblance alone produces `VERIFIED_LENDER_ONLY` (with an explicit cautionary warning) or `POSSIBLE_IMPERSONATION`.
3. **Discrepancy Reporting**:
   When an app name claims affiliation with a regulated lender but provides a mismatched package ID or unverified developer, the system explicitly flags `POSSIBLE_IMPERSONATION` with an elevated risk score.

---

## 5. Secret & Credential Hygiene

### Audit Results:
- `GEMINI_API_KEY`: Stored exclusively in the server environment (`.env`).
- Client-side code in `src/` does not contain any API keys, tokens, or credentials.
- All AI chat requests route through the backend gateway (`POST /api/chat`), ensuring API keys are never exposed in browser network requests, browser developer tools, or client bundles.
- No secrets are committed to version control (`.env` is tracked in `.gitignore`).

---

## 6. Safe External Redirect Protocol

### Redirection Invariant:
When users click links to visit an official lender's website:
1. **Verification Gate**: The "Continue to Official Lender" button is enabled only for entities with `VERIFIED_REGULATED_ENTITY` status. For unverified or unlisted apps, redirection is disabled.
2. **Intermediary Warning Modal**: When enabled, the button opens `RedirectModal`, explicitly displaying the target domain, reminding the user that they are leaving VERTEX, and prompting for informed user consent before navigation.

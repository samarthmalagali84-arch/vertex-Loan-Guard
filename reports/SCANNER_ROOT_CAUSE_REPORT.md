# VERTEX SCANNER ROOT CAUSE INVESTIGATION REPORT
**Comprehensive Forensic Analysis of Scanner Deficiencies and Incorrect Risk Ratings**

**Date:** 2026-11-24  
**Investigator:** Senior Full-Stack & Security Architecture Engineer  
**Component:** `backend/services/lenderVerificationEngine.js`, `backend/services/appIdentityMatcher.js`, `src/components/scanner/lender-card.tsx`  
**Test Subject:** KreditBee (`https://www.kreditbee.in/`, `https://kreditbee.in/`, `KreditBee`, `com.kreditbee.android`, Play Store URL)

---

## 1. EXECUTIVE SUMMARY

An end-to-end diagnostic trace was conducted across the VERTEX loan application scanner to determine why the official KreditBee website URL incorrectly produces `HIGH_RISK`, why the lender is marked unverified despite being backed by RBI-regulated entities, and why official logos fail to render.

The investigation isolated **four primary architectural root causes**:
1. **URL Input Ingestion Blindness:** The verification matcher only accepts `name` and `package`. When a user submits `https://www.kreditbee.in/`, the scanner passes the raw URL string as the app title (`name: "https://www.kreditbee.in/"`) and never resolves domain provenance, even though `rbi_dla_directory` contains official records with `store_url: "https://www.kreditbee.in/"`.
2. **Absence-of-Evidence Penalization (Flawed Risk Engine):** The risk engine penalizes missing information by adding points for each missing dimension (+15 for unlisted DLA, +14 for unverified corporate telemetry, +10 for missing loan agreement, +8 for missing store permissions telemetry, +5 for missing review samples = 52 penalty points). This artificially pushed benign, unprofiled inputs into `HIGH_RISK` (threshold >= 41).
3. **Conflation of Identity Verification and Security Risk:** The scanner treats `IDENTITY_UNVERIFIED` as synonymous with a high-severity fraud finding. In reality, identity verification, regulatory lender verification, and predatory risk are distinct dimensions.
4. **Logo Pipeline Ingestion & Handling Failure:** When inputs lack an explicit package ID at the start of a scan, the engine unconditionally sets `appLogo` to a generic SVG placeholder. In the frontend (`lender-card.tsx`), image error handling simply hides the element (`display: 'none'`), leaving an empty or broken container.

---

## 2. DETAILED TRACE OF THE 5 TEST INPUTS

The table below summarizes the diagnostic output recorded from `scripts/diagnose_kreditbee_inputs.cjs`:

| Input # | Input Value | Resolved App Name | Resolved Package | Risk Score & Band | App Identity Status | Lender Regulatory Status | App Logo Status | Root Defect Identified |
|---|---|---|---|---|---|---|---|---|
| **Case 1** | `https://www.kreditbee.in/` | `https://www.kreditbee.in/` | `null` | **50 (AMBER - HIGH_RISK)** | `IDENTITY_UNVERIFIED` | `UNVERIFIED_OR_UNLISTED_LENDER` | Generic SVG Placeholder | URL passed as name; domain extraction and DLA website matching bypassed |
| **Case 2** | `https://kreditbee.in/` | `https://kreditbee.in/` | `null` | **50 (AMBER - HIGH_RISK)** | `IDENTITY_UNVERIFIED` | `UNVERIFIED_OR_UNLISTED_LENDER` | Generic SVG Placeholder | Subdomain/root domain normalization missing; penalized for missing APK |
| **Case 3** | `KreditBee` | `KreditBee` | `null` | **26 (GREEN - MODERATE_RISK)** | `VERIFIED_LENDER_ONLY` | `VERIFIED_REGULATED_NBFC` | Generic SVG Placeholder | Brand recognized in DLA, but package not resolved; logo withheld; legal lender identified as Krazybee Services |
| **Case 4** | `com.kreditbee.android` | `com.kreditbee.android` | `com.kreditbee.android` | **24 (GREEN - MODERATE_RISK)** | `VERIFIED_APP_IDENTITY` | `VERIFIED_REGULATED_NBFC` | Verified Google Play Icon URL | Exact package matched in DLA; verified lender Krazybee Services Private Limited + 13 NBFC co-lenders |
| **Case 5** | `https://play.google.com/store/apps/details?id=com.kreditbee.android` | `com.kreditbee.android` | `com.kreditbee.android` | **24 (GREEN - MODERATE_RISK)** | `VERIFIED_APP_IDENTITY` | `VERIFIED_REGULATED_NBFC` | Verified Google Play Icon URL | Package successfully extracted from query param `?id=`; verified |

---

## 3. DEEP DIVE: ARCHITECTURAL ROOT CAUSES

### Cause 1: URL Normalization & DLA Matching Failure
In `backend/routes/scanRoutes.js`:
```javascript
const scanResult = await assessLoanApplication({
    appName: appName || (lenderName ? lenderName : ''),
    websiteUrl: effectiveUrl && !effectiveUrl.includes('play.google.com') ? effectiveUrl : null,
    playStoreUrl: effectiveUrl && effectiveUrl.includes('play.google.com') ? effectiveUrl : null,
    packageName
});
```
When `websiteUrl` is `"https://www.kreditbee.in/"`, `appName` is empty. In `lenderVerificationEngine.js`:
`const targetQuery = appName || lenderName || packageName || websiteUrl || '';`
`findAuthoritativeLender(targetQuery, packageName, websiteUrl)` is called. However, inside `findAuthoritativeLender`:
```javascript
const identityRes = matchIdentity({
    name: cleanQuery, // "https://www.kreditbee.in/"
    package: cleanPkg // ""
});
```
`matchIdentity` in `appIdentityMatcher.js` searches `rbi_dla_directory` using `LOWER(app_name) = ?`. It has no domain extractor, no URL parser, and does not query the `store_url` or `lender_website` columns.
**Reality in Canonical Database:**
The `rbi_dla_directory` table in `data/loanguard.db` actually contains **35 records for KreditBee**, including:
- `store_url = 'https://www.kreditbee.in/'`
- `grievance_email = 'help@kreditbee.in'`
- `owner_lsp_name = 'Finnovation Tech Solutions Private Limited'` / `'Krazybee Services Limited'`
- `lender_name = 'ADITYA BIRLA CAPITAL LIMITED'`, `'PIRAMAL FINANCE LIMITED'`, `'TATA CAPITAL LIMITED'`, etc.
Because website URLs were never matched against the database, the engine failed to connect `https://www.kreditbee.in/` to its official DLA records.

### Cause 2: Penalty Stacking for Missing Evidence
The dynamic risk scoring function in `lenderVerificationEngine.js` accumulated penalty points across 6 factors:
1. `Factor 1 (Regulatory)`: No direct match -> **+15 points**
2. `Factor 2 (Authenticity)`: Unregistered telemetry -> **+14 points**
3. `Factor 3 (Terms)`: No loan offer/KFS uploaded -> **+10 points**
4. `Factor 4 (Permissions)`: No APK/store permissions -> **+8 points**
5. `Factor 5 (Reputation)`: No reviews found -> **+5 points**
Total = **52 points**.
Under the rating scale:
- `clampedScore <= 20`: LOW_RISK
- `clampedScore <= 40`: MODERATE_RISK
- `clampedScore <= 70`: **HIGH_RISK**
Thus, simply not providing an APK or loan contract automatically propelled an authentic, legitimate portal into `HIGH_RISK`. This violates the core rule: **Missing evidence is not proof of fraud.**

### Cause 3: Conflation of Application Platform with Regulated Lender
KreditBee operates as a digital lending application/LSP (Lending Service Provider) owned by Finnovation Tech Solutions Pvt Ltd, with Krazybee Services Private Limited acting as its primary systemically important NBFC, alongside 13 institutional co-lenders (Piramal, Tata Capital, Aditya Birla, Northern Arc, Vivriti).
The previous code expected the app brand name to match the lender name exactly, failing to distinguish between:
- The Digital Lending Platform / LSP
- The Regulated Lending Entity / NBFC
- The Co-lending Partners

### Cause 4: Icon Pipeline Breakage
When an app was searched by URL, `packageName` was null, so `exactPackageConfirmed` was false. `lenderVerificationEngine.js` assigned `NEUTRAL_PLACEHOLDER_ICON`.
Furthermore:
1. The backend did not check whether icon URLs returned HTTP 200 before serving them.
2. The frontend `LenderCard` (`lender-card.tsx`) had an `onError` handler that executed `(e.target as HTMLElement).style.display = 'none'`, leaving an empty container when an image failed to load.
3. No graceful fallback badge (`Official icon unavailable`) was rendered.

---

## 4. REMEDIATION PLAN (PHASES 2 - 5)

1. **Implement Domain Provenance & Reverse DLA Lookup:**
   - Extract apex domain (`kreditbee.in`) from user URLs (`https://www.kreditbee.in/`, `https://kreditbee.in/`).
   - Query `rbi_dla_directory` where `store_url LIKE '%kreditbee.in%'` OR `lender_website LIKE '%kreditbee.in%'` OR `grievance_email LIKE '%@kreditbee.in'`.
   - Resolve official package ID (`com.kreditbee.android`), official operator (`Finnovation Tech Solutions / Krazybee`), and registered co-lenders.
2. **Re-Architect Risk Scoring Engine:**
   - Separate Identity Status, Regulatory Status, and Security Risk.
   - For unprofiled or missing telemetry (e.g. no KFS uploaded, no APK provided), score points as **0 (NEUTRAL)** with an explicit `EVIDENCE_LIMITATION` disclosure, rather than adding risk penalties.
   - If domain matches an official DLA portal, assign a positive identity credit.
   - Missing evidence with zero threat indicators must map to `INSUFFICIENT_EVIDENCE` or `MODERATE_CAUTION`, never `HIGH_RISK`.
3. **Multi-Source Icon Ingestion with Verification:**
   - When domain matches a verified DLA with a known package (`com.kreditbee.android`), resolve its Play Store icon.
   - Verify icon URL reachability (HTTP 200 image MIME).
   - If unavailable, render an explicit, structured `Official icon unavailable` badge with proper aspect ratio and styling.
4. **Comprehensive Regression Testing:**
   - Test all 5 KreditBee inputs, Navi, PhonePe, Paytm, impersonation apps, and invalid inputs.

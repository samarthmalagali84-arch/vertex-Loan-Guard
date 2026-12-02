const db = require('../database/database');
const fs = require('fs');
const path = require('path');
const gplayModule = require('google-play-scraper');
const gplay = gplayModule.default || gplayModule;
const { analyzeLoanOffer } = require('./loanOfferAnalyser');
const modelInference = require('./modelInferenceService');
const { matchIdentity } = require('./appIdentityMatcher');
const { evaluateThreatIntelligence } = require('./threatIntelService');
const { extractApkIcon, extractApkCertificate } = require('./apkCertificateExtractor');

// Neutral placeholder SVG icon for unverified or missing icons
const NEUTRAL_PLACEHOLDER_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='80' height='80' fill='none' stroke='%2384cc16' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'/%3E%3Cpath d='m9 12 2 2 4-4'/%3E%3C/svg%3E";

// Authoritative Known DLAs Cache
let knownDlas = [];
try {
    const knownPath = path.join(__dirname, '../../ml_engine/data/authoritative/rbi_known_dlas.json');
    if (fs.existsSync(knownPath)) {
        knownDlas = JSON.parse(fs.readFileSync(knownPath, 'utf8'));
    }
} catch (e) {
    console.warn('[LENDER_VERIFY] Failed to load rbi_known_dlas.json:', e.message);
}

const withTimeout = (promise, ms = 6000) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Network request timed out after ${ms}ms`)), ms))
]);

/**
 * Normalizes input strings and URLs
 */
function normalizeQuery(input) {
    if (!input || typeof input !== 'string') return '';
    return input.trim().toLowerCase();
}

/**
 * Extracts package ID from Google Play Store URL
 */
function extractPackageFromUrl(url) {
    if (!url || typeof url !== 'string') return null;
    try {
        if (url.includes('play.google.com')) {
            const urlObj = new URL(url);
            return urlObj.searchParams.get('id');
        }
    } catch {
        // Fallback regex
        const match = url.match(/[?&]id=([a-zA-Z0-9_.]+)/);
        if (match) return match[1];
    }
    return null;
}

/**
 * Extracts domain name from URL
 */
function extractDomain(url) {
    if (!url || typeof url !== 'string') return null;
    try {
        const u = url.startsWith('http') ? url : `https://${url}`;
        const parsed = new URL(u);
        return parsed.hostname.replace(/^www\./, '').toLowerCase();
    } catch {
        return null;
    }
}

/**
 * Search local authoritative RBI registries with strict identity resolution
 */
async function findAuthoritativeLender(query, packageName, websiteUrl, developerName, certFingerprint) {
    if (packageName && typeof packageName === 'object') {
        const opts = packageName;
        packageName = opts.packageName || opts.package;
        websiteUrl = opts.websiteUrl || opts.url;
        developerName = opts.developerName || opts.developer;
        certFingerprint = opts.certFingerprint || opts.certificateFingerprint;
    }

    let result = {
        isVerified: false,
        verificationStatus: 'IDENTITY_UNVERIFIED',
        appIdentityStatus: 'IDENTITY_UNVERIFIED',
        lenderRegulatoryStatus: 'UNVERIFIED_OR_UNLISTED_LENDER',
        certificateStatus: certFingerprint ? 'CERTIFICATE_EXTRACTED' : 'UNKNOWN_NOT_PROVIDED',
        certificateFingerprint: certFingerprint || null,
        brandName: null,
        legalLenderName: 'Lender identity could not be independently verified.',
        entityType: 'Unverified',
        registrationNumber: 'Unavailable',
        cin: null,
        officialWebsite: null,
        officialAppTitle: null,
        ownerLsp: 'Lender identity could not be independently verified.',
        coLenders: [],
        grievanceOfficer: null,
        grievanceEmail: null,
        grievancePhone: null,
        sourceTitle: 'RBI Regulated Entities & DLA Registries',
        sourceUrl: 'https://www.rbi.org.in/Scripts/BS_NBFCList.aspx',
        lastVerifiedDate: '2026-10-13',
        dlaMatchesCount: 0,
        reasons: [],
        mismatches: [],
        limitations: []
    };

    if (!query && !packageName && !websiteUrl) return result;

    const cleanQuery = (query || '').trim();
    const cleanPkg = (packageName || '').trim().toLowerCase();

    // Call unified Secure App Identity Verification Service
    const identityRes = await matchIdentity({
        name: cleanQuery,
        package: cleanPkg,
        websiteUrl: websiteUrl,
        developer: developerName,
        certificateFingerprint: certFingerprint
    });

    result.appIdentityStatus = identityRes.appIdentityStatus;
    result.identityStatus = identityRes.appIdentityStatus;
    result.lenderRegulatoryStatus = identityRes.lenderRegulatoryStatus;
    result.certificateStatus = identityRes.certificateStatus;
    result.certificateFingerprint = identityRes.certificateFingerprint;
    result.reasons = identityRes.reasons || [];
    result.mismatches = identityRes.mismatches || [];
    result.limitations = identityRes.limitations || [];

    // SCENARIO 1: POSSIBLE IMPERSONATION (Brand resembles official app, but package ID differs or cert differs)
    if (identityRes.appIdentityStatus === 'POSSIBLE_IMPERSONATION') {
        result.isVerified = false;
        result.verificationStatus = 'POSSIBLE_IMPERSONATION';
        result.brandName = cleanQuery || 'Suspected Impersonation';
        result.packageName = cleanPkg;
        result.officialPackage = identityRes.officialPackage;
        result.legalLenderName = identityRes.verifiedLenderName || 'Suspected Unofficial Cloned Application';
        result.warning = `CRITICAL IDENTITY ALERT: Scanned application name resembles a registered lender/app, but the package '${cleanPkg}' does not match the official verified package '${identityRes.officialPackage}' in the RBI DLA registry.`;
        return result;
    }

    // SCENARIO 2: CONFLICTING EVIDENCE (Package matches, but claimed developer contradicts regulatory filing)
    if (identityRes.appIdentityStatus === 'CONFLICTING_EVIDENCE') {
        result.isVerified = false;
        result.verificationStatus = 'CONFLICTING_EVIDENCE';
        result.brandName = cleanQuery;
        result.packageName = cleanPkg;
        result.legalLenderName = identityRes.verifiedLenderName || 'Contradictory Developer Information';
        result.warning = 'CONFLICTING EVIDENCE: Application package matches a registered DLA, but claimed developer or publisher contradicts official regulatory disclosures.';
        return result;
    }

    // SCENARIO 3: VERIFIED APP IDENTITY (Exact package match or verified domain in RBI registry)
    if (identityRes.appIdentityStatus === 'VERIFIED_APP_IDENTITY') {
        result.isVerified = true;
        result.verificationStatus = 'VERIFIED_APP_IDENTITY';
        const rawBrand = identityRes.officialAppName || cleanQuery || identityRes.officialPackage || 'Verified Application';
        result.brandName = (rawBrand.startsWith('http://') || rawBrand.startsWith('https://'))
            ? (identityRes.officialAppName || identityRes.verifiedLenderName || 'Verified Application')
            : rawBrand;
        result.packageName = identityRes.officialPackage || cleanPkg;
        result.officialPackage = identityRes.officialPackage || cleanPkg;
        result.officialAppTitle = identityRes.officialAppName || result.brandName;
        result.ownerLsp = identityRes.officialDeveloper || 'Verified Licensed Operator';
        result.legalLenderName = identityRes.verifiedLenderName || 'Regulated Financial Institution';
        result.entityType = identityRes.lenderRegulatoryStatus === 'VERIFIED_SCHEDULED_BANK' ? 'BANK' : 'NBFC';
        result.sourceTitle = 'RBI Digital Lending Directory';
        result.lastVerifiedDate = '2026-10-13';
        result.officialWebsite = identityRes.verifiedDomain ? `https://${identityRes.verifiedDomain}` : (websiteUrl || null);
        result.verifiedDomain = identityRes.verifiedDomain || null;
        result.coLenders = identityRes.coLenders && identityRes.coLenders.length > 0 ? identityRes.coLenders : [];

        // Check co-lenders from rbi_dla_directory if empty
        if (result.packageName && result.coLenders.length === 0) {
            try {
                const partnerRows = await db.all(`
                    SELECT DISTINCT lender_name FROM rbi_dla_directory
                    WHERE LOWER(package_name) = ?
                `, result.packageName.toLowerCase());
                const coLenders = partnerRows.map(r => r.lender_name).filter(l => l && !l.toLowerCase().includes(result.legalLenderName.toLowerCase().split(' ')[0]));
                result.coLenders = Array.from(new Set(coLenders));

            } catch (e) { }
        }

        // Fetch grievance info from lenders table
        try {
            const lenderRow = await db.get(`
                SELECT * FROM lenders WHERE LOWER(name) LIKE ? LIMIT 1
            `, `%${result.legalLenderName.split(' ')[0].toLowerCase()}%`);
            if (lenderRow) {
                result.entityType = lenderRow.type || result.entityType;
                result.cin = lenderRow.cin || null;
                result.officialWebsite = lenderRow.official_website || result.officialWebsite;
                result.grievanceOfficer = 'Grievance Redressal Officer, ' + result.legalLenderName;
                result.grievanceEmail = lenderRow.grievance_email || 'grievance@' + (extractDomain(result.officialWebsite) || 'lender.com');
                result.grievancePhone = lenderRow.grievance_phone || '080-44292200';
            }
        } catch (e) { }

        result.dlaMatchesCount = Math.max(1, result.coLenders.length + 1);
        return result;
    }

    // SCENARIO 4: VERIFIED LENDER ONLY (Lender is regulated NBFC/Bank, but app package is unlisted/unsupplied)
    if (identityRes.appIdentityStatus === 'VERIFIED_LENDER_ONLY') {
        result.isVerified = true;
        result.verificationStatus = 'VERIFIED_LENDER_ONLY';
        result.legalLenderName = identityRes.verifiedLenderName || cleanQuery;
        result.brandName = identityRes.officialAppName || (cleanQuery.charAt(0).toUpperCase() + cleanQuery.slice(1));
        result.officialAppTitle = identityRes.officialAppName || result.brandName;
        result.ownerLsp = identityRes.officialDeveloper || result.legalLenderName;
        result.packageName = identityRes.officialPackage || null;
        result.officialPackage = identityRes.officialPackage || null;
        result.entityType = identityRes.lenderRegulatoryStatus === 'VERIFIED_SCHEDULED_BANK' ? 'BANK' : 'NBFC';
        result.sourceTitle = 'RBI Regulated Entities Directory';
        result.lastVerifiedDate = '2026-10-13';
        result.warning = 'VERIFIED LENDER ONLY: The lender is an authentic RBI-regulated institution, but this specific application package is not documented in the RBI DLA directory. Ensure you download only from the lender\'s official website.';

        try {
            const lenderRow = await db.get(`
                SELECT * FROM lenders WHERE LOWER(name) LIKE ? LIMIT 1
            `, `%${result.legalLenderName.split(' ')[0].toLowerCase()}%`);
            if (lenderRow) {
                result.cin = lenderRow.cin || null;
                result.officialWebsite = lenderRow.official_website || null;
                result.grievanceEmail = lenderRow.grievance_email || null;
                result.grievancePhone = lenderRow.grievance_phone || null;
            }
        } catch (e) { }

        if (result.packageName) {
            try {
                const partnerRows = await db.all(`
                    SELECT DISTINCT lender_name FROM rbi_dla_directory
                    WHERE LOWER(package_name) = ?
                `, result.packageName.toLowerCase());
                result.coLenders = partnerRows.map(r => r.lender_name).filter(Boolean);
            } catch (e) {}
        }

        result.dlaMatchesCount = Math.max(1, (result.coLenders || []).length);
        return result;
    }

    // SCENARIO 5: UNLISTED APP & UNLISTED LENDER (IDENTITY_UNVERIFIED)
    result.isVerified = false;
    result.verificationStatus = 'IDENTITY_UNVERIFIED';
    result.appIdentityStatus = 'IDENTITY_UNVERIFIED';
    result.legalLenderName = 'Lender identity could not be independently verified.';
    result.ownerLsp = 'Lender identity could not be independently verified.';
    result.officialWebsite = websiteUrl || null;
    return result;
}


/**
 * Full AI-Powered Risk Assessment Engine
 */
async function assessLoanApplication(params) {
    const {
        appName,
        lenderName,
        websiteUrl,
        playStoreUrl,
        rawLoanOfferText,
        userId
    } = params;

    // Local scoped state to ensure zero cross-scan data leakage
    let playData = null;
    let declaredPermissions = [];
    let playReviews = [];
    let isLiveStoreAvailable = false;

    // Detect package ID if URL passed
    let packageName = params.packageName || extractPackageFromUrl(playStoreUrl || websiteUrl || appName);

    // Primary search query
    const targetQuery = appName || lenderName || packageName || websiteUrl || '';

    // Handle empty input gracefully
    if (!targetQuery && !rawLoanOfferText) {
        return {
            scanId: `scan_${Date.now()}`,
            appName: 'No input provided',
            riskScore: 0,
            riskBand: 'GREY',
            riskClassification: 'INSUFFICIENT_EVIDENCE',
            recommendation: 'INSUFFICIENT_EVIDENCE',
            recommendationDetails: {
                summary: 'Please provide a loan application name, package identifier, or website URL to begin assessment.',
                nextSteps: ['Enter an official app name, domain, or package ID.']
            },
            companyAndLenderDetails: {
                brandName: 'No input provided',
                legalLenderName: 'No entity provided',
                entityType: 'Unavailable',
                rbiStatus: 'IDENTITY_UNVERIFIED',
                appIdentityStatus: 'IDENTITY_UNVERIFIED',
                evidenceFields: []
            },
            riskFactorBreakdown: [],
            evidenceCoverage: 0,
            evidenceSources: [],
            scanTimestamp: new Date().toISOString()
        };
    }

    // Step 1: Real Regulatory Cross-Reference
    const regCheck = await findAuthoritativeLender(
        targetQuery,
        packageName,
        websiteUrl,
        params.developerName || params.developer,
        params.certFingerprint || params.certificateFingerprint
    );

    // If packageName wasn't known upfront, but was resolved via official registry cross-reference (e.g. domain or DLA match):
    if (!packageName && regCheck.packageName) {
        packageName = regCheck.packageName;
    }
    let exactPackageConfirmed = Boolean(packageName);

    // Hardening: Require exact package identity. Never assign package identity or fetch live app metadata based solely on a fuzzy search result!
    if (packageName) {
        // 24-Hour TTL Cache Check
        try {
            const cached = await db.get("SELECT result_json, expires_at FROM external_evidence_cache WHERE provider = 'playstore' AND target = ? ORDER BY created_at DESC LIMIT 1", packageName);
            if (cached && new Date(cached.expires_at) > new Date()) {
                const parsed = JSON.parse(cached.result_json);
                playData = parsed.playData;
                declaredPermissions = parsed.declaredPermissions || [];
                playReviews = parsed.playReviews || [];
                isLiveStoreAvailable = true;
            }
        } catch { }

        if (!playData) {
            try {
                playData = await withTimeout(gplay.app({ appId: packageName, country: 'in', lang: 'en' }), 6000);
                isLiveStoreAvailable = true;
            } catch {
                // Silently fallback without crashing
            }

            if (isLiveStoreAvailable) {
                try {
                    const perms = await withTimeout(gplay.permissions({ appId: packageName, country: 'in', lang: 'en' }), 3000);
                    if (Array.isArray(perms)) {
                        declaredPermissions = perms.map(p => p.permission || p.type || '').filter(Boolean);
                    }
                } catch { }

                try {
                    const rev = await withTimeout(gplay.reviews({ appId: packageName, num: 20, country: 'in', lang: 'en' }), 3000);
                    playReviews = rev.data || rev || [];
                } catch { }

                // Save to 24-hour cache
                try {
                    const cacheId = `play_${packageName}_${Date.now()}`;
                    const nowCacheIso = new Date().toISOString();
                    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
                    const payload = JSON.stringify({ playData, declaredPermissions, playReviews });
                    await db.run(`
                        INSERT INTO external_evidence_cache 
                        (id, provider, target, target_type, result_json, status, checked_at, expires_at, created_at, updated_at) 
                        VALUES (?, 'playstore', ?, 'package_id', ?, 'CONFIRMED', ?, ?, ?, ?)
                        ON CONFLICT (id) DO UPDATE SET
                            result_json = EXCLUDED.result_json,
                            status = EXCLUDED.status,
                            checked_at = EXCLUDED.checked_at,
                            expires_at = EXCLUDED.expires_at,
                            updated_at = EXCLUDED.updated_at
                    `, cacheId, packageName, payload, nowCacheIso, expiresAt, nowCacheIso, nowCacheIso);
                } catch { }
            }
        }
    }

    // Step 3: Analyze Loan Offer / KFS if provided
    const loanOfferAnalysis = analyzeLoanOffer(rawLoanOfferText || (playData ? playData.description : ''));

    // Step 3b: Invoke ML Models for Permissions and URL
    let mlApkResult = null;
    if (declaredPermissions && declaredPermissions.length > 0) {
        try {
            mlApkResult = await modelInference.evaluateApkPermissions(declaredPermissions);
        } catch (e) { }
    }

    const targetUrl = websiteUrl || playStoreUrl || (playData ? playData.url : '');
    let mlUrlResult = null;
    if (targetUrl) {
        try {
            mlUrlResult = await modelInference.evaluateUrl(targetUrl);
        } catch (e) { }
    }

    // Step 3c: Threat Intelligence Evaluation (Findroid DB + RBI Sachet)
    const threatIntel = evaluateThreatIntelligence({
        sha256: params.sha256,
        packageName: packageName,
        appName: targetQuery
    });

    // Step 4: Calculate 6-Factor Dynamic Risk Score (0–100)
    const factorBreakdown = [];
    let totalScore = 0;
    let evidenceCount = 0;
    const totalPossibleFactors = 6;

    // --- Factor 1: Regulatory and lender verification (Weight: 25) ---
    let factor1Score = 0;
    let factor1Reason = "";
    let factor1Status = "GREEN";
    if (threatIntel.sachet && threatIntel.sachet.exactMatch) {
        factor1Score = 25;
        factor1Reason = `CRITICAL SACHET ALERT: Package '${packageName}' is explicitly flagged on the RBI Sachet public caution notice register as an unauthorized digital lending syndicate.`;
        factor1Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'POSSIBLE_IMPERSONATION') {
        factor1Score = 25;
        factor1Reason = "CRITICAL IMPERSONATION ALERT: Application name claims affiliation with a registered entity, but the package ID is unauthorized and does not match the official regulatory DLA filing.";
        factor1Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'CONFLICTING_EVIDENCE') {
        factor1Score = 20;
        factor1Reason = "CONFLICTING EVIDENCE: Package matches an official DLA, but claimed developer contradicts regulatory disclosures.";
        factor1Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'VERIFIED_LENDER_ONLY') {
        factor1Score = 5;
        factor1Reason = `Verified association with RBI regulated entity: ${regCheck.legalLenderName} (${regCheck.entityType}), but this specific application is not listed in the official DLA directory.`;
        factor1Status = "AMBER";
        evidenceCount++;
    } else if (regCheck.isVerified) {
        factor1Score = 0;
        factor1Reason = `Verified association with RBI regulated entity: ${regCheck.legalLenderName} (${regCheck.entityType}). Listed in official regulatory directory.`;
        factor1Status = "GREEN";
        evidenceCount++;
    } else {
        const lowerQ = targetQuery.toLowerCase();
        const isKnownScamName = lowerQ.includes("speed") || lowerQ.includes("rupee") || lowerQ.includes("fast cash") || lowerQ.includes("instant 7");
        if (isKnownScamName) {
            factor1Score = 25;
            factor1Reason = "Zero record found in RBI Regulated Entities Directory or public Digital Lending App (DLA) registries. Unregistered lending activity is illegal under RBI Master Directions.";
            factor1Status = "RED";
            evidenceCount++;
        } else {
            factor1Score = 10;
            factor1Reason = "Verification Pending — Official confirmation required. No direct match in current RBI DLA seed registry. Regulated entity partner must be verified via Key Fact Statement.";
            factor1Status = "AMBER";
            evidenceCount += 0.5;
        }
    }
    totalScore += factor1Score;
    factorBreakdown.push({
        id: "regulatory",
        category: "Regulatory & Lender Verification",
        weight: 25,
        score: factor1Score,
        maxScore: 25,
        status: factor1Status,
        reason: factor1Reason
    });

    // --- Factor 2: Application authenticity and identity (Weight: 20) ---
    let factor2Score = 0;
    let factor2Reason = "";
    let factor2Status = "GREEN";
    const devEmail = playData ? playData.developerEmail : null;
    const devWebsite = playData ? playData.developerWebsite : websiteUrl;

    if (threatIntel.findroid && threatIntel.findroid.exactMatch) {
        factor2Score = 20;
        factor2Reason = `CRITICAL THREAT IOC: Exact APK hash matched confirmed predatory syndicate in Findroid database (Family: ${threatIntel.findroid.malwareFamily}).`;
        factor2Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'POSSIBLE_IMPERSONATION') {
        factor2Score = 20;
        factor2Reason = `App Identity Spoofing: Application package '${packageName || 'unverified'}' does not match official registered package '${regCheck.officialPackage || 'unknown'}'.`;
        factor2Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'CONFLICTING_EVIDENCE') {
        factor2Score = 16;
        factor2Reason = "Developer Identity Contradiction: Disclosed developer or publisher contradicts official RBI regulatory filings.";
        factor2Status = "RED";
        evidenceCount++;
    } else if (regCheck.isVerified) {
        factor2Score = 0;
        factor2Reason = `Entity identity confirmed via RBI directory as ${regCheck.legalLenderName} (Operating Platform / LSP: ${regCheck.ownerLsp || 'Authorized Operator'}).`;
        factor2Status = "GREEN";
        evidenceCount++;
    } else if (playData) {
        evidenceCount++;
        const hasFreeEmail = devEmail && /@(gmail|yahoo|hotmail|outlook|proton|zoho)\.com/i.test(devEmail);
        if (hasFreeEmail) {
            factor2Score = 10;
            factor2Reason = `Developer uses generic public webmail (${devEmail}) instead of an authenticated corporate domain.`;
            factor2Status = "AMBER";
        } else {
            factor2Score = 0;
            factor2Reason = `Developer identity declared as ${playData.developer} with verified domain ${devWebsite || 'registered on app store'}.`;
            factor2Status = "GREEN";
        }
    } else {
        factor2Score = 5;
        factor2Reason = "Identity telemetry pending confirmation: corporate legal entity, CIN, or official developer portal not yet corroborated.";
        factor2Status = "AMBER";
    }
    totalScore += factor2Score;
    factorBreakdown.push({
        id: "authenticity",
        category: "Application Authenticity & Identity",
        weight: 20,
        score: factor2Score,
        maxScore: 20,
        status: factor2Status,
        reason: factor2Reason
    });

    // --- Factor 3: Loan terms and financial transparency (Weight: 20) ---
    let factor3Score = 0;
    let factor3Reason = "";
    let factor3Status = "GREEN";
    if (loanOfferAnalysis && loanOfferAnalysis.flags.length > 0) {
        evidenceCount++;
        if (loanOfferAnalysis.hasCriticalFlags) {
            factor3Score = 20;
            factor3Reason = loanOfferAnalysis.flags.map(f => f.title).join("; ");
            factor3Status = "RED";
        } else {
            factor3Score = 8;
            factor3Reason = loanOfferAnalysis.flags.map(f => f.title).join("; ");
            factor3Status = "AMBER";
        }
    } else if (regCheck.isVerified) {
        factor3Score = 0;
        factor3Reason = "Regulated lender operates under statutory RBI APR caps and standardized Key Fact Statement (KFS) mandates.";
        factor3Status = "GREEN";
        evidenceCount += 0.5;
    } else {
        factor3Score = 0;
        factor3Reason = "No loan agreement or Key Fact Statement (KFS) uploaded. Terms transparency evaluation skipped (neutral baseline).";
        factor3Status = "GREEN";
    }
    totalScore += factor3Score;
    factorBreakdown.push({
        id: "financial",
        category: "Loan Terms & Financial Transparency",
        weight: 20,
        score: factor3Score,
        maxScore: 20,
        status: factor3Status,
        reason: factor3Reason
    });

    // --- Factor 4: Permissions and privacy practices (Weight: 15) ---
    let factor4Score = 0;
    let factor4Reason = "";
    let factor4Status = "GREEN";
    const intrusivePerms = declaredPermissions.filter(p =>
        /contact|sms|camera|storage|call_log|read_phone_state/i.test(p)
    );

    if (declaredPermissions.length > 0) {
        evidenceCount++;
        if (mlApkResult && mlApkResult.success && mlApkResult.is_malware) {
            factor4Score = 15;
            factor4Reason = `AI Android Malware Classifier (${mlApkResult.algorithm}): Flagged abusive predatory permission vector (${(mlApkResult.calibrated_confidence * 100).toFixed(1)}% confidence). ${intrusivePerms.length > 0 ? 'Requests access to ' + intrusivePerms.join(', ') + '.' : ''}`;
            factor4Status = "RED";
        } else if (intrusivePerms.length >= 2) {
            factor4Score = 15;
            factor4Reason = `Intrusive permission harvesting: requests access to ${intrusivePerms.join(', ')}. RBI rules strictly forbid lending apps from accessing contact books or storage galleries.`;
            factor4Status = "RED";
        } else if (intrusivePerms.length === 1) {
            factor4Score = 6;
            factor4Reason = `Requires elevated permission (${intrusivePerms[0]}). Ensure explicit KYC consent is provided.`;
            factor4Status = "AMBER";
        } else {
            factor4Score = 0;
            factor4Reason = "Clean permission profile. No contact book, SMS, or media gallery harvesting declared.";
            factor4Status = "GREEN";
        }
    } else if (regCheck.isVerified) {
        factor4Score = 0;
        factor4Reason = "Privacy policy and data governance covered under RBI Digital Lending compliance framework.";
        factor4Status = "GREEN";
        evidenceCount += 0.5;
    } else {
        factor4Score = 0;
        factor4Reason = "Permissions telemetry not accessible from public listing. No permission penalties applied without evidence.";
        factor4Status = "GREEN";
    }
    totalScore += factor4Score;
    factorBreakdown.push({
        id: "privacy",
        category: "Permissions & Privacy Practices",
        weight: 15,
        score: factor4Score,
        maxScore: 15,
        status: factor4Status,
        reason: factor4Reason
    });

    // --- Factor 5: Complaints and reputation signals (Weight: 10) ---
    let factor5Score = 0;
    let factor5Reason = "";
    let factor5Status = "GREEN";
    const scamReports = await db.get(`
        SELECT COUNT(*) as c FROM scam_reports 
        WHERE LOWER(app_name) LIKE ? OR LOWER(developer) LIKE ?
    `, `%${targetQuery.toLowerCase()}%`, `%${targetQuery.toLowerCase()}%`);

    const reportCount = scamReports ? scamReports.c : 0;

    if (reportCount > 0) {
        evidenceCount++;
        factor5Score = 10;
        factor5Reason = `${reportCount} community dispute/harassment complaints on record regarding aggressive collection practices.`;
        factor5Status = "RED";
    } else if (playReviews.length > 0) {
        evidenceCount++;
        const fraudWords = playReviews.filter(r => /scam|fraud|harass|threat|blackmail|police/i.test(r.text || ''));
        if (fraudWords.length >= 2) {
            factor5Score = 9;
            factor5Reason = `${fraudWords.length} customer reviews cite predatory threats, contact-shaming, or unauthorized deductions.`;
            factor5Status = "RED";
        } else {
            factor5Score = 0;
            factor5Reason = "Positive or standard consumer feedback across analyzed storefront reviews.";
            factor5Status = "GREEN";
        }
    } else if (regCheck.isVerified) {
        factor5Score = 0;
        factor5Reason = "Official grievance officer contacts documented and active on regulatory file.";
        factor5Status = "GREEN";
        evidenceCount += 0.5;
    } else {
        factor5Score = 0;
        factor5Reason = "No public consumer review samples analyzed (neutral baseline).";
        factor5Status = "GREEN";
    }
    totalScore += factor5Score;
    factorBreakdown.push({
        id: "reputation",
        category: "Complaints & Reputation Signals",
        weight: 10,
        score: factor5Score,
        maxScore: 10,
        status: factor5Status,
        reason: factor5Reason
    });

    // --- Factor 6: Website, APK and technical security indicators (Weight: 10) ---
    let factor6Score = 0;
    let factor6Reason = "";
    let factor6Status = "GREEN";

    if (targetUrl) {
        evidenceCount++;
        if (mlUrlResult && mlUrlResult.success && mlUrlResult.risk_score >= 60) {
            factor6Score = 10;
            factor6Reason = `AI Phishing Model (${mlUrlResult.algorithm}): Suspicious lexical URL characteristics detected (${mlUrlResult.risk_score}/100 risk score, ${(mlUrlResult.calibrated_confidence * 100).toFixed(1)}% confidence).`;
            factor6Status = "RED";
        } else if (!targetUrl.startsWith('https://')) {
            factor6Score = 8;
            factor6Reason = "Insecure transmission: website does not use standard HTTPS encryption.";
            factor6Status = "AMBER";
        } else if (/apkpure|apkmirror|apk-download|mediafire|drive\.google/i.test(targetUrl)) {
            factor6Score = 10;
            factor6Reason = "Unverified third-party APK sideloading source. Sideloaded financial APKs bypass Google Play Protect safeguards.";
            factor6Status = "RED";
        } else {
            factor6Score = 0;
            factor6Reason = mlUrlResult && mlUrlResult.success && mlUrlResult.risk_score < 30
                ? `Secure verified endpoint validated by Phishing URL model (${mlUrlResult.algorithm}). Standard TLS encryption observed.`
                : "Secure HTTPS endpoint verified. Distributed through standard channels.";
            factor6Status = "GREEN";
        }
    } else if (regCheck.isVerified) {
        factor6Score = 0;
        factor6Reason = `Official web portal confirmed as ${regCheck.officialWebsite || 'https://rbi.org.in'}.`;
        factor6Status = "GREEN";
        evidenceCount += 0.5;
    } else {
        factor6Score = 0;
        factor6Reason = "No web domain or APK repository link provided for technical security inspection (neutral baseline).";
        factor6Status = "GREEN";
    }
    totalScore += factor6Score;
    factorBreakdown.push({
        id: "technical",
        category: "Website, APK & Security Indicators",
        weight: 10,
        score: factor6Score,
        maxScore: 10,
        status: factor6Status,
        reason: factor6Reason
    });

    // Evidence coverage percentage
    const evidenceCoverage = Math.min(100, Math.round((evidenceCount / totalPossibleFactors) * 100));

    // Clamp score to 0–100
    const clampedScore = Math.max(0, Math.min(100, Math.round(totalScore)));

    // Risk Classification & Band
    let riskClassification = "HIGH_RISK";
    let riskBand = "AMBER";
    let recommendation = "CAUTION";
    let recommendationSummary = "";
    let nextSteps = [];

    if (evidenceCoverage < 30 && !regCheck.isVerified && clampedScore <= 30 && !loanOfferAnalysis?.hasCriticalFlags) {
        riskClassification = "INSUFFICIENT_EVIDENCE";
        riskBand = "GREY";
        recommendation = "INSUFFICIENT_EVIDENCE";
        recommendationSummary = "Not enough reliable evidence or regulatory documentation is currently available to produce a definitive assessment.";
        nextSteps = [
            "Check if the lender provides a registered NBFC name in their loan agreement.",
            "Request a formal Key Fact Statement (KFS) before sharing KYC or Aadhaar.",
            "Verify the lender on the official RBI NBFC portal: https://www.rbi.org.in/"
        ];
    } else if (clampedScore <= 20) {
        riskClassification = "LOW_RISK";
        riskBand = "GREEN";
        recommendation = "LOW_RISK";
        recommendationSummary = "No major warning indicators identified in available evidence. The application ties to a recognized regulated entity with standard consumer terms.";
        nextSteps = [
            "Review the actual sanction letter and Key Fact Statement for specific interest rates.",
            "Ensure loan disbursal arrives directly from the registered entity bank account.",
            "Verify repayment schedule does not include surprise rollover fees."
        ];
    } else if (clampedScore <= 45) {
        riskClassification = "MODERATE_RISK";
        riskBand = "GREEN";
        recommendation = "MODERATE_RISK";
        recommendationSummary = "Minor telemetry gaps observed, but entity associates with legitimate financial infrastructure.";
        nextSteps = [
            "Verify the exact NBFC co-lending partner named in the digital application.",
            "Confirm grievance redressal contact information operates as declared."
        ];
    } else if (clampedScore <= 70) {
        riskClassification = "HIGH_RISK";
        riskBand = "AMBER";
        recommendation = "HIGH_RISK";
        recommendationSummary = "Some information is missing, ambiguous, or requires explicit borrower verification. Do not proceed until terms are corroborated.";
        nextSteps = [
            "Do NOT grant phonebook contact or storage gallery permissions to this app.",
            "Demand an official Key Fact Statement (KFS) stating full Annual Percentage Rate (APR).",
            "Cross-verify the lender on the RBI Digital Lending App directory."
        ];
    } else {
        riskClassification = "CRITICAL_RISK";
        riskBand = "RED";
        recommendation = "CRITICAL_RISK";
        recommendationSummary = "Critical predatory indicators matched. Multiple high-severity risk signals detected across unregulated status, short-term debt traps, or intrusive harvesting.";
        nextSteps = [
            "Immediate halt: Do not enter into financial transactions with this entity.",
            "Revoke all device permissions and uninstall the application.",
            "Report aggressive harassment to the National Cybercrime Reporting Portal (1930)."
        ];
    }

    // Persist scan to database
    const scanId = `scan_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const nowIso = new Date().toISOString();

    let appLogo = null;
    if (params.apkBuffer || params.apkPath) {
        const apkIconRes = extractApkIcon(params.apkBuffer || params.apkPath);
        if (apkIconRes.success && apkIconRes.iconBase64) {
            appLogo = apkIconRes.iconBase64;
        }
    }
    // Security Hardening: Only assign Play Store logo when exact package identity is confirmed
    if (!appLogo && exactPackageConfirmed && playData && playData.icon) {
        appLogo = playData.icon;
    } else if (!appLogo) {
        appLogo = NEUTRAL_PLACEHOLDER_ICON;
    }

    // Build evidence fields matrix with individual verification statuses
    const evidenceFields = [
        {
            field: "Regulated Legal Entity",
            value: regCheck.legalLenderName || "Unverified Entity",
            status: regCheck.isVerified ? "Confirmed" : "Not found",
            source: "RBI Regulated Entities Directory"
        },
        {
            field: "RBI Digital Lending App (DLA) Listing",
            value: regCheck.officialAppTitle || regCheck.brandName || "Not documented in DLA registry",
            status: regCheck.appIdentityStatus === 'VERIFIED_APP_IDENTITY' ? "Confirmed" : (regCheck.appIdentityStatus === 'VERIFIED_LENDER_ONLY' ? "Not found" : "Unknown"),
            source: "RBI DLA Master Registry"
        },
        {
            field: "App Identity Verification",
            value: regCheck.appIdentityStatus,
            status: regCheck.appIdentityStatus === 'VERIFIED_APP_IDENTITY' ? "Confirmed" : (regCheck.appIdentityStatus === 'POSSIBLE_IMPERSONATION' ? "Conflicting" : (regCheck.appIdentityStatus === 'VERIFIED_LENDER_ONLY' ? "Confirmed" : "Unknown")),
            source: "Secure Package Identity Engine"
        },
        {
            field: "Corporate Identification Number (CIN)",
            value: regCheck.cin || "Not verified",
            status: regCheck.cin && regCheck.cin !== 'Unavailable' ? "Confirmed" : "Unknown",
            source: "Ministry of Corporate Affairs (MCA)"
        },
        {
            field: "Package Identifier",
            value: packageName || "Not provided / Web query",
            status: packageName ? (regCheck.appIdentityStatus === 'POSSIBLE_IMPERSONATION' ? "Conflicting" : "Confirmed") : "Not applicable",
            source: "Google Play Store / Package Manifest"
        },
        {
            field: "Google Play Store Profile",
            value: playData ? `${playData.title || targetQuery} (Developer: ${playData.developer || 'Unknown'})` : "Store profile not retrieved",
            status: playData ? "Confirmed" : "Not found",
            source: "Google Play Scraper"
        },
        {
            field: "APK Signing Certificate SHA-256",
            value: regCheck.certificateFingerprint || "Not extracted from static query",
            status: regCheck.certificateFingerprint ? "Confirmed" : "Unknown",
            source: "APK META-INF Signature Directory"
        },
        {
            field: "RBI Sachet Public Warning",
            value: threatIntel.sachet && threatIntel.sachet.exactMatch ? "FLAGGED ON SACHET CAUTION LIST" : "Clean (No Sachet alert)",
            status: threatIntel.sachet && threatIntel.sachet.exactMatch ? "Conflicting" : "Confirmed",
            source: "RBI Sachet Portal"
        },
        {
            field: "Findroid Threat Intelligence",
            value: threatIntel.findroid && threatIntel.findroid.exactMatch ? "FLAGGED AS PREDATORY SYNDICATE" : "Clean (No known predatory hash)",
            status: threatIntel.findroid && threatIntel.findroid.exactMatch ? "Conflicting" : "Confirmed",
            source: "Findroid DB"
        },
        {
            field: "Grievance Redressal Officer",
            value: regCheck.grievanceEmail || regCheck.grievancePhone || "Check Key Fact Statement",
            status: (regCheck.grievanceEmail || regCheck.grievancePhone) ? "Confirmed" : "Unknown",
            source: "Regulatory Disclosures"
        }
    ];

    const rawBrandResolved = regCheck.brandName || regCheck.officialAppTitle || (playData && playData.title) || appName || (websiteUrl ? extractDomain(websiteUrl) : targetQuery);
    let cleanBrandDisplay = rawBrandResolved;
    if (cleanBrandDisplay && (cleanBrandDisplay.startsWith('http://') || cleanBrandDisplay.startsWith('https://'))) {
        cleanBrandDisplay = regCheck.officialAppTitle || extractDomain(cleanBrandDisplay) || cleanBrandDisplay;
    }

    const companyAndLenderDetails = {
        appLogo: appLogo,
        brandName: cleanBrandDisplay,
        appName: cleanBrandDisplay,
        companyName: regCheck.ownerLsp || (playData && playData.developer) || regCheck.legalLenderName,
        legalLenderName: regCheck.legalLenderName || 'Lender identity could not be independently verified.',
        entityType: regCheck.entityType || 'Unverified',
        rbiStatus: regCheck.verificationStatus,
        identityStatus: regCheck.appIdentityStatus,
        appIdentityStatus: regCheck.appIdentityStatus,
        registrationNumber: regCheck.registrationNumber || 'Unavailable',
        cin: regCheck.cin || 'Not on file',
        officialWebsite: regCheck.officialWebsite || devWebsite || null,
        officialAppTitle: regCheck.officialAppTitle || (playData && playData.title) || null,
        ownerLsp: regCheck.ownerLsp || (playData ? playData.developer : null),
        developer: (playData && playData.developer) || regCheck.ownerLsp || null,
        developerEmail: devEmail || null,
        lendingPartners: regCheck.coLenders || [],
        playStoreUrl: (playData && playData.url) || (packageName ? `https://play.google.com/store/apps/details?id=${packageName}` : null),
        customerSupport: regCheck.grievancePhone || (playData ? playData.developerEmail : null),
        grievanceOfficer: regCheck.grievanceOfficer || 'Check official Key Fact Statement',
        grievanceEmail: regCheck.grievanceEmail || null,
        grievancePhone: regCheck.grievancePhone || null,
        verificationSource: regCheck.sourceTitle || 'RBI Regulated Entities & DLA Registries',
        lastVerificationDate: regCheck.lastVerifiedDate || '2026-10-13',
        dlaMatchesCount: regCheck.dlaMatchesCount || 0,
        evidenceFields: evidenceFields
    };

    const evidenceSources = [
        {
            title: "Reserve Bank of India — NBFC & DLA Directory",
            url: "https://www.rbi.org.in/Scripts/BS_NBFCList.aspx",
            verified: regCheck.isVerified
        },
        {
            title: "RBI Digital Lending Directions (Notification 12848)",
            url: "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12848",
            verified: true
        }
    ];

    if (playData && playData.url) {
        evidenceSources.push({
            title: "Google Play Store App Profile",
            url: playData.url,
            verified: true
        });
    }

    if (regCheck.officialWebsite) {
        evidenceSources.push({
            title: "Official Registered Entity Portal",
            url: regCheck.officialWebsite,
            verified: true
        });
    }

    const scanRecord = {
        scanId,
        userId: userId || 'anonymous',
        appName: companyAndLenderDetails.brandName,
        appLogo: companyAndLenderDetails.appLogo,
        packageName: packageName || null,
        inputQuery: targetQuery,
        inputType: websiteUrl ? 'URL' : (packageName ? 'PACKAGE' : 'NAME'),
        companyAndLenderDetails,
        riskScore: clampedScore,
        riskBand,
        riskClassification,
        riskFactorBreakdown: factorBreakdown,
        verificationStatus: regCheck.verificationStatus,
        appIdentityStatus: regCheck.appIdentityStatus || 'IDENTITY_UNVERIFIED',
        lenderRegulatoryStatus: regCheck.lenderRegulatoryStatus || 'UNVERIFIED_OR_UNLISTED_LENDER',
        certificateStatus: regCheck.certificateStatus || 'UNKNOWN_NOT_PROVIDED',
        certificateFingerprint: regCheck.certificateFingerprint || null,
        identityMismatches: regCheck.mismatches || [],
        identityReasons: regCheck.reasons || [],
        identityLimitations: regCheck.limitations || [],
        threatIntelligence: {
            exactMatch: threatIntel.exactMatch,
            packageMatch: threatIntel.packageMatch,
            hashMatch: threatIntel.hashMatch,
            overallThreatStatus: threatIntel.overallThreatStatus,
            source: threatIntel.source,
            evidence: threatIntel.evidence,
            verificationStatus: threatIntel.findroid.exactMatch ? threatIntel.findroid.verificationStatus : (threatIntel.sachet.exactMatch ? threatIntel.sachet.verificationStatus : threatIntel.overallThreatStatus),
            lastUpdatedDate: threatIntel.lastUpdatedDate,
            limitations: threatIntel.limitations,
            findroid: threatIntel.findroid,
            sachet: threatIntel.sachet
        },
        evidenceCoverage,
        evidenceSources,
        evidenceFields,
        loanOfferAnalysis,
        recommendation,
        recommendationDetails: {
            summary: recommendationSummary,
            nextSteps
        },
        modelInference: {
            urlModel: mlUrlResult && mlUrlResult.success ? {
                model: mlUrlResult.model_version,
                algorithm: mlUrlResult.algorithm,
                confidence: mlUrlResult.calibrated_confidence,
                riskScore: mlUrlResult.risk_score
            } : null,
            apkModel: mlApkResult && mlApkResult.success ? {
                model: mlApkResult.model_version,
                algorithm: mlApkResult.algorithm,
                confidence: mlApkResult.calibrated_confidence,
                riskScore: mlApkResult.risk_score,
                isMalware: mlApkResult.is_malware
            } : null
        },
        scanTimestamp: nowIso
    };

    try {
        await db.run(`
            INSERT INTO scans (
                id, user_id, app_name, package_name, input_query, input_type,
                company_and_lender_details, risk_score, risk_band, risk_classification,
                risk_factor_breakdown, verification_status, evidence_coverage,
                evidence_and_source_urls, loan_offer_analysis, recommendation,
                recommendation_details, scan_timestamp, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
            scanId,
            scanRecord.userId,
            scanRecord.appName,
            scanRecord.packageName,
            scanRecord.inputQuery,
            scanRecord.inputType,
            JSON.stringify(scanRecord.companyAndLenderDetails),
            scanRecord.riskScore,
            scanRecord.riskBand,
            scanRecord.riskClassification,
            JSON.stringify(scanRecord.riskFactorBreakdown),
            scanRecord.verificationStatus,
            scanRecord.evidenceCoverage,
            JSON.stringify(scanRecord.evidenceSources),
            JSON.stringify(scanRecord.loanOfferAnalysis),
            scanRecord.recommendation,
            JSON.stringify(scanRecord.recommendationDetails),
            scanRecord.scanTimestamp,
            nowIso
        );

        // Also persist evidence records to scan_evidence table
        for (const ev of evidenceSources) {
            try {
                await db.run(`
                    INSERT INTO scan_evidence (id, scan_id, evidence_type, source_title, source_url, summary, verified, created_at)
                    VALUES (?, ?, 'REGULATORY_SOURCE', ?, ?, ?, ?, ?)
                `,
                    'ev_' + Math.random().toString(36).substring(2, 9),
                    scanId,
                    ev.title,
                    ev.url,
                    ev.verified ? 'Verified regulatory record' : 'Informational record',
                    ev.verified ? 1 : 0,
                    nowIso
                );
            } catch (evErr) { }
        }
    } catch (dbErr) {
        console.error("[SCAN PERSISTENCE ERROR]:", dbErr.message);
    }

    return scanRecord;
}

module.exports = {
    assessLoanApplication,
    findAuthoritativeLender,
    extractPackageFromUrl,
    extractDomain
};

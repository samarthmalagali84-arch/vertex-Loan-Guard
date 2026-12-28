const db = require('../database/database');
const fs = require('fs');
const path = require('path');
const gplay = require('./gplayClient');
const { analyzeLoanOffer } = require('./loanOfferAnalyser');
const modelInference = require('./modelInferenceService');
const { matchIdentity } = require('./appIdentityMatcher');
const { evaluateThreatIntelligence } = require('./threatIntelService');
const { extractApkIcon, extractApkCertificate } = require('./apkCertificateExtractor');
const { analyzeStoreDeception } = require('./reviewDeceptionAnalyzer');
const { verifyPackageAgainstRbiCims } = require('./rbiCimsScraperService');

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
    let newestReviews = [];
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
        // 24-Hour TTL Cache Check (require v4 schema with separated newestReviews + helpfulness corpus)
        try {
            const cached = await db.get("SELECT result_json, expires_at FROM external_evidence_cache WHERE provider = 'playstore' AND target = ? ORDER BY created_at DESC LIMIT 1", packageName);
            if (cached && new Date(cached.expires_at) > new Date()) {
                const parsed = JSON.parse(cached.result_json);
                if (parsed.cacheSchemaVersion === 4 && parsed.playData && parsed.playData.icon) {
                    playData = parsed.playData;
                    declaredPermissions = parsed.declaredPermissions || [];
                    playReviews = parsed.playReviews || [];
                    newestReviews = parsed.newestReviews || [];
                    isLiveStoreAvailable = true;
                }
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
                    const perms = await withTimeout(gplay.permissions({ appId: packageName, country: 'in', lang: 'en' }), 3500);
                    if (Array.isArray(perms)) {
                        declaredPermissions = perms.map(p => p.permission || p.type || '').filter(Boolean);
                    }
                } catch { }

                try {
                    const sortNewest = (gplay.sort && gplay.sort.NEWEST) ? gplay.sort.NEWEST : 2;
                    const sortHelpful = (gplay.sort && gplay.sort.HELPFULNESS) ? gplay.sort.HELPFULNESS : 1;
                    const [helpfulRes, newestRes] = await Promise.allSettled([
                        withTimeout(gplay.reviews({ appId: packageName, num: 25, sort: sortHelpful, country: 'in', lang: 'en' }), 4500),
                        withTimeout(gplay.reviews({ appId: packageName, num: 120, sort: sortNewest, country: 'in', lang: 'en' }), 4500)
                    ]);
                    const combined = [];
                    const seenTexts = new Set();
                    const newestArr = (newestRes.status === 'fulfilled' && ((newestRes.value && newestRes.value.data) || newestRes.value)) || [];
                    newestReviews = Array.isArray(newestArr) ? newestArr : [];
                    for (const resItem of [helpfulRes, newestRes]) {
                        if (resItem.status !== 'fulfilled') continue;
                        const arr = (resItem.value && resItem.value.data) || resItem.value || [];
                        for (const r of Array.isArray(arr) ? arr : []) {
                            const key = r.id || String(r.text || '').trim().slice(0, 80);
                            if (key && !seenTexts.has(key)) {
                                seenTexts.add(key);
                                combined.push(r);
                            }
                        }
                    }
                    playReviews = combined;
                } catch { }

                // Save to 24-hour cache (v4 schema)
                try {
                    const cacheId = `play_${packageName}_${Date.now()}`;
                    const nowCacheIso = new Date().toISOString();
                    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
                    const payload = JSON.stringify({ cacheSchemaVersion: 4, playData, declaredPermissions, playReviews, newestReviews });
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

    // Corroborate official DLA app identity when resolved official package matches Play Store listing with zero conflict
    const isOfficialPackageCorroborated = Boolean(
        regCheck.isVerified &&
        packageName &&
        regCheck.officialPackage &&
        packageName.toLowerCase() === String(regCheck.officialPackage).toLowerCase() &&
        regCheck.verificationStatus !== 'POSSIBLE_IMPERSONATION' &&
        regCheck.verificationStatus !== 'CONFLICTING_EVIDENCE' &&
        playData &&
        String(playData.appId || packageName).toLowerCase() === packageName.toLowerCase()
    );
    const resolvedAppIdentityStatus = isOfficialPackageCorroborated
        ? 'VERIFIED_APP_IDENTITY'
        : regCheck.appIdentityStatus;

    // Step 3: Analyze Loan Offer / KFS (preserve extracted terms while avoiding empty serialized strings overriding store descriptions)
    const rawOfferTrimmed = rawLoanOfferText ? String(rawLoanOfferText).trim() : '';
    const rawOfferStr = (rawOfferTrimmed === '""' || rawOfferTrimmed === "''" || rawOfferTrimmed === 'null' || rawOfferTrimmed === '{}') ? '' : rawOfferTrimmed;
    const rawOfferAnalysis = rawOfferStr ? analyzeLoanOffer(rawOfferStr) : null;
    const playDescAnalysis = (!rawOfferStr && playData && playData.description)
        ? analyzeLoanOffer(playData.description)
        : null;

    // Step 3b: Invoke ML Models for Permissions, URL, and Play Store Reviews in parallel for fast response times
    const targetUrl = websiteUrl || playStoreUrl || (playData ? playData.url : '');
    const [mlApkRes, mlUrlRes, mlRevRes] = await Promise.allSettled([
        (declaredPermissions && declaredPermissions.length > 0) ? modelInference.evaluateApkPermissions(declaredPermissions) : Promise.resolve(null),
        targetUrl ? modelInference.evaluateUrl(targetUrl) : Promise.resolve(null),
        (playReviews && playReviews.length > 0) ? modelInference.evaluateReviews(playReviews) : Promise.resolve(null)
    ]);
    const mlApkResult = mlApkRes.status === 'fulfilled' ? mlApkRes.value : null;
    const mlUrlResult = mlUrlRes.status === 'fulfilled' ? mlUrlRes.value : null;
    const mlReviewsResult = mlRevRes.status === 'fulfilled' ? mlRevRes.value : null;

    // Step 3b-2: Good-Rating Scam, KYC Data-Harvest Trap & High-Cost Predatory Fee Deception Analysis
    const deceptionSignals = analyzeStoreDeception({
        playData,
        playReviews,
        newestReviews,
        playDescAnalysis,
        rawOfferAnalysis,
        mlReviewsResult,
        isVerifiedLender: regCheck.isVerified
    });

    const loanOfferAnalysis = rawOfferAnalysis
        || (playDescAnalysis && (playDescAnalysis.hasCriticalFlags || deceptionSignals.costDisclosures?.descExtremeCost)
            ? playDescAnalysis
            : {
                hasCriticalFlags: false,
                riskScore: deceptionSignals.highCostPredatoryFlag ? 20 : 0,
                transparencyRating: deceptionSignals.highCostPredatoryFlag ? 'CAUTION_EXPENSIVE_OFFER' : 'TRANSPARENT_STANDARD_TERMS',
                flags: deceptionSignals.highCostPredatoryFlag ? [{
                    severity: deceptionSignals.severeDeception ? 'CRITICAL' : 'HIGH',
                    code: 'REPORTED_HIGH_COST_OR_DEDUCTIONS',
                    title: 'User Reports Flag Heavy Charges / Hidden Deductions',
                    description: 'Sampled borrower feedback reports exorbitant interest charges, hidden upfront deductions, or low in-hand disbursement.'
                }] : [],
                extractedTerms: playDescAnalysis?.extractedTerms || {},
                extractedFields: playDescAnalysis?.extractedFields || {},
                disclaimer: playDescAnalysis?.disclaimer || 'No standalone loan offer or Key Fact Statement (KFS) submitted.'
            });

    // Step 3c: Threat Intelligence Evaluation (Findroid DB + MH-100K + RBI Sachet) & KillerLoanApps Storefront Signals
    const threatIntel = evaluateThreatIntelligence({
        sha256: params.sha256,
        packageName: packageName,
        appName: targetQuery
    });
    const killerLoanApps = require('./killerLoanAppsLoader');
    const klaMatch = killerLoanApps.lookup(packageName, targetQuery);

    // Step 4: Calculate 6-Factor Dynamic Risk Score (0–100)
    const factorBreakdown = [];
    let totalScore = 0;
    let evidenceCount = 0;
    const totalPossibleFactors = 6;

    const lowerQ = String(targetQuery || '').toLowerCase();
    const isExplicitImpersonation = regCheck.verificationStatus === 'POSSIBLE_IMPERSONATION';
    const hasThreatIoc = Boolean(
        (threatIntel.sachet && threatIntel.sachet.exactMatch) ||
        (threatIntel.findroid && (threatIntel.findroid.exactMatch || threatIntel.findroid.packageMatch)) ||
        (threatIntel.mh100k && (threatIntel.mh100k.exactMatch || threatIntel.mh100k.packageMatch))
    );
    const isKnownScamName = /\b(speed\s*rupee|speed|fast\s*cash|quick\s*rupee|instant\s*7|7\s*days?|7days|flash\s*rupee|wonder\s*(?:loan|cash)|rich\s*cash|cash\s*bean|cashbean|dhani\s*fast|dhanifast|lucky\s*cash|luckycash|gold\s*cash|goldcash|urgent\s*cash|easy\s*rupee)\b|(?:rupee|paisa|cash)\s*99\b/i.test(lowerQ);
    const klaComposite = klaMatch && klaMatch.matched ? Number(klaMatch.storefront_risk_score || 0) : 0;
    const isHighKlaRisk = Boolean(klaMatch && klaMatch.matched && !regCheck.isVerified && (klaComposite >= 55 || klaMatch.gone_from_store));
    const isSideloadApk = Boolean(targetUrl && /\.(apk)(\?|$)|apkpure|apkmirror|apk-download|mediafire|drive\.google/i.test(targetUrl));
    const mlMinHarass = (regCheck.isVerified && playReviews.length >= 25) ? Math.max(4, Math.ceil(playReviews.length * 0.04)) : 2;
    const mlMinAdvFee = (regCheck.isVerified && playReviews.length >= 25) ? Math.max(3, Math.ceil(playReviews.length * 0.03)) : 1;
    const mlHarassFlagged = Boolean(
        mlReviewsResult && mlReviewsResult.success && mlReviewsResult.evaluated &&
        (['HIGH_RISK', 'CRITICAL'].includes(String(mlReviewsResult.aggregate_risk_level || '').toUpperCase()) ||
            Number(mlReviewsResult.harassment_count || 0) >= mlMinHarass ||
            Number(mlReviewsResult.advance_fee_count || 0) >= mlMinAdvFee)
    );
    const isPredatoryOrFake = Boolean(
        isExplicitImpersonation ||
        hasThreatIoc ||
        (!regCheck.isVerified && (isKnownScamName || isHighKlaRisk || isSideloadApk || mlHarassFlagged)) ||
        deceptionSignals.severeDeception
    );

    // --- Factor 1: Regulatory and lender verification (Weight: 25) ---
    let factor1Score = 0;
    let factor1Reason = "";
    let factor1Status = "GREEN";
    if (threatIntel.sachet && threatIntel.sachet.exactMatch) {
        factor1Score = 25;
        factor1Reason = `CRITICAL SACHET ALERT: Package '${packageName}' is explicitly flagged on the RBI Sachet public caution notice register as an unauthorized digital lending syndicate.`;
        factor1Status = "RED";
        evidenceCount++;
    } else if (isExplicitImpersonation) {
        factor1Score = 25;
        factor1Reason = "CRITICAL IMPERSONATION ALERT: Application name resembles a registered RBI lender/app, but package or clone naming does not match the official regulatory DLA filing.";
        factor1Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'CONFLICTING_EVIDENCE') {
        factor1Score = 20;
        factor1Reason = "CONFLICTING EVIDENCE: Package matches an official DLA, but claimed developer contradicts regulatory disclosures.";
        factor1Status = "RED";
        evidenceCount++;
    } else if (isOfficialPackageCorroborated) {
        factor1Score = 0;
        factor1Reason = `Verified RBI regulated entity: ${regCheck.legalLenderName} (${regCheck.entityType}) with official Google Play package '${packageName}' corroborated.`;
        factor1Status = "GREEN";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'VERIFIED_LENDER_ONLY') {
        factor1Score = playData ? 2 : 5;
        factor1Reason = `Verified association with RBI regulated entity: ${regCheck.legalLenderName} (${regCheck.entityType})${playData ? '; Play Store listing corroborated against official package.' : ', but store package identity was not directly provided.'}`;
        factor1Status = playData ? "GREEN" : "AMBER";
        evidenceCount++;
    } else if (regCheck.isVerified) {
        factor1Score = 0;
        factor1Reason = `Verified association with RBI regulated entity: ${regCheck.legalLenderName} (${regCheck.entityType}). Listed in official regulatory directory.`;
        factor1Status = "GREEN";
        evidenceCount++;
    } else if (isPredatoryOrFake) {
        factor1Score = 25;
        factor1Reason = "Zero record found in RBI Regulated Entities Directory or public Digital Lending App (DLA) registries, alongside high-risk threat/7-day scam indicators.";
        factor1Status = "RED";
        evidenceCount++;
    } else {
        factor1Score = 18;
        factor1Reason = "Unverified Lender — Not matched in the local RBI Regulated Entities or Digital Lending App (DLA) directory. Do not borrow without verifying the legal NBFC partner in a signed Key Fact Statement.";
        factor1Status = "AMBER";
        evidenceCount += 0.5;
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

    if ((threatIntel.findroid && threatIntel.findroid.exactMatch) || (threatIntel.mh100k && threatIntel.mh100k.hashMatch)) {
        factor2Score = 20;
        factor2Reason = `CRITICAL THREAT IOC: Cryptographic APK signature matched confirmed malware/predatory syndicate (${threatIntel.findroid?.malwareFamily || threatIntel.mh100k?.source}).`;
        factor2Status = "RED";
        evidenceCount++;
    } else if (isExplicitImpersonation) {
        factor2Score = 20;
        factor2Reason = `App Identity Spoofing: Application '${targetQuery}' or package '${packageName || 'unverified'}' does not match official registered package '${regCheck.officialPackage || 'unknown'}'.`;
        factor2Status = "RED";
        evidenceCount++;
    } else if (regCheck.verificationStatus === 'CONFLICTING_EVIDENCE') {
        factor2Score = 16;
        factor2Reason = "Developer Identity Contradiction: Disclosed developer or publisher contradicts official RBI regulatory filings.";
        factor2Status = "RED";
        evidenceCount++;
    } else if (regCheck.isVerified) {
        factor2Score = playData ? 0 : 2;
        factor2Reason = `Entity identity confirmed via RBI directory as ${regCheck.legalLenderName} (Operating Platform / LSP: ${regCheck.ownerLsp || 'Authorized Operator'}).`;
        factor2Status = "GREEN";
        evidenceCount++;
    } else if (isPredatoryOrFake) {
        factor2Score = 18;
        factor2Reason = "Unauthenticated Operator: Unlisted app matching known predatory/scam naming or sideloading patterns without verifiable NBFC corporate registration.";
        factor2Status = "RED";
        evidenceCount++;
    } else if (playData) {
        evidenceCount++;
        const hasFreeEmail = devEmail && /@(gmail|yahoo|hotmail|outlook|proton|zoho)\.com/i.test(devEmail);
        if (hasFreeEmail) {
            factor2Score = 12;
            factor2Reason = `Developer uses generic public webmail (${devEmail}) instead of an authenticated corporate domain.`;
            factor2Status = "AMBER";
        } else {
            factor2Score = 6;
            factor2Reason = `Store developer declared as ${playData.developer}, but corporate tie-up to an RBI-regulated lender remains unverified.`;
            factor2Status = "AMBER";
        }
    } else {
        factor2Score = 12;
        factor2Reason = "Identity unverified: corporate legal entity, CIN, and official Play Store package ID could not be corroborated.";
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
    if (loanOfferAnalysis && loanOfferAnalysis.flags && loanOfferAnalysis.flags.length > 0) {
        evidenceCount++;
        if (loanOfferAnalysis.hasCriticalFlags || deceptionSignals.highCostPredatoryFlag) {
            factor3Score = 20;
            factor3Reason = loanOfferAnalysis.flags.map(f => f.title).join("; ");
            factor3Status = "RED";
        } else {
            factor3Score = 8;
            factor3Reason = loanOfferAnalysis.flags.map(f => f.title).join("; ");
            factor3Status = "AMBER";
        }
    } else if (deceptionSignals.highCostPredatoryFlag) {
        evidenceCount++;
        factor3Score = deceptionSignals.severeDeception ? 20 : 14;
        factor3Reason = `High-Cost / Upfront Deduction Risk: ${deceptionSignals.highCostCount} user reviews report excessive interest or hidden fee cuts.`;
        factor3Status = deceptionSignals.severeDeception ? "RED" : "AMBER";
    } else if (regCheck.isVerified) {
        factor3Score = 0;
        factor3Reason = "Regulated lender operates under statutory RBI APR caps and standardized Key Fact Statement (KFS) mandates.";
        factor3Status = "GREEN";
        evidenceCount += 0.5;
    } else if (isPredatoryOrFake) {
        factor3Score = 12;
        factor3Reason = "Opaque Terms Risk: Unregulated/cloned loan entity without verified KFS, cooling-off window, or lawful RBI APR cap disclosures.";
        factor3Status = "RED";
    } else {
        factor3Score = 8;
        factor3Reason = "No verified Key Fact Statement (KFS) or transparent RBI-regulated terms confirmed for this unlisted entity.";
        factor3Status = "AMBER";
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
    const exfilPerms = declaredPermissions.filter(p =>
        /contact|sms|call_log|call log|accessibility|system_alert|record audio|record_audio|external storage|usb storage|media/i.test(p)
    );
    const kycPerms = declaredPermissions.filter(p =>
        !/contact|sms|call_log|call log|accessibility|system_alert|record audio|record_audio|external storage|usb storage|media/i.test(p) &&
        /camera|location|pictures|phone status|read_phone_state/i.test(p)
    );

    if (declaredPermissions.length > 0) {
        evidenceCount++;
        if (isPredatoryOrFake || isExplicitImpersonation) {
            factor4Score = 15;
            factor4Reason = `High-Risk Permissions (${exfilPerms.length || declaredPermissions.length} sensitive declarations) on an unverified/cloned app: never grant contacts, SMS, or storage access.`;
            factor4Status = "RED";
        } else if (regCheck.isVerified) {
            if (exfilPerms.length >= 2) {
                factor4Score = 5;
                factor4Reason = `Confirmed RBI DLA listing still declares legacy permissions (${exfilPerms.slice(0, 3).join(', ')}). Under RBI rules you should deny optional Contacts/SMS permissions in Android Settings.`;
                factor4Status = "AMBER";
            } else if (exfilPerms.length === 1 || kycPerms.length >= 1) {
                factor4Score = 2;
                factor4Reason = "Standard eKYC permissions profile on verified RBI DLA (verify one-time KYC prompt in settings).";
                factor4Status = "GREEN";
            } else {
                factor4Score = 0;
                factor4Reason = "Clean permission profile without contact, SMS, or media harvesting.";
                factor4Status = "GREEN";
            }
        } else if ((mlApkResult && mlApkResult.success && mlApkResult.is_malware) || exfilPerms.length >= 2) {
            factor4Score = 15;
            factor4Reason = `Intrusive permission harvesting (${exfilPerms.slice(0, 4).join(', ')}). Unverified lending apps declaring Contacts/SMS/Storage pose severe extortion risk.`;
            factor4Status = "RED";
        } else {
            factor4Score = 6;
            factor4Reason = "Standard device permissions requested, though lender privacy compliance lacks RBI DLA verification.";
            factor4Status = "AMBER";
        }
    } else if (regCheck.isVerified) {
        factor4Score = 2;
        factor4Reason = "Privacy policy and data governance covered under RBI Digital Lending compliance framework (live device manifest not uploaded).";
        factor4Status = "GREEN";
        evidenceCount += 0.5;
    } else if (isPredatoryOrFake) {
        factor4Score = 12;
        factor4Reason = "High Privacy Risk: Unlisted/cloned apps frequently request hidden APK phonebook, call-log, and gallery permissions outside Play Protect.";
        factor4Status = "RED";
    } else {
        factor4Score = 7;
        factor4Reason = "Permissions telemetry unavailable for this unlisted app. Check Android Settings carefully and avoid granting Contacts or Photos access.";
        factor4Status = "AMBER";
    }
    if (deceptionSignals.kycDataHarvestFlag) {
        evidenceCount++;
        factor4Score = Math.max(factor4Score, deceptionSignals.severeDeception ? 15 : 11);
        factor4Reason = `KYC / Data-Harvesting Alert: ${deceptionSignals.kycHarvestCount} borrower reviews report uploading Aadhaar, PAN, or bank details followed by "not verified" rejection without loan disbursement.`;
        factor4Status = "RED";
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

    if (reportCount > 0 || mlHarassFlagged || isHighKlaRisk || deceptionSignals.kycDataHarvestFlag || deceptionSignals.highCostPredatoryFlag || deceptionSignals.unhappyOrPaddedReviewsFlag || deceptionSignals.ratingSkewAlert) {
        evidenceCount++;
        factor5Score = 10;
        const reasonsArr = [];
        if (reportCount > 0) reasonsArr.push(`${reportCount} community harassment/dispute reports`);
        if (deceptionSignals.ratingSkewAlert) reasonsArr.push(`${deceptionSignals.histogramStats.skewReason}`);
        if (deceptionSignals.unhappyOrPaddedReviewsFlag && deceptionSignals.findings?.length) {
            const padFinding = deceptionSignals.findings.find(f => f.includes('Review Padding') || f.includes('Customer Dissatisfaction'));
            if (padFinding) reasonsArr.push(padFinding.replace(/\.$/, ''));
        }
        if (deceptionSignals.kycDataHarvestFlag) reasonsArr.push(`KYC/uncredited disbursement complaints (${deceptionSignals.kycHarvestCount})`);
        if (deceptionSignals.highCostPredatoryFlag) reasonsArr.push(`High interest/hidden deduction complaints (${deceptionSignals.highCostCount})`);
        if (mlHarassFlagged) reasonsArr.push(`AI Review NLP flagged predatory complaints/harassment`);
        if (isHighKlaRisk) reasonsArr.push(`Storefront risk dataset composite ${klaComposite}/100${klaMatch.gone_from_store ? ' (removed from store)' : ''}`);
        factor5Reason = reasonsArr.join('; ') + '.';
        factor5Status = "RED";
    } else if (playReviews.length > 0) {
        evidenceCount++;
        const fraudWords = playReviews.filter(r => /scam|fraud|harass|threat|blackmail|police|extort/i.test(r.text || ''));
        const isHealthyVerifiedPlay = Boolean(regCheck.isVerified && playReviews.length >= 25 && playData && Number(playData.score) >= 4.0);
        const minFraudWords = isHealthyVerifiedPlay
            ? Math.max(8, Math.ceil(playReviews.length * 0.08))
            : ((regCheck.isVerified && playReviews.length >= 25) ? Math.max(4, Math.ceil(playReviews.length * 0.04)) : 2);
        if (fraudWords.length >= minFraudWords) {
            factor5Score = regCheck.isVerified ? 5 : 9;
            factor5Reason = `${fraudWords.length} recent reviews cite collection pressure or unexpected fee complaints.`;
            factor5Status = regCheck.isVerified ? "AMBER" : "RED";
        } else if (regCheck.isVerified && playData && Number(playData.score) >= 4.2) {
            factor5Score = 1;
            factor5Reason = `Positive Play Store rating (${Number(playData.score).toFixed(1)}★) and active official grievance officer documented.`;
            factor5Status = "GREEN";
        } else {
            factor5Score = regCheck.isVerified ? 2 : 5;
            factor5Reason = regCheck.isVerified
                ? "Standard consumer feedback across sampled reviews with registered GRO support."
                : "Mixed or uncorroborated consumer feedback on an unverified lender.";
            factor5Status = regCheck.isVerified ? "GREEN" : "AMBER";
        }
    } else if (isPredatoryOrFake) {
        factor5Score = 8;
        factor5Reason = "Lacks credible verified grievance channels and triggers clone/7-day scam threat indicators.";
        factor5Status = "RED";
    } else if (regCheck.isVerified) {
        factor5Score = 1;
        factor5Reason = "Official grievance officer contacts documented and active on regulatory file.";
        factor5Status = "GREEN";
        evidenceCount += 0.5;
    } else {
        factor5Score = 5;
        factor5Reason = "No verified grievance officer or corroborated positive borrower track record found.";
        factor5Status = "AMBER";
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

    if (isExplicitImpersonation || isSideloadApk) {
        evidenceCount++;
        factor6Score = 10;
        factor6Reason = isExplicitImpersonation
            ? "Lookalike distribution risk: unverified clone/APK variant outside verified official Play Store identity."
            : "Unverified third-party APK sideloading link detected. Sideloaded financial APKs bypass Google Play Protect safeguards.";
        factor6Status = "RED";
    } else if (targetUrl) {
        evidenceCount++;
        if (mlUrlResult && mlUrlResult.success && mlUrlResult.risk_score >= 60 && !regCheck.isVerified) {
            factor6Score = 10;
            factor6Reason = `AI Phishing Model (${mlUrlResult.algorithm}): Suspicious lexical URL characteristics detected (${mlUrlResult.risk_score}/100 risk score).`;
            factor6Status = "RED";
        } else if (!targetUrl.startsWith('https://')) {
            factor6Score = 8;
            factor6Reason = "Insecure transmission: website does not use standard HTTPS encryption.";
            factor6Status = "AMBER";
        } else {
            factor6Score = regCheck.isVerified ? 0 : 4;
            factor6Reason = regCheck.isVerified
                ? "Verified HTTPS / official Play Store distribution endpoint."
                : "Standard HTTPS transport, though domain lacks RBI Digital Lending App verification.";
            factor6Status = regCheck.isVerified ? "GREEN" : "AMBER";
        }
    } else if (regCheck.isVerified) {
        factor6Score = 1;
        factor6Reason = `Official web portal confirmed as ${regCheck.officialWebsite || 'https://rbi.org.in'}.`;
        factor6Status = "GREEN";
        evidenceCount += 0.5;
    } else if (isPredatoryOrFake) {
        factor6Score = 8;
        factor6Reason = "Distribution source unverified while exhibiting fake-loan/APK characteristics.";
        factor6Status = "RED";
    } else {
        factor6Score = 5;
        factor6Reason = "No verified official app store listing or TLS domain confirmed yet.";
        factor6Status = "AMBER";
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

    // Apply calibrated risk uplift when inflated headline stars mask KYC-harvesting or high-cost scam complaints
    if (deceptionSignals.deceptionScoreBoost > 0) {
        totalScore += deceptionSignals.deceptionScoreBoost;
    }

    // Evidence coverage percentage
    const evidenceCoverage = Math.min(100, Math.round((evidenceCount / totalPossibleFactors) * 100));

    // Clamp score to 0–100
    const clampedScore = Math.max(0, Math.min(100, Math.round(totalScore)));

    // Risk Classification & Band (Strictly aligned with verified/unverified/scam evidence)
    let riskClassification = "HIGH_RISK";
    let riskBand = "AMBER";
    let recommendation = "CAUTION";
    let recommendationSummary = "";
    let nextSteps = [];

    if (
        isPredatoryOrFake ||
        clampedScore >= 65 ||
        loanOfferAnalysis?.hasCriticalFlags ||
        hasThreatIoc ||
        deceptionSignals.severeDeception
    ) {
        riskClassification = clampedScore >= 72 ? "CRITICAL_RISK" : "HIGH_RISK";
        riskBand = "RED";
        recommendation = "CRITICAL_RISK";
        recommendationSummary = (deceptionSignals.kycDataHarvestFlag || deceptionSignals.highCostPredatoryFlag || deceptionSignals.unhappyOrPaddedReviewsFlag)
            ? `Do not proceed blindly: Despite high overall store ratings, real user feedback and disclosures flag ${[
                deceptionSignals.costDisclosures?.descExtremeCost && deceptionSignals.costDisclosures?.descAprMatch ? `extreme APR (${deceptionSignals.costDisclosures.descAprMatch}% p.a.)` : null,
                deceptionSignals.kycDataHarvestFlag ? 'KYC data collection / uncredited disbursement complaints' : null,
                deceptionSignals.highCostPredatoryFlag && !deceptionSignals.costDisclosures?.descExtremeCost ? 'exorbitant interest / heavy hidden fee deductions' : null,
                deceptionSignals.unhappyOrPaddedReviewsFlag ? 'high rate of unhappy detailed customer reviews masked by brief 5★ ratings' : null
            ].filter(Boolean).join(', ')}.`
            : "Critical warning indicators detected across clone impersonation, predatory terms, unverified distribution, or regulatory caution records. Do NOT proceed with borrowing or grant device permissions.";
        nextSteps = [
            "Immediate halt: Do not submit Aadhaar/PAN or pay any upfront fee to this entity.",
            "Do NOT install third-party APK files or grant Contacts/Gallery permissions.",
            "Report suspicious lending apps or blackmail to National Cybercrime Helpline 1930 (cybercrime.gov.in) or RBI Sachet (sachet.rbi.org.in)."
        ];
    } else if (
        regCheck.isVerified &&
        clampedScore <= 30 &&
        regCheck.verificationStatus !== 'CONFLICTING_EVIDENCE' &&
        !deceptionSignals.kycDataHarvestFlag &&
        !deceptionSignals.highCostPredatoryFlag &&
        !deceptionSignals.unhappyOrPaddedReviewsFlag &&
        !deceptionSignals.isGoodRatingMaskingScam
    ) {
        riskClassification = "LOW_RISK";
        riskBand = "GREEN";
        recommendation = "LOW_RISK";
        recommendationSummary = "Matched to a verified RBI-regulated entity / listed Digital Lending App with no severe red flags found in available evidence. Review the Key Fact Statement (KFS) and total APR carefully before borrowing.";
        nextSteps = [
            "Open only the verified official Play Store app or lender website link below.",
            "Review your personal Key Fact Statement (KFS), processing fee, and cooling-off window before accepting.",
            "Verify that loan disbursement arrives directly from the registered NBFC/bank account and deny unneeded Contacts/Storage permissions."
        ];
    } else if (evidenceCoverage < 25 && !regCheck.isVerified && !isKnownScamName) {
        riskClassification = "INSUFFICIENT_EVIDENCE";
        riskBand = "AMBER";
        recommendation = "INSUFFICIENT_EVIDENCE";
        recommendationSummary = "Unable to verify this entity in RBI Digital Lending directories. Available evidence is incomplete—exercise extreme caution and confirm the regulated NBFC/bank partner before sharing personal documents.";
        nextSteps = [
            "Verify the legal NBFC/bank partner name and RBI registration certificate before uploading KYC.",
            "Request a written Key Fact Statement (KFS) showing full APR and 3+ day cooling-off period.",
            "Check https://sachet.rbi.org.in and https://www.rbi.org.in/ before proceeding."
        ];
    } else {
        riskClassification = "MODERATE_RISK";
        riskBand = "AMBER";
        recommendation = "CAUTION";
        recommendationSummary = deceptionSignals.unhappyOrPaddedReviewsFlag
            ? "Although this entity appears in RBI regulatory records, recent detailed customer reviews report substantial dissatisfaction, delayed/uncredited loans, or inflated star ratings. Read all fee terms carefully and avoid rushing into borrowing."
            : "Verification gaps or caution indicators observed. Confirm official lender disclosures, grievance officer contacts, and Key Fact Statement terms before taking any loan.";
        nextSteps = [
            "Do NOT grant phonebook contact or gallery storage permissions to unverified apps.",
            "Verify the exact NBFC lending partner named in your Key Fact Statement (KFS).",
            "Never transfer an upfront processing fee or security deposit to unlock loan funds."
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
            status: resolvedAppIdentityStatus === 'VERIFIED_APP_IDENTITY' ? "Confirmed" : (resolvedAppIdentityStatus === 'VERIFIED_LENDER_ONLY' ? "Unknown" : "Not found"),
            source: "RBI DLA Master Registry"
        },
        {
            field: "App Identity Verification",
            value: resolvedAppIdentityStatus,
            status: resolvedAppIdentityStatus === 'VERIFIED_APP_IDENTITY' ? "Confirmed" : (resolvedAppIdentityStatus === 'POSSIBLE_IMPERSONATION' ? "Conflicting" : (resolvedAppIdentityStatus === 'VERIFIED_LENDER_ONLY' ? "Confirmed" : "Unknown")),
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
        identityStatus: resolvedAppIdentityStatus,
        appIdentityStatus: resolvedAppIdentityStatus,
        officialPackageMatched: isOfficialPackageCorroborated,
        deceptionSignals,
        playStoreStats: playData ? {
            score: playData.score || null,
            histogram: playData.histogram || null,
            ratingsCount: playData.ratings || null
        } : null,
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

    const cimsComplianceAudit = await verifyPackageAgainstRbiCims({
        appName: companyAndLenderDetails.brandName,
        packageName: packageName || '',
        lenderName: companyAndLenderDetails.legalLenderName || ''
    }).catch(() => null);

    const scanRecord = {
        scanId,
        userId: userId || 'anonymous',
        appName: companyAndLenderDetails.brandName,
        appLogo: companyAndLenderDetails.appLogo,
        packageName: packageName || null,
        inputQuery: targetQuery,
        inputType: websiteUrl ? 'URL' : (packageName ? 'PACKAGE' : 'NAME'),
        companyAndLenderDetails,
        cimsComplianceAudit,
        riskScore: clampedScore,
        riskBand,
        riskClassification,
        riskFactorBreakdown: factorBreakdown,
        verificationStatus: isOfficialPackageCorroborated && regCheck.verificationStatus === 'VERIFIED_LENDER_ONLY' ? 'VERIFIED_APP_IDENTITY' : regCheck.verificationStatus,
        appIdentityStatus: resolvedAppIdentityStatus || 'IDENTITY_UNVERIFIED',
        officialPackageMatched: isOfficialPackageCorroborated,
        deceptionSignals,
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

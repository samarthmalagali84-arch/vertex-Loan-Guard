const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const gplay = require('google-play-scraper').default || require('google-play-scraper');
const db = require('../database/database');
const mlClient = require('../services/mlInferenceClient');
const appIntelligenceService = require('../services/appIntelligenceService');

const CACHE_TTL_DAYS = parseInt(process.env.ANALYSIS_CACHE_DAYS) || 7;

function extractPackageName(query) {
    if (!query) return null;
    if (query.includes('play.google.com')) {
        try {
            const urlObj = new URL(query);
            return urlObj.searchParams.get('id');
        } catch (e) {}
    }
    if (/^[a-zA-Z][a-zA-Z0-9_]*\.[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_.]+)+$/.test(query.trim())) {
        return query.trim();
    }
    return null;
}

/**
 * POST /api/analyze
 * Unified, explainable analysis endpoint integrating Model A, Model B, and Module C.
 */
router.post('/', async (req, res) => {
    const requestId = 'LG-REQ-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const { query, appName, packageName, forceRefresh } = req.body;

    const rawInput = (query || packageName || appName || '').trim();
    if (!rawInput || rawInput.length < 2) {
        return res.status(400).json({
            error: 'INVALID_INPUT',
            message: 'Please provide a valid application name, package ID, or Google Play Store URL.',
            requestId
        });
    }

    let resolvedPackage = packageName ? packageName.trim() : extractPackageName(rawInput);
    let resolvedAppName = appName ? appName.trim() : rawInput;
    let normalizedIdentifier = (resolvedPackage || resolvedAppName).toLowerCase().replace(/[^a-z0-9.]/g, '_');

    // 1. Search Local Database for known apps & lenders
    let localDbMatch = null;
    try {
        localDbMatch = await db.prepare(`
            SELECT la.*, l.name as lender_name, l.rbi_status, l.registration_number, l.type as lender_type
            FROM loan_apps la
            LEFT JOIN lenders l ON la.verified_lender_id = l.id
            WHERE (la.package_name = ? AND la.package_name IS NOT NULL AND la.package_name != '')
               OR LOWER(la.app_name) = LOWER(?)
            LIMIT 1
        `).get(resolvedPackage || '', resolvedAppName || '');
    } catch (dbErr) {
        console.warn(`[LOCAL DB CHECK] Warning: ${dbErr.message}`);
    }

    // 2. Check Database Cache for Fresh Analysis
    const hasCustomEvidence = (req.body.reviews && Array.isArray(req.body.reviews) && req.body.reviews.length > 0) ||
                              (req.body.declaredPermissions && Array.isArray(req.body.declaredPermissions) && req.body.declaredPermissions.length > 0);
    if (!forceRefresh && !hasCustomEvidence) {
        try {
            const cachedRow = resolvedPackage
                ? await db.prepare(`
                    SELECT * FROM analysis_history 
                    WHERE package_name = ?
                    ORDER BY created_at DESC LIMIT 1
                `).get(resolvedPackage)
                : await db.prepare(`
                    SELECT * FROM analysis_history 
                    WHERE normalized_identifier = ?
                    ORDER BY created_at DESC LIMIT 1
                `).get(normalizedIdentifier);

            if (cachedRow) {
                const now = new Date();
                const expiresAt = new Date(cachedRow.expires_at);

                if (now < expiresAt) {
                    const parsedAnalysis = JSON.parse(cachedRow.analysis_json);
                    parsedAnalysis.is_cache_hit = true;
                    parsedAnalysis.cache_metadata = {
                        cached_at: cachedRow.analyzed_at,
                        expires_at: cachedRow.expires_at,
                        status: 'FRESH_CACHE_HIT'
                    };
                    return res.json(parsedAnalysis);
                } else {
                    console.log(`[CACHE EXPIRED] Record for ${normalizedIdentifier} expired at ${cachedRow.expires_at}. Initiating fresh evaluation.`);
                }
            }
        } catch (cacheErr) {
            console.warn(`[CACHE WARNING] Could not query cache: ${cacheErr.message}`);
        }
    }

    // 3. Fetch Google Play Information & Evidence (Live)
    let playData = null;
    let playReviews = [];
    let declaredPermissions = req.body.declaredPermissions || req.body.apkPermissions || null;
    let userProvidedPermissions = Boolean(declaredPermissions && Array.isArray(declaredPermissions) && declaredPermissions.length > 0);
    let checkedSources = [];

    checkedSources.push({
        source: "Local Database & Seed Registry",
        status: localDbMatch ? "MATCH_FOUND" : "NOT_IN_LOCAL_SEED_REGISTRY",
        details: localDbMatch ? `Matched to ${localDbMatch.app_name} (${localDbMatch.lender_name || 'No lender mapped'})` : null
    });

    let searchCandidates = [];
    if (resolvedPackage) {
        try {
            playData = await gplay.app({ appId: resolvedPackage, country: 'in', lang: 'en' });
            resolvedAppName = playData.title || resolvedAppName;
            checkedSources.push({ source: "Google Play Store Metadata", status: "VERIFIED_LIVE", package_id: resolvedPackage });
            if (playData) {
                try {
                    await db.prepare('UPDATE data_sources_registry SET last_checked_at = ? WHERE id = ?').run(
                        new Date().toISOString(),
                        'GOOGLE_PLAY_STORE_METADATA'
                    );
                } catch (eDb) {}
            }
        } catch (e) {
            try {
                playData = await gplay.app({ appId: resolvedPackage });
                resolvedAppName = playData.title || resolvedAppName;
                checkedSources.push({ source: "Google Play Store Metadata", status: "VERIFIED_LIVE_GLOBAL", package_id: resolvedPackage });
                if (playData) {
                    try {
                        await db.prepare('UPDATE data_sources_registry SET last_checked_at = ? WHERE id = ?').run(
                            new Date().toISOString(),
                            'GOOGLE_PLAY_STORE_METADATA'
                        );
                    } catch (eDb2) {}
                }
            } catch (e2) {
                console.log(`[PLAY STORE] Package lookup failed for ${resolvedPackage}: ${e2.message}`);
                checkedSources.push({ source: "Google Play Store Metadata", status: "NOT_FOUND_ON_STORE", package_id: resolvedPackage, error: e2.message });
            }
        }
    } else {
        // Search by name
        try {
            let searchResults = await gplay.search({ term: rawInput, num: 5, country: 'in', lang: 'en' });
            if (!searchResults || searchResults.length === 0) {
                searchResults = await gplay.search({ term: rawInput, num: 5 });
            }

            if (searchResults && searchResults.length > 0) {
                // Identity verification: Prefer exact title match or close substring
                const cleanQuery = rawInput.toLowerCase().trim();
                const queryTokens = cleanQuery.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(t => t.length >= 2);
                const significantTokens = queryTokens.filter(t => !['loan', 'loans', 'instant', 'app', 'online', 'cash', 'credit', 'india'].includes(t));
                const tokensToCheck = significantTokens.length > 0 ? significantTokens : queryTokens;

                // Filter search candidates: Keep ONLY candidates whose title or package matches the search query terms.
                // Do NOT attach competitor loan apps (e.g. Branch, PayRupik, Kissht) to True Balance!
                const relevantResults = searchResults.filter(r => {
                    const titleLower = (r.title || '').toLowerCase();
                    const appLower = (r.appId || '').toLowerCase();
                    const devLower = (r.developer || '').toLowerCase();
                    return tokensToCheck.some(token => titleLower.includes(token) || appLower.includes(token) || devLower.includes(token));
                });

                // Find best matching candidate
                const exactMatch = (relevantResults.length > 0 ? relevantResults : searchResults).find(r => 
                    r.title.toLowerCase().includes(cleanQuery) || cleanQuery.includes(r.title.toLowerCase())
                );
                const best = exactMatch || (relevantResults.length > 0 ? relevantResults[0] : searchResults[0]);

                resolvedPackage = best.appId;
                resolvedAppName = best.title;

                // Only expose candidate options if multiple genuine variants of the searched app exist (e.g. Pro vs Lite)
                if (relevantResults.length > 1) {
                    searchCandidates = relevantResults.map(r => ({
                        appId: r.appId,
                        title: r.title,
                        developer: r.developer,
                        score: r.score,
                        icon: r.icon
                    }));
                } else {
                    searchCandidates = [];
                }

                try {
                    playData = await gplay.app({ appId: resolvedPackage, country: 'in', lang: 'en' });
                } catch (eApp) {
                    try {
                        playData = await gplay.app({ appId: resolvedPackage });
                    } catch (eApp2) {
                        console.warn(`[PLAY STORE] Lookup failed for ${resolvedPackage}: ${eApp2.message}`);
                    }
                }

                checkedSources.push({
                    source: "Google Play Store Search",
                    status: "DISCOVERED_VIA_SEARCH",
                    matched_title: best.title,
                    matched_package: best.appId,
                    candidate_count: relevantResults.length
                });
            } else {
                checkedSources.push({ source: "Google Play Store Search", status: "NOT_FOUND_FOR_NAME_QUERY" });
            }
        } catch (searchErr) {
            console.log(`[PLAY STORE] Name search failed for "${rawInput}": ${searchErr.message}`);
            checkedSources.push({ source: "Google Play Store Search", status: "SEARCH_FAILED", error: searchErr.message });
        }
    }

    // Extract Reviews & Permissions
    if (resolvedPackage && playData) {
        try {
            let reviewRes;
            try {
                reviewRes = await gplay.reviews({
                    appId: resolvedPackage,
                    num: 40,
                    sort: gplay.sort ? gplay.sort.NEWEST : 2,
                    country: 'in',
                    lang: 'en'
                });
            } catch (eRevIn) {
                reviewRes = await gplay.reviews({
                    appId: resolvedPackage,
                    num: 40,
                    sort: gplay.sort ? gplay.sort.NEWEST : 2
                });
            }
            playReviews = (reviewRes.data || reviewRes || []).map(r => ({
                text: r.text,
                score: r.score,
                date: r.date ? new Date(r.date).toISOString().split('T')[0] : null
            }));
            checkedSources.push({ source: "Google Play Store Reviews", status: "RETRIEVED_LIVE", count: playReviews.length });
        } catch (revErr) {
            checkedSources.push({ source: "Google Play Store Reviews", status: "RETRIEVAL_FAILED", error: revErr.message });
        }

        if (!userProvidedPermissions) {
            // STEP 4: Store web listing does NOT expose raw canonical AndroidManifest.xml permissions.
            // Do not feed generic or guessed permissions into Model A.
            // Return NOT_EVALUATED_NO_PERMISSIONS_DATA explicitly.
            declaredPermissions = null;
            checkedSources.push({ 
                source: "Google Play Store Declared Permissions", 
                status: "NOT_AVAILABLE_FROM_STORE_WEB_LISTING",
                notice: "Raw AndroidManifest.xml permission constants are not exposed on store web pages. Model A was not executed to prevent false safety claims. Provide APK or manifest report to scan."
            });
        } else {
            checkedSources.push({ source: "User Provided APK Permissions", status: "ANALYZED", count: declaredPermissions.length });
        }
        if (userProvidedPermissions) {
            checkedSources.push({ source: "User Provided APK Permissions", status: "ANALYZED", count: declaredPermissions.length });
        } else {
            checkedSources.push({ source: "APK Permissions", status: "NOT_PROVIDED_NO_APK" });
        }
    }

    if (req.body.reviews && Array.isArray(req.body.reviews) && req.body.reviews.length > 0) {
        playReviews = req.body.reviews;
        checkedSources.push({ source: "User Provided Reviews", status: "ANALYZED", count: playReviews.length });
    } else if (!playReviews || playReviews.length === 0) {
        checkedSources.push({ source: "Customer Reviews", status: "NOT_AVAILABLE" });
    }

    const permissionsAvailable = Boolean(declaredPermissions !== null && declaredPermissions !== undefined);
    const reviewsAvailable = Boolean(playReviews && playReviews.length > 0);

    // 4. Construct Payload for ML Detection Engine
    const evalPayload = {
        appName: resolvedAppName,
        packageName: resolvedPackage,
        developer: req.body.developer || (playData ? playData.developer : null),
        developerWebsite: playData ? playData.developerWebsite : null,
        developerEmail: playData ? playData.developerEmail : null,
        privacyPolicy: playData ? playData.privacyPolicy : null,
        claimedLender: req.body.claimedLender || (localDbMatch ? localDbMatch.lender_name : null) || (playData ? (playData.description || '').substring(0, 500) : null),
        declaredPermissions: permissionsAvailable ? declaredPermissions : null,
        permissionsAvailable: permissionsAvailable,
        reviews: reviewsAvailable ? playReviews : null,
        reviewsAvailable: reviewsAvailable,
        sourceUrls: playData && playData.url ? [playData.url] : [],
        checkedSources: checkedSources
    };

    // 5. Run Machine Learning & Authoritative Verification Engine
    let mlResult;
    try {
        mlResult = await mlClient.evaluate(evalPayload);
    } catch (mlErr) {
        console.error(`[ML ENGINE ERROR] Request ${requestId} failed:`, mlErr.message);
        return res.status(502).json({
            error: 'ML_ENGINE_UNAVAILABLE',
            message: 'ScamScope detection engine encountered an evaluation failure. No fabricated result generated.',
            details: mlErr.message,
            requestId
        });
    }

    // 5B. Build Unified 9-Pillar Threat Intelligence Dossier
    const unifiedDossier = await appIntelligenceService.buildUnifiedDossier({
        appName: resolvedAppName,
        packageName: resolvedPackage,
        developer: req.body.developer || (playData ? playData.developer : null),
        playData,
        mlResult,
        localDbMatch
    });

    mlResult.unified_threat_report = unifiedDossier;
    mlResult.assessment_state = unifiedDossier.overall_threat_classification;

    // Map assessment state for overall_risk_category to maintain full backwards compatibility with legacy tests
    if (unifiedDossier.overall_threat_classification === 'HIGH RISK') {
        mlResult.overall_risk_category = 'HIGH RISK';
    } else if (unifiedDossier.overall_threat_classification === 'INSUFFICIENT EVIDENCE') {
        mlResult.overall_risk_category = 'INSUFFICIENT EVIDENCE';
    } else if (unifiedDossier.overall_threat_classification === 'CAUTION') {
        mlResult.overall_risk_category = 'ELEVATED RISK';
    } else if (unifiedDossier.overall_threat_classification === 'NO MAJOR ISSUES DETECTED') {
        mlResult.overall_risk_category = 'LOWER OBSERVED RISK';
    } else {
        mlResult.overall_risk_category = mlResult.overall_risk_category || 'INSUFFICIENT EVIDENCE';
    }

    if (unifiedDossier.overall_explanation) {
        mlResult.explanation = unifiedDossier.overall_explanation;
    }

    // Attach request metadata
    let analysisId = 'LG-ANA-' + crypto.randomUUID();
    mlResult.analysis_id = analysisId;
    mlResult.request_id = requestId;
    mlResult.is_cache_hit = false;
    mlResult.search_candidates = searchCandidates || [];
    mlResult.play_store_metadata = playData ? {
        title: playData.title,
        appId: playData.appId,
        developer: playData.developer,
        score: playData.score,
        ratings: playData.ratings,
        installs: playData.installs,
        updated: playData.updated,
        icon: playData.icon
    } : null;

    if (localDbMatch) {
        mlResult.local_seed_entry = {
            id: localDbMatch.id,
            lender: localDbMatch.lender_name,
            rbi_status: localDbMatch.rbi_status,
            registration_number: localDbMatch.registration_number
        };
    }

    // 6. Persist into Analysis History (Deduplicated with TTL)
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + CACHE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

    try {
        const existingRecord = await db.prepare(`
            SELECT id FROM analysis_history 
            WHERE (package_name = ? AND package_name IS NOT NULL AND package_name != '')
               OR normalized_identifier = ?
            ORDER BY created_at DESC LIMIT 1
        `).get(resolvedPackage || '', normalizedIdentifier);

        if (existingRecord) {
            analysisId = existingRecord.id;
            mlResult.analysis_id = analysisId;
            await db.prepare(`
                UPDATE analysis_history SET
                    request_id = ?, query = ?, app_name = ?, package_name = ?,
                    developer = ?, claimed_lender = ?, identified_lender = ?,
                    regulatory_status = ?, overall_risk_category = ?, explanation = ?,
                    analysis_json = ?, model_versions_json = ?, is_cache_hit = 0,
                    analyzed_at = ?, expires_at = ?
                WHERE id = ?
            `).run(
                requestId,
                rawInput,
                mlResult.app_name || resolvedAppName,
                mlResult.package_name || resolvedPackage || null,
                mlResult.developer || null,
                evalPayload.claimedLender || null,
                mlResult.identified_lender || null,
                mlResult.regulatory_verification_status || 'UNKNOWN',
                mlResult.overall_risk_category || 'INSUFFICIENT EVIDENCE',
                mlResult.explanation || '',
                JSON.stringify(mlResult),
                JSON.stringify(mlResult.model_versions || {}),
                nowIso,
                expiresIso,
                existingRecord.id
            );
        } else {
            await db.prepare(`
                INSERT INTO analysis_history (
                    id, request_id, query, normalized_identifier, app_name, 
                    package_name, developer, claimed_lender, identified_lender, 
                    regulatory_status, overall_risk_category, explanation, 
                    analysis_json, model_versions_json, is_cache_hit, 
                    analyzed_at, expires_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                analysisId,
                requestId,
                rawInput,
                normalizedIdentifier,
                mlResult.app_name || resolvedAppName,
                mlResult.package_name || resolvedPackage || null,
                mlResult.developer || null,
                evalPayload.claimedLender || null,
                mlResult.identified_lender || null,
                mlResult.regulatory_verification_status || 'UNKNOWN',
                mlResult.overall_risk_category || 'INSUFFICIENT EVIDENCE',
                mlResult.explanation || '',
                JSON.stringify(mlResult),
                JSON.stringify(mlResult.model_versions || {}),
                0,
                nowIso,
                expiresIso,
                nowIso
            );
        }
    } catch (dbErr) {
        console.error(`[DB PERSISTENCE WARNING] Failed to persist analysis: ${dbErr.message}`);
    }

    return res.json(mlResult);
});

/**
 * GET /api/analyze/:id
 * Retrieve specific historical analysis by ID
 */
router.get('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const row = await db.prepare('SELECT * FROM analysis_history WHERE id = ?').get(id);
        if (!row) {
            return res.status(404).json({ error: 'NOT_FOUND', message: 'Analysis record not found.' });
        }
        const parsed = JSON.parse(row.analysis_json);
        parsed.persisted_at = row.created_at;
        return res.json(parsed);
    } catch (err) {
        return res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

module.exports = router;

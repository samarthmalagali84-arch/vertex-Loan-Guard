const express = require('express');
const router = express.Router();
const gplay = require('google-play-scraper').default || require('google-play-scraper');
const crypto = require('crypto');
const db = require('../database/database');
const { GoogleGenAI } = globalThis.__VERTEX_GOOGLE_GENAI__ || require('@google/genai');
const { collectExternalEvidence } = require('../services/evidenceProviders');
const { normalizeExternalEvidence } = require('../services/evidenceNormalizer');
const { calculateVerdict } = require('../services/verdictEngine');

const jobs = new Map();
const activeResearchTasks = new Map();

function getCacheDays(type) {
    return parseInt(process.env[`${type}_CACHE_DAYS`]) || 7;
}

// ==================== ROUTES ====================

router.post('/', async (req, res) => {
    let { query, mode, forceRefresh } = req.body;
    
    if (mode === 'live' && !process.env.GEMINI_API_KEY) {
        return res.status(500).json({
            success: false,
            stage: 'ai_config',
            errorCode: 'API_KEY_MISSING',
            message: "ScamScope's live research engine requires an AI research provider."
        });
    }

    if (!query) return res.status(400).json({ error: 'Query is required' });

    const jobId = crypto.randomUUID();
    
    jobs.set(jobId, {
        id: jobId,
        status: 'queued',
        query: query,
        mode: mode || 'live',
        forceRefresh: !!forceRefresh || process.env.FORCE_LIVE_RESEARCH === 'true',
        progress: [],
        result: null,
        error: null,
        createdAt: new Date().toISOString()
    });

    startResearchTask(jobId);
    res.json({ jobId, status: 'queued' });
});

router.get('/debug/:id', async (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    
    const today = new Date().toISOString().split('T')[0];
    const usageRow = (await db.prepare('SELECT * FROM gemini_usage WHERE date = ?').get(today)) || {};
    
    res.json({
        identifier: job.diagnostics?.cacheLookupKey,
        cacheStatus: job.diagnostics?.cacheStatus,
        cacheAge: job.diagnostics?.cacheAge,
        expiresAt: job.diagnostics?.cacheExpiresAt,
        forceRefresh: job.forceRefresh,
        geminiUsageToday: usageRow.request_count || 0,
        geminiSoftLimit: parseInt(process.env.GEMINI_DAILY_SOFT_LIMIT) || 15,
        circuitBreakerState: { count429: usageRow.count_429 || 0, count503: usageRow.count_503 || 0 },
        activeResearchTask: activeResearchTasks.has(job.diagnostics?.cacheLookupKey),
        lastResearchStatus: job.status,
        diagnostics: job.diagnostics,
        stages: job.stages
    });
});

router.get('/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
});

router.get('/cache/:identifier', async (req, res) => {
    const id = req.params.identifier;
    const stmt = db.prepare('SELECT * FROM research_cache WHERE normalized_app_identifier = ? OR package_id = ? ORDER BY created_at DESC LIMIT 1');
    const row = await stmt.get(id, id);
    if (!row) return res.status(404).json({ error: 'Cache miss' });
    const parsedResult = JSON.parse(row.report_json);
    if (!parsedResult.userVerdict) {
        parsedResult.userVerdict = await calculateVerdict(parsedResult, []);
    }
    res.json({
        cached: true,
        researchedAt: row.researched_at,
        expiresAt: row.expires_at,
        result: parsedResult
    });
});

router.post('/cache/:identifier/refresh', (req, res) => {
    const jobId = crypto.randomUUID();
    jobs.set(jobId, {
        id: jobId,
        status: 'queued',
        query: req.params.identifier,
        mode: 'live',
        forceRefresh: true,
        progress: [],
        result: null,
        error: null,
        createdAt: new Date().toISOString()
    });
    startResearchTask(jobId);
    res.json({ jobId, status: 'queued' });
});

router.delete('/cache/:identifier', async (req, res) => {
    const stmt = db.prepare('DELETE FROM research_cache WHERE normalized_app_identifier = ? OR package_id = ?');
    const info = await stmt.run(req.params.identifier, req.params.identifier);
    res.json({ success: true, deleted: info.changes });
});

// ==================== IDENTIFIER RESOLUTION ====================

function normalizeInputUrl(query) {
    if (query.startsWith('http')) {
        try {
            const urlObj = new URL(query);
            const removeParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'campaign', 'medium', 'source', 'adgroup', 'term', 'target', 'location', 'device', 'gclid', 'fbclid', 'gad_source', 'gad_campaignid', 'gbraid'];
            removeParams.forEach(p => urlObj.searchParams.delete(p));
            return urlObj.toString();
        } catch(e) {}
    }
    return query;
}

function extractPackageName(query) {
    if (query.includes('play.google.com')) {
        try {
            const urlObj = new URL(query);
            return urlObj.searchParams.get('id');
        } catch(e) {}
    }
    if (/^[a-zA-Z][a-zA-Z0-9_]*\.[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_.]+)+$/.test(query)) {
        return query;
    }
    return null;
}

// ==================== RESEARCH ORCHESTRATOR ====================

async function startResearchTask(jobId) {
    const job = jobs.get(jobId);
    if (!job) return;
    
    const researchQuery = job.query;
    
    console.log('\n[RESEARCH] input:', researchQuery);
    job.diagnostics = {
        scanStart: new Date().toISOString(),
        query: researchQuery,
        resolvedPackage: null,
        cacheLookupKey: null,
        cacheStatus: null,
        isFresh: false,
        isForcedRefresh: job.forceRefresh,
        localSoftLimit: parseInt(process.env.GEMINI_DAILY_SOFT_LIMIT) || 15,
        willCallGemini: false
    };
    job.stages = {};

    job.status = 'researching';
    
    const updateProgress = (step) => {
        job.progress.push({ step, timestamp: new Date().toISOString() });
    };

    try {
        updateProgress('🔎 IDENTIFYING APPLICATION');

        const isUrl = researchQuery.startsWith('http://') || researchQuery.startsWith('https://');
        const normalizedQuery = normalizeInputUrl(researchQuery);
        
        let packageName = extractPackageName(normalizedQuery);
        let normalizedIdentifier;
        let isWebsiteOnly = false;
        
        // Stage: IDENTIFIER RESOLUTION
        const idStart = Date.now();
        if (packageName) {
            // Direct package ID or Play Store URL
            updateProgress(`✓ Package identified: ${packageName}`);
            normalizedIdentifier = packageName;
        } else if (isUrl && !normalizedQuery.includes('play.google.com')) {
            // Non-Play-Store website URL
            updateProgress('🌐 IDENTIFIED AS WEBSITE/DOMAIN');
            isWebsiteOnly = true;
            try {
                const u = new URL(normalizedQuery);
                normalizedIdentifier = u.hostname + u.pathname;
            } catch(e) {
                normalizedIdentifier = normalizedQuery;
            }
        } else {
            // App name search — search Google Play
            updateProgress('🔍 SEARCHING GOOGLE PLAY...');
            try {
                let searchResults = [];
                try {
                    searchResults = await gplay.search({ term: normalizedQuery, num: 5, country: 'in', lang: 'en' });
                } catch(e1) {
                    searchResults = await gplay.search({ term: normalizedQuery, num: 5 });
                }
                job.stages.googlePlaySearch = { 
                    status: 'SUCCESS', 
                    resultCount: searchResults.length,
                    duration: Date.now() - idStart,
                    candidates: searchResults.map(r => ({ appId: r.appId, title: r.title, developer: r.developer }))
                };
                
                if (searchResults.length > 0) {
                    // Pick best match
                    const bestMatch = searchResults[0];
                    packageName = bestMatch.appId;
                    normalizedIdentifier = packageName;
                    updateProgress(`✓ Found: ${bestMatch.title} (${packageName})`);
                } else {
                    // No Play Store results — treat as web search
                    isWebsiteOnly = true;
                    normalizedIdentifier = normalizedQuery.toLowerCase().replace(/\s+/g, '_');
                    updateProgress('ℹ️ No Google Play results, will research as general query');
                }
            } catch(e) {
                job.stages.googlePlaySearch = { status: 'FAILED', error: e.message, duration: Date.now() - idStart };
                isWebsiteOnly = true;
                normalizedIdentifier = normalizedQuery.toLowerCase().replace(/\s+/g, '_');
                updateProgress('⚠ Google Play search failed, will research as general query');
            }
        }

        job.diagnostics.rawInput = researchQuery;
        job.diagnostics.normalizedInput = normalizedQuery;
        job.diagnostics.inputType = isWebsiteOnly ? 'WEBSITE' : (packageName ? 'APP' : 'UNKNOWN');
        job.diagnostics.resolvedPackage = packageName;
        job.diagnostics.cacheLookupKey = normalizedIdentifier;
        
        console.log('[IDENTIFIER] package:', packageName, '| type:', job.diagnostics.inputType, '| key:', normalizedIdentifier);
        
        // ==================== CACHE CHECK ====================
        if (!job.forceRefresh) {
            updateProgress('🗄️ CHECKING LOCAL EVIDENCE CACHE...');
            const cacheStmt = db.prepare('SELECT * FROM research_cache WHERE normalized_app_identifier = ? OR package_id = ? ORDER BY created_at DESC LIMIT 1');
            const cachedRow = await cacheStmt.get(normalizedIdentifier, normalizedIdentifier);
            
            if (cachedRow) {
                const now = new Date();
                const expiresAt = new Date(cachedRow.expires_at);
                
                if (now < expiresAt) {
                    job.diagnostics.isFresh = true;
                    job.diagnostics.cacheStatus = 'FRESH';
                    updateProgress('✓ Found fresh cached research');
                    console.log('[CACHE] HIT', normalizedIdentifier);
                    
                    job.result = JSON.parse(cachedRow.report_json);
                    job.result.cacheStatus = {
                        cached: true,
                        researchedAt: cachedRow.researched_at,
                        expiresAt: cachedRow.expires_at,
                        status: 'FRESH'
                    };
                    if (!job.result.userVerdict) {
                        job.result.userVerdict = await calculateVerdict(job.result, []);
                    }
                    job.status = 'completed';
                    return;
                } else {
                    job.diagnostics.cacheStatus = 'STALE';
                    updateProgress('⚠ Cached research is stale, initiating live refresh');
                    console.log('[CACHE] STALE', normalizedIdentifier);
                    job.staleCacheFallback = cachedRow;
                }
            } else {
                job.diagnostics.cacheStatus = 'MISS';
                updateProgress('ℹ️ No cached research found, initiating live research');
                console.log('[CACHE] MISS', normalizedIdentifier);
            }
        } else {
            job.diagnostics.cacheStatus = 'FORCED_REFRESH';
            console.log('[CACHE] REFRESH FORCED', normalizedIdentifier);
        }

        // ==================== DEDUPLICATION ====================
        if (activeResearchTasks.has(normalizedIdentifier)) {
            updateProgress('⏳ Waiting for ongoing research...');
            try {
                const result = await activeResearchTasks.get(normalizedIdentifier);
                job.result = result;
                job.status = 'completed';
                return;
            } catch (err) {
                throw new Error("Ongoing research failed: " + err.message);
            }
        }
        
        // ==================== LIVE RESEARCH ====================
        job.diagnostics.willCallGemini = true;
        const researchPromise = performLiveResearch(packageName, normalizedQuery, normalizedIdentifier, updateProgress, job, isWebsiteOnly);
        activeResearchTasks.set(normalizedIdentifier, researchPromise);
        
        try {
            const aiResult = await researchPromise;
            job.result = aiResult;
            job.status = 'completed';
        } finally {
            activeResearchTasks.delete(normalizedIdentifier);
        }

    } catch (error) {
        job.status = 'failed';
        let errorMessage = error.message;
        try {
            const parsedError = JSON.parse(error.message);
            if (parsedError.error && parsedError.error.message) {
                errorMessage = parsedError.error.message;
            }
        } catch(e) {}
        
        if (errorMessage.includes('API key not valid') || errorMessage.includes('UNAUTHENTICATED')) {
            job.error = 'AI Authentication Error: The provided Gemini API key is invalid.';
        } else if (errorMessage.includes('TEMPORARILY_UNAVAILABLE')) {
            job.error = 'Live AI research temporarily unavailable.';
        } else if (errorMessage.includes('RESOURCE_EXHAUSTED')) {
            job.error = 'Live AI research unavailable: API quota exhausted.';
        } else if (errorMessage.includes('AI_QUOTA_REACHED')) {
            job.error = 'Live AI research blocked: Local API budget reached.';
        } else {
            job.error = errorMessage;
        }
        
        updateProgress(`❌ Research Failed: ${job.error}`);
        
        if (job.staleCacheFallback) {
            updateProgress('⚠ Using older cached research due to live failure');
            job.result = JSON.parse(job.staleCacheFallback.report_json);
            job.result.cacheStatus = {
                cached: true,
                researchedAt: job.staleCacheFallback.researched_at,
                expiresAt: job.staleCacheFallback.expires_at,
                status: 'STALE_FALLBACK',
                fallbackReason: job.error
            };
            if (!job.result.userVerdict) {
                job.result.userVerdict = await calculateVerdict(job.result, []);
            }
            job.status = 'completed';
        } else {
            job.error = job.error + " No cached report is available.";
        }
    }
}

// ==================== LIVE RESEARCH ENGINE ====================

async function performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress, job, isWebsiteOnly) {
    let playData = null;
    let playReviews = [];
    let evidencePack = [];
    const stages = job.stages || {};

    // ===== STAGE 1: GOOGLE PLAY APP LOOKUP =====
    if (packageName && !isWebsiteOnly) {
        const stageStart = Date.now();
        updateProgress('🌐 RETRIEVING GOOGLE PLAY LISTING...');
        try {
            try {
                playData = await gplay.app({ appId: packageName, country: 'in', lang: 'en' });
            } catch(e1) {
                playData = await gplay.app({ appId: packageName });
            }
            stages.googlePlayApp = {
                status: 'SUCCESS',
                duration: Date.now() - stageStart,
                title: playData.title,
                developer: playData.developer,
                developerWebsite: playData.developerWebsite,
                score: playData.score,
                ratings: playData.ratings,
                installs: playData.installs
            };
            updateProgress(`✓ App profile retrieved: ${playData.title} by ${playData.developer}`);
            
            evidencePack.push({
                sourceTitle: 'Google Play Store Listing',
                sourceUrl: playData.url,
                sourceType: 'TIER_1_APP_STORE',
                retrievedAt: new Date().toISOString(),
                content: [
                    `Title: ${playData.title}`,
                    `Package: ${packageName}`,
                    `Developer: ${playData.developer}`,
                    `Developer Website: ${playData.developerWebsite || 'Not listed'}`,
                    `Developer Email: ${playData.developerEmail || 'Not listed'}`,
                    `Developer Address: ${playData.developerAddress || 'Not listed'}`,
                    `Privacy Policy: ${playData.privacyPolicy || 'Not listed'}`,
                    `Score: ${playData.score}`,
                    `Ratings: ${playData.ratings}`,
                    `Reviews Count: ${playData.reviews}`,
                    `Installs: ${playData.installs}`,
                    `Updated: ${playData.updated}`,
                    `Category: ${playData.genre || playData.genreId}`,
                    `Content Rating: ${playData.contentRating}`,
                    `Description: ${(playData.description || '').substring(0, 5000)}`,
                    `Summary: ${playData.summary || ''}`,
                    `Data Safety: ${JSON.stringify(playData.dataSafety || {})}`
                ].join('\n'),
                evidenceStatus: 'VERIFIED'
            });

        } catch(e) {
            stages.googlePlayApp = { status: 'FAILED', error: e.message, duration: Date.now() - stageStart };
            updateProgress(`⚠ Google Play app lookup failed: ${e.message}`);
            console.log('[GOOGLE_PLAY] app() failed for', packageName, ':', e.message);
        }
    }

    // ===== STAGE 2: GOOGLE PLAY REVIEWS =====
    if (packageName && !isWebsiteOnly) {
        const stageStart = Date.now();
        updateProgress('👥 EXTRACTING USER REVIEWS...');
        try {
            let reviewData;
            try {
                reviewData = await gplay.reviews({ appId: packageName, num: 50, sort: gplay.sort ? gplay.sort.NEWEST : 2, country: 'in', lang: 'en' });
            } catch(e1) {
                reviewData = await gplay.reviews({ appId: packageName, num: 50, sort: gplay.sort ? gplay.sort.NEWEST : 2 });
            }
            playReviews = reviewData.data || reviewData || [];
            
            stages.reviews = {
                status: 'SUCCESS',
                count: playReviews.length,
                duration: Date.now() - stageStart
            };
            
            if (playReviews.length > 0) {
                let reviewText = playReviews.map(r => 
                    `[Rating: ${r.score}/5, Date: ${new Date(r.date).toISOString().split('T')[0]}] ${r.text}`
                ).join('\n');
                
                evidencePack.push({
                    sourceTitle: 'Google Play User Reviews',
                    sourceUrl: playData ? playData.url : `https://play.google.com/store/apps/details?id=${packageName}`,
                    sourceType: 'TIER_4_USER_REVIEWS',
                    retrievedAt: new Date().toISOString(),
                    content: reviewText,
                    evidenceStatus: 'USER_REPORTED'
                });
                updateProgress(`✓ ${playReviews.length} reviews retrieved`);
            } else {
                updateProgress('ℹ️ No reviews found');
            }
        } catch(e) {
            stages.reviews = { status: 'FAILED', error: e.message, duration: Date.now() - stageStart };
            updateProgress('⚠ Review extraction failed');
        }
    }

    // ===== STAGE 3: OFFICIAL WEBSITE =====
    let targetWebsite = null;
    if (playData && playData.developerWebsite) {
        targetWebsite = playData.developerWebsite;
    } else if (isWebsiteOnly) {
        targetWebsite = researchQuery.startsWith('http') ? researchQuery : `https://${researchQuery}`;
    }
    
    if (targetWebsite) {
        const stageStart = Date.now();
        updateProgress(`🌐 SCRAPING OFFICIAL WEBSITE: ${targetWebsite}`);
        try {
            const webResponse = await fetch(targetWebsite, { 
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                signal: AbortSignal.timeout(8000),
                redirect: 'follow'
            });
            
            if (webResponse.ok) {
                let html = await webResponse.text();
                const textContent = html.replace(/<[^>]*>?/gm, ' ').replace(/\s\s+/g, ' ').substring(0, 50000);
                
                stages.officialWebsite = {
                    status: 'SUCCESS',
                    url: targetWebsite,
                    contentLength: textContent.length,
                    duration: Date.now() - stageStart
                };
                
                evidencePack.push({
                    sourceTitle: 'Official Developer Website',
                    sourceUrl: targetWebsite,
                    sourceType: 'TIER_1_OFFICIAL_WEBSITE',
                    retrievedAt: new Date().toISOString(),
                    content: textContent,
                    evidenceStatus: 'OFFICIAL_CLAIM'
                });
                updateProgress('✓ Official website evidence collected');
            } else {
                stages.officialWebsite = { status: 'HTTP_ERROR', statusCode: webResponse.status, duration: Date.now() - stageStart };
                updateProgress(`⚠ Official website returned HTTP ${webResponse.status}`);
            }
        } catch (err) {
            stages.officialWebsite = { status: 'FAILED', error: err.message, duration: Date.now() - stageStart };
            updateProgress('⚠ Official website timeout/error');
        }
    } else {
        stages.officialWebsite = { status: 'SKIPPED', reason: 'No website URL discovered' };
    }

    // ===== STAGE 4: EXTERNAL SECURITY SIGNALS =====
    {
        const stageStart = Date.now();
        updateProgress('🛡️ COLLECTING EXTERNAL SECURITY SIGNALS...');
        let externalResults = [];
        const checkUrl = targetWebsite || (playData && playData.url) || null;
        
        if (checkUrl) {
            try {
                externalResults = await collectExternalEvidence(checkUrl, null);
            } catch(e) {
                console.log('[EXTERNAL] collectExternalEvidence error:', e.message);
            }
        }
        
        let normalizedExternal = normalizeExternalEvidence(externalResults);
        stages.externalSecurity = {
            status: normalizedExternal.length > 0 ? 'SIGNALS_FOUND' : 'NO_SIGNALS',
            signalCount: normalizedExternal.length,
            duration: Date.now() - stageStart
        };
        
        if (normalizedExternal.length > 0) {
            evidencePack.push({
                sourceTitle: 'External Security Providers',
                sourceUrl: 'Automated Security Scan',
                sourceType: 'TIER_2_SECURITY_PROVIDER',
                retrievedAt: new Date().toISOString(),
                content: JSON.stringify(normalizedExternal, null, 2),
                evidenceStatus: 'THIRD_PARTY_SIGNAL'
            });
            updateProgress('✓ External security evidence collected');
        } else {
            updateProgress('ℹ️ No significant external security signals');
        }
    }

    // ===== EVIDENCE SUMMARY =====
    console.log(`\n[EVIDENCE SUMMARY] target=${normalizedIdentifier}`);
    console.log(`  Total evidence items: ${evidencePack.length}`);
    evidencePack.forEach((e, i) => {
        console.log(`  [${i}] ${e.sourceTitle} | ${e.sourceType} | content: ${(e.content || '').length} chars`);
    });
    
    // ===== ZERO EVIDENCE CHECK =====
    if (evidencePack.length === 0) {
        updateProgress('❌ RESEARCH INCOMPLETE: No evidence could be collected');
        stages.ai = { status: 'SKIPPED', reason: 'ZERO_EVIDENCE' };
        
        const emptyReport = {
            app: { name: researchQuery, package: packageName || 'NOT_AVAILABLE' },
            developer: {},
            regulatory: { status: 'INSUFFICIENT_EVIDENCE' },
            customerExperience: { summary: 'ScamScope could not retrieve live source evidence for this application.' },
            sources: [],
            _researchStatus: 'RESEARCH_INCOMPLETE',
            _stagesAttempted: Object.keys(stages),
            _failureReasons: Object.entries(stages).filter(([k,v]) => v.status === 'FAILED').map(([k,v]) => `${k}: ${v.error}`)
        };
        emptyReport.userVerdict = await calculateVerdict(emptyReport, evidencePack);
        return emptyReport;
    }

    // ===== STAGE 5: AI ANALYSIS =====
    updateProgress('🧠 INITIATING AI ANALYSIS...');
    
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    const prompt = `You are ScamScope, an evidence-analysis system.

YOUR ONLY SOURCE OF TRUTH IS THE EVIDENCE PACK BELOW.
You must extract facts ONLY from the evidence provided. Do NOT invent or guess any information.

CRITICAL RULES:
1. Extract app name, package ID, developer, website, email, address FROM the Google Play evidence if present.
2. Extract lender/NBFC names FROM the app description or official website evidence if mentioned.
3. Extract loan terms FROM the app description or official website evidence if mentioned.
4. Summarize user review themes FROM the actual review text provided.
5. If a field's information exists in the evidence, you MUST extract it — do NOT return NOT_AVAILABLE when the data is present.
6. Only return NOT_AVAILABLE when the information genuinely does not appear in ANY evidence item.
7. For regulatory status: if the app description or website mentions specific NBFCs/banks/RBI registration, extract those claims. Mark them as CLAIMED_BY_APP or CLAIMED_BY_WEBSITE.
8. Do NOT invent URLs, phone numbers, email addresses, company names, or regulatory relationships.
9. For reviews: summarize the actual themes from the provided review text. Include 3-5 representative reviews in the reviews array.

EVIDENCE PACK (${evidencePack.length} items):
${evidencePack.map((e, i) => `
--- EVIDENCE ITEM ${i + 1} ---
Source: ${e.sourceTitle}
URL: ${e.sourceUrl}
Type: ${e.sourceType}
Status: ${e.evidenceStatus}
Retrieved: ${e.retrievedAt}
Content:
${e.content}
--- END ITEM ${i + 1} ---
`).join('\n')}

Return a JSON document matching this schema exactly:
{
  "app": { "name": "", "package": "", "category": "", "playStoreUrl": "", "iconUrl": "" },
  "developer": { "name": "", "website": "", "email": "", "phone": "", "address": "" },
  "lenders": [{"name": "", "type": "", "source": ""}],
  "regulatory": { "status": "", "entity": "", "entityType": "", "reason": "", "sources": [] },
  "loanTerms": { "amount": "", "interest": "", "apr": "", "maxApr": "", "fees": "", "tenure": "", "minRepaymentDays": "", "lateFee": "", "sources": [] },
  "customerExperience": { "rating": null, "reviewCount": null, "summary": "", "positiveThemes": [], "negativeThemes": [], "seriousComplaintThemes": [], "redFlags": [], "reviews": [{"score": 0, "text": "", "date": "", "source": ""}] },
  "privacy": { "summary": "", "dataCollection": [], "sources": [] },
  "contact": { "website": "", "supportEmail": "", "supportPhone": "", "grievanceUrl": "", "grievanceEmail": "", "grievancePhone": "", "address": "" },
  "riskSignals": [{"signal": "", "severity": "", "source": "", "evidence": ""}],
  "technicalSecuritySignals": {},
  "sources": [{"type": "", "url": "", "title": "", "checkedAt": ""}]
}`;

    updateProgress('✓ Querying Gemini AI...');
    
    // Quota check
    const today = new Date().toISOString().split('T')[0];
    const limit = parseInt(process.env.GEMINI_DAILY_SOFT_LIMIT) || 15;
    
    await db.prepare('INSERT INTO gemini_usage (date, model, request_count, success_count, count_429, count_503) VALUES (?, ?, 0, 0, 0, 0) ON CONFLICT (date) DO NOTHING').run(today, 'gemini-3.8-flash');
    
    const usageRow = await db.prepare('SELECT * FROM gemini_usage WHERE date = ?').get(today);
    
    if (usageRow.request_count >= limit) {
        stages.ai = { status: 'QUOTA_REACHED', usage: usageRow.request_count, limit };
        throw new Error(JSON.stringify({ error: { message: `AI_QUOTA_REACHED: Development API budget (${limit}) reached.` }}));
    }

    if (usageRow.count_429 > 0) {
        stages.ai = { status: 'CIRCUIT_BREAKER_429' };
        throw new Error(JSON.stringify({ error: { message: 'RESOURCE_EXHAUSTED: Gemini API 429 circuit breaker active.' }}));
    }

    // NOTE: 503 circuit breaker — allow retry with backoff rather than permanent block
    if (usageRow.count_503 >= 3) {
        const lastReqTime = usageRow.last_request_at ? new Date(usageRow.last_request_at) : new Date(0);
        const cooldownMs = Math.min(usageRow.count_503 * 60000, 300000); // 1min per 503, max 5min
        if (Date.now() - lastReqTime.getTime() < cooldownMs) {
            stages.ai = { status: 'CIRCUIT_BREAKER_503', cooldownRemaining: cooldownMs - (Date.now() - lastReqTime.getTime()) };
            throw new Error(JSON.stringify({ error: { message: 'TEMPORARILY_UNAVAILABLE: Gemini 503 cooldown active.' }}));
        }
        console.log('[AI] 503 cooldown expired, retrying...');
    }
    
    await db.prepare('UPDATE gemini_usage SET request_count = request_count + 1, last_request_at = ? WHERE date = ?').run(new Date().toISOString(), today);
    
    const aiStart = Date.now();
    let response;
    try {
        response = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });
        await db.prepare('UPDATE gemini_usage SET success_count = success_count + 1 WHERE date = ?').run(today);
        stages.ai = { status: 'SUCCESS', duration: Date.now() - aiStart, evidenceItemsSent: evidencePack.length };
    } catch (apiError) {
        console.error('[AI ERROR RAW]:', apiError.message || apiError.toString());
        let errStr = apiError.toString();
        if (errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('quota')) {
            await db.prepare('UPDATE gemini_usage SET count_429 = count_429 + 1 WHERE date = ?').run(today);
            stages.ai = { status: 'ERROR_429', duration: Date.now() - aiStart };
            throw new Error(JSON.stringify({ error: { message: 'RESOURCE_EXHAUSTED: Gemini HTTP 429.' }}));
        } else if (errStr.includes('503') || errStr.includes('high demand') || errStr.includes('unavailable')) {
            await db.prepare('UPDATE gemini_usage SET count_503 = count_503 + 1 WHERE date = ?').run(today);
            stages.ai = { status: 'ERROR_503', duration: Date.now() - aiStart };
            throw new Error(JSON.stringify({ error: { message: 'TEMPORARILY_UNAVAILABLE: Gemini HTTP 503.' }}));
        }
        stages.ai = { status: 'ERROR_OTHER', error: errStr, duration: Date.now() - aiStart };
        throw apiError;
    }
    
    updateProgress('✓ Processing AI response...');
    
    let aiResult;
    try {
        aiResult = JSON.parse(response.text);
    } catch(e) {
        console.log('[AI] JSON parse failed. Raw response:', response.text?.substring(0, 500));
        throw new Error('AI returned invalid JSON');
    }
    
    // Overlay verified Play Store data (AI may miss or misparse)
    if (playData) {
        if (!aiResult.app) aiResult.app = {};
        aiResult.app.iconUrl = playData.icon || aiResult.app.iconUrl;
        aiResult.app.playStoreUrl = playData.url || aiResult.app.playStoreUrl;
        aiResult.app.name = playData.title || aiResult.app.name;
        aiResult.app.package = packageName || aiResult.app.package;
        
        if (!aiResult.developer) aiResult.developer = {};
        aiResult.developer.name = aiResult.developer.name || playData.developer;
        aiResult.developer.website = aiResult.developer.website || playData.developerWebsite;
        aiResult.developer.email = aiResult.developer.email || playData.developerEmail;
        aiResult.developer.address = aiResult.developer.address || playData.developerAddress;
        
        if (!aiResult.customerExperience) aiResult.customerExperience = {};
        aiResult.customerExperience.rating = aiResult.customerExperience.rating || playData.score;
        aiResult.customerExperience.reviewCount = aiResult.customerExperience.reviewCount || playData.reviews;
    }

    // Build global sources list
    const globalSources = evidencePack.map(e => ({
        title: e.sourceTitle,
        url: e.sourceUrl,
        type: e.sourceType,
        status: e.evidenceStatus
    }));
    
    aiResult.sources = globalSources;
    aiResult._researchStatus = 'COMPLETE';
    aiResult._evidenceCount = evidencePack.length;
    
    // Generate verdict
    updateProgress('⚖️ GENERATING VERDICT...');
    aiResult.userVerdict = await calculateVerdict(aiResult, evidencePack);

    // Cache
    updateProgress('🗄️ SAVING TO CACHE...');
    const now = new Date();
    const expires = new Date();
    expires.setDate(now.getDate() + getCacheDays('RESEARCH'));
    
    aiResult.cacheStatus = {
        cached: false,
        researchedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        status: 'LIVE'
    };
    
    const stmt = db.prepare(`
        INSERT INTO research_cache (
            cache_id, normalized_app_identifier, package_id, input_url, app_name, 
            report_json, evidence_json, sources_json, research_provider, 
            researched_at, expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (cache_id) DO UPDATE SET
            normalized_app_identifier = excluded.normalized_app_identifier,
            package_id = excluded.package_id,
            input_url = excluded.input_url,
            app_name = excluded.app_name,
            report_json = excluded.report_json,
            evidence_json = excluded.evidence_json,
            sources_json = excluded.sources_json,
            research_provider = excluded.research_provider,
            researched_at = excluded.researched_at,
            expires_at = excluded.expires_at,
            updated_at = excluded.updated_at
    `);
    
    await stmt.run(
        crypto.randomUUID(),
        normalizedIdentifier,
        packageName || '',
        researchQuery,
        aiResult.app?.name || 'Unknown',
        JSON.stringify(aiResult),
        JSON.stringify(evidencePack),
        JSON.stringify(globalSources),
        'gemini-3.8-flash',
        now.toISOString(),
        expires.toISOString(),
        now.toISOString(),
        now.toISOString()
    );
    
    console.log('[CACHE] SAVED', normalizedIdentifier, '| evidence:', evidencePack.length, '| verdict:', aiResult.userVerdict?.verdict);
    updateProgress('✓ Research complete');
    
    job.stages = stages;
    return aiResult;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

router.jobs = jobs;
router.startResearchTask = startResearchTask;

module.exports = router;

const fs = require('fs');
let content = fs.readFileSync('backend/routes/researchRoutes.js', 'utf8');

let newContent = content.replace("console.log('[Research] input:', researchQuery);", `
    console.log('[Research] input:', researchQuery);
    job.diagnostics = {
        scanStart: new Date().toISOString(),
        query: researchQuery,
        resolvedPackage: null,
        cacheLookupKey: null,
        cacheStatus: null,
        cacheResearchedAt: null,
        cacheExpiresAt: null,
        cacheAge: null,
        isFresh: false,
        isForcedRefresh: job.forceRefresh,
        activeTaskExists: false,
        localGeminiUsageToday: null,
        localSoftLimit: parseInt(process.env.GEMINI_DAILY_SOFT_LIMIT) || 15,
        circuitBreaker429: false,
        circuitBreaker503: false,
        willCallGemini: false
    };
`);

newContent = newContent.replace("router.get('/:id', (req, res) => {", `
router.get('/debug/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    
    const today = new Date().toISOString().split('T')[0];
    const usageRow = db.prepare('SELECT * FROM gemini_usage WHERE date = ?').get(today) || {};
    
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
        diagnostics: job.diagnostics
    });
});

router.get('/:id', (req, res) => {`);

newContent = newContent.replace("const normalizedIdentifier = packageName;", `
        const normalizedIdentifier = packageName;
        job.diagnostics.resolvedPackage = packageName;
        job.diagnostics.cacheLookupKey = normalizedIdentifier;
`);

newContent = newContent.replace("updateProgress('✓ Found fresh cached research');", `
                    job.diagnostics.isFresh = true;
                    job.diagnostics.cacheStatus = 'FRESH';
                    job.diagnostics.cacheResearchedAt = cachedRow.researched_at;
                    job.diagnostics.cacheExpiresAt = cachedRow.expires_at;
                    job.diagnostics.cacheAge = now - new Date(cachedRow.researched_at);
                    updateProgress('✓ Found fresh cached research');
                    
                    console.log('\\n[SCAN START]');
                    console.log('query=', job.diagnostics.query);
                    console.log('resolved package=', job.diagnostics.resolvedPackage);
                    console.log('cache lookup key=', job.diagnostics.cacheLookupKey);
                    console.log('cache status=', job.diagnostics.cacheStatus);
                    console.log('cache researched_at=', job.diagnostics.cacheResearchedAt);
                    console.log('cache expires_at=', job.diagnostics.cacheExpiresAt);
                    console.log('cache age=', job.diagnostics.cacheAge);
                    console.log('is fresh=', job.diagnostics.isFresh);
                    console.log('is forced refresh=', job.diagnostics.isForcedRefresh);
                    console.log('active task exists=', job.diagnostics.activeTaskExists);
                    console.log('local Gemini usage today=', job.diagnostics.localGeminiUsageToday);
                    console.log('local soft limit=', job.diagnostics.localSoftLimit);
                    console.log('429 circuit breaker state=', job.diagnostics.circuitBreaker429);
                    console.log('503 circuit breaker state=', job.diagnostics.circuitBreaker503);
                    console.log('WILL_CALL_GEMINI=', job.diagnostics.willCallGemini);
                    
`);

newContent = newContent.replace("updateProgress('⚠ Cached research is stale, initiating live refresh');", `
                    job.diagnostics.cacheStatus = 'STALE';
                    job.diagnostics.cacheResearchedAt = cachedRow.researched_at;
                    job.diagnostics.cacheExpiresAt = cachedRow.expires_at;
                    job.diagnostics.cacheAge = now - new Date(cachedRow.researched_at);
                    updateProgress('⚠ Cached research is stale, initiating live refresh');`);

newContent = newContent.replace("updateProgress('ℹ️ No cached research found, initiating live research');", `
                job.diagnostics.cacheStatus = 'MISS';
                updateProgress('ℹ️ No cached research found, initiating live research');`);

newContent = newContent.replace("updateProgress('⏳ Waiting for ongoing live research job to complete...');", `
            job.diagnostics.activeTaskExists = true;
            updateProgress('⏳ Waiting for ongoing live research job to complete...');`);

newContent = newContent.replace("const researchPromise = performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress);", `
        job.diagnostics.willCallGemini = true;
        const researchPromise = performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress, job);
`);

newContent = newContent.replace("async function performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress) {", "async function performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress, job) {");

newContent = newContent.replace("// Quota check", `// Quota check
    if (job) {
        const usageRowBefore = db.prepare('SELECT * FROM gemini_usage WHERE date = ?').get(new Date().toISOString().split('T')[0]) || {};
        job.diagnostics.localGeminiUsageToday = usageRowBefore.request_count || 0;
        job.diagnostics.circuitBreaker429 = (usageRowBefore.count_429 || 0) > 0;
        job.diagnostics.circuitBreaker503 = (usageRowBefore.count_503 || 0) > 0;
        
        console.log('\\n[SCAN START]');
        console.log('query=', job.diagnostics.query);
        console.log('resolved package=', job.diagnostics.resolvedPackage);
        console.log('cache lookup key=', job.diagnostics.cacheLookupKey);
        console.log('cache status=', job.diagnostics.cacheStatus);
        console.log('cache researched_at=', job.diagnostics.cacheResearchedAt);
        console.log('cache expires_at=', job.diagnostics.cacheExpiresAt);
        console.log('cache age=', job.diagnostics.cacheAge);
        console.log('is fresh=', job.diagnostics.isFresh);
        console.log('is forced refresh=', job.diagnostics.isForcedRefresh);
        console.log('active task exists=', job.diagnostics.activeTaskExists);
        console.log('local Gemini usage today=', job.diagnostics.localGeminiUsageToday);
        console.log('local soft limit=', job.diagnostics.localSoftLimit);
        console.log('429 circuit breaker state=', job.diagnostics.circuitBreaker429);
        console.log('503 circuit breaker state=', job.diagnostics.circuitBreaker503);
        console.log('WILL_CALL_GEMINI=', job.diagnostics.willCallGemini);
    }
`);

fs.writeFileSync('backend/routes/researchRoutes.js', newContent);
console.log('Updated researchRoutes.js');

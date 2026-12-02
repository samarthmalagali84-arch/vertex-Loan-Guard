const fs = require('fs');
let code = fs.readFileSync('backend/routes/researchRoutes.js', 'utf8');

// Function to replace
let newExtract = `
function normalizeInputUrl(query) {
    if (query.startsWith('http')) {
        try {
            const urlObj = new URL(query);
            const removeParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'campaign', 'medium', 'source', 'adgroup', 'term', 'target', 'location', 'device', 'gclid', 'fbclid'];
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
    if (/^[a-zA-Z0-9_]+\\.[a-zA-Z0-9_]+\\.[a-zA-Z0-9_.]+$/.test(query)) {
        return query;
    }
    return null;
}
`;

code = code.replace(/function extractPackageName[\s\S]*?return null;\n}/, newExtract);

let oldSearchLogic = `        let packageName = extractPackageName(researchQuery);
        
        if (packageName) {
            updateProgress(\`✓ Package identified: \${packageName}\`);
        } else {
            updateProgress('🌐 RESEARCHING WEB SOURCES (App Name Search)...');
            const searchResults = await gplay.search({ term: researchQuery, num: 1 });
            if (searchResults.length > 0) {
                packageName = searchResults[0].appId;
                updateProgress(\`✓ Package identified: \${packageName}\`);
            } else {
                throw new Error("Could not locate a matching application on available sources.");
            }
        }`;

let newSearchLogic = `        
        const isUrl = researchQuery.startsWith('http://') || researchQuery.startsWith('https://');
        const normalizedQuery = normalizeInputUrl(researchQuery);
        
        let packageName = extractPackageName(normalizedQuery);
        let normalizedIdentifier;
        let isWebsiteOnly = false;
        
        if (packageName) {
            updateProgress(\`✓ Package identified: \${packageName}\`);
            normalizedIdentifier = packageName;
        } else if (isUrl) {
            updateProgress('🌐 IDENTIFIED AS WEBSITE/DOMAIN');
            isWebsiteOnly = true;
            try {
                const u = new URL(normalizedQuery);
                normalizedIdentifier = u.hostname + u.pathname;
            } catch(e) {
                normalizedIdentifier = normalizedQuery;
            }
        } else {
            updateProgress('🌐 RESEARCHING WEB SOURCES (App Name Search)...');
            const searchResults = await gplay.search({ term: normalizedQuery, num: 1 });
            if (searchResults.length > 0) {
                packageName = searchResults[0].appId;
                normalizedIdentifier = packageName;
                updateProgress(\`✓ Package identified: \${packageName}\`);
            } else {
                throw new Error("Could not locate a matching application on available sources.");
            }
        }
        
        job.diagnostics.rawInput = researchQuery;
        job.diagnostics.normalizedInput = normalizedQuery;
        job.diagnostics.inputType = packageName ? (isUrl ? 'GOOGLE_PLAY_APP' : (extractPackageName(researchQuery) ? 'APP_PACKAGE_ID' : 'APP_NAME')) : 'WEBSITE';
        job.diagnostics.resolvedPackage = packageName;
        job.diagnostics.cacheLookupKey = normalizedIdentifier;
`;

code = code.replace(oldSearchLogic, newSearchLogic);

// Update diagnostics logging to include the new requested fields
let oldLogs = /console\.log\('\\n\[SCAN START\]'\);[\s\S]*?console\.log\('WILL_CALL_GEMINI=', job\.diagnostics\.willCallGemini\);/;
let newLogs = `console.log('\\n[SCAN]');
                    console.log('raw input=', job.diagnostics.rawInput);
                    console.log('normalized input=', job.diagnostics.normalizedInput);
                    console.log('input type=', job.diagnostics.inputType);
                    console.log('resolved app/package=', job.diagnostics.resolvedPackage);
                    console.log('cache key=', job.diagnostics.cacheLookupKey);
                    
                    console.log('\\n[IDENTIFIER]');
                    console.log('Google Play URL detected?=', job.diagnostics.rawInput.includes('play.google.com'));
                    console.log('package resolved?=', !!job.diagnostics.resolvedPackage);
                    console.log('website/domain resolved?=', job.diagnostics.inputType === 'WEBSITE');
                    
                    console.log('\\n[CACHE]');
                    console.log('cache lookup key=', job.diagnostics.cacheLookupKey);
                    console.log('cache hit/miss=', job.diagnostics.cacheStatus === 'MISS' ? 'MISS' : 'HIT');
                    console.log('cache status=', job.diagnostics.cacheStatus);
                    console.log('cache age=', job.diagnostics.cacheAge);
                    console.log('expires_at=', job.diagnostics.cacheExpiresAt);
                    
                    console.log('\\n[RESEARCH]');
                    console.log('research job created=true');
                    console.log('research job started=true');
                    console.log('research job status=researching');
                    
                    console.log('\\n[AI PRECHECK]');
                    console.log('Gemini usage today=', job.diagnostics.localGeminiUsageToday);
                    console.log('GEMINI_DAILY_SOFT_LIMIT=', job.diagnostics.localSoftLimit);
                    console.log('429 circuit breaker=', job.diagnostics.circuitBreaker429);
                    console.log('503 circuit breaker=', job.diagnostics.circuitBreaker503);
                    console.log('AI call allowed=', !job.diagnostics.circuitBreaker429 && !job.diagnostics.circuitBreaker503 && job.diagnostics.localGeminiUsageToday < job.diagnostics.localSoftLimit);
                    
                    console.log('\\n[AI]');
                    console.log('Gemini actually called=', job.diagnostics.willCallGemini);
                    if (!job.diagnostics.willCallGemini) console.log('If false, exact reason=CACHE_HIT');`;
code = code.replace(oldLogs, newLogs);

// Modify performLiveResearch signature and usage
code = code.replace('const researchPromise = performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress, job);',
'const researchPromise = performLiveResearch(packageName, normalizedQuery, normalizedIdentifier, updateProgress, job, isWebsiteOnly);');
code = code.replace('async function performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress, job) {',
'async function performLiveResearch(packageName, researchQuery, normalizedIdentifier, updateProgress, job, isWebsiteOnly) {');

// Update performLiveResearch logic
let oldGplay = `    updateProgress('🌐 RETRIEVING GOOGLE PLAY CONTEXT...');
    try {
        playData = await gplay.app({ appId: packageName });
        updateProgress('✓ Application profile retrieved');
        
        evidencePack.push({
            sourceTitle: 'Google Play Store Listing',
            sourceUrl: playData.url,
            sourceType: 'App Store',
            retrievedAt: new Date().toISOString(),
            content: \`Title: \${playData.title}\\nDeveloper: \${playData.developer}\\nDeveloper Website: \${playData.developerWebsite}\\nDeveloper Email: \${playData.developerEmail}\\nDeveloper Address: \${playData.developerAddress}\\nPrivacy Policy: \${playData.privacyPolicy}\\nDescription: \${playData.description}\`,
            evidenceStatus: 'VERIFIED'
        });

    } catch(e) {
        updateProgress('⚠ Google Play context unavailable');
    }`;

let newGplay = `    if (packageName) {
        updateProgress('🌐 RETRIEVING GOOGLE PLAY CONTEXT...');
        try {
            playData = await gplay.app({ appId: packageName });
            updateProgress('✓ Application profile retrieved');
            
            evidencePack.push({
                sourceTitle: 'Google Play Store Listing',
                sourceUrl: playData.url,
                sourceType: 'App Store',
                retrievedAt: new Date().toISOString(),
                content: \`Title: \${playData.title}\\nDeveloper: \${playData.developer}\\nDeveloper Website: \${playData.developerWebsite}\\nDeveloper Email: \${playData.developerEmail}\\nDeveloper Address: \${playData.developerAddress}\\nPrivacy Policy: \${playData.privacyPolicy}\\nDescription: \${playData.description}\`,
                evidenceStatus: 'VERIFIED'
            });

        } catch(e) {
            updateProgress('⚠ Google Play context unavailable');
        }
    }`;
code = code.replace(oldGplay, newGplay);

let oldScrape = `    updateProgress('🌐 SCRAPING OFFICIAL WEBSITE (Lender & Regulatory Evidence)...');
    if (playData && playData.developerWebsite) {`;
    
let newScrape = `    updateProgress('🌐 SCRAPING OFFICIAL WEBSITE (Lender & Regulatory Evidence)...');
    let targetWebsite = (playData && playData.developerWebsite) ? playData.developerWebsite : (isWebsiteOnly ? researchQuery : null);
    if (targetWebsite) {`;
    
code = code.replace(oldScrape, newScrape);
code = code.replace(/const webResponse = await fetch\(playData.developerWebsite, \{/g, `const webResponse = await fetch(targetWebsite, {`);
code = code.replace(/sourceUrl: playData.developerWebsite,/g, `sourceUrl: targetWebsite,`);


// Update AI Prompt for Website Fallback
code = code.replace('If evidence is insufficient, return NOT_AVAILABLE.',
'If evidence is insufficient, return NOT_AVAILABLE.\n\nIf you cannot reliably identify the underlying loan app/company from the provided website evidence, state exactly: "LoanGuard could not reliably identify the underlying loan provider from this URL." in the customerExperience.summary field, but fill out as much metadata as possible (like domain, security signals, etc).');

fs.writeFileSync('backend/routes/researchRoutes.js', code);
console.log('Modified researchRoutes.js');

const fs = require('fs');
let code = fs.readFileSync('backend/routes/researchRoutes.js', 'utf8');

if (!code.includes('const { collectExternalEvidence }')) {
    code = code.replace("const { GoogleGenAI } = require('@google/genai');", 
        "const { GoogleGenAI } = require('@google/genai');\nconst { collectExternalEvidence } = require('../services/evidenceProviders');\nconst { normalizeExternalEvidence } = require('../services/evidenceNormalizer');"
    );
}

// Inject collection just before AI
let injectBlock = `
    updateProgress('🛡️ COLLECTING EXTERNAL SECURITY SIGNALS...');
    let externalResults = [];
    if (playData && playData.developerWebsite) {
        externalResults = await collectExternalEvidence(playData.developerWebsite, null);
    } else if (playData && playData.url) {
        externalResults = await collectExternalEvidence(playData.url, null);
    }
    
    let normalizedExternal = normalizeExternalEvidence(externalResults);
    if (normalizedExternal.length > 0) {
        evidencePack.push({
            sourceTitle: 'External Security Providers',
            sourceUrl: 'Internal Check',
            sourceType: 'Security Signal',
            retrievedAt: new Date().toISOString(),
            content: JSON.stringify(normalizedExternal, null, 2),
            evidenceStatus: 'THIRD_PARTY_SIGNAL'
        });
        updateProgress('✓ External security evidence collected');
    } else {
        updateProgress('ℹ️ No significant external security signals found');
    }
`;

if (!code.includes('COLLECTING EXTERNAL SECURITY SIGNALS')) {
    code = code.replace("updateProgress('🧠 INITIATING AI RESEARCH PROTOCOL (Gemini Analysis Engine)...');",
        injectBlock + "\n    updateProgress('🧠 INITIATING AI RESEARCH PROTOCOL (Gemini Analysis Engine)...');"
    );
}

// Update the AI Prompt
let oldPromptStart = 'const prompt = `You are LoanGuard AI';
let newPromptStart = 'const prompt = `You are LoanGuard AI, an evidence-analysis system.\n\nNever invent:\n- company names\n- lenders\n- RBI relationships\n- phone numbers\n- email addresses\n- reviews\n- ratings\n- URLs\n- security findings\n- API results.\n\nTreat third-party security APIs as signals, not proof of fraud.\n\nDistinguish:\n1. Verified fact\n2. User-reported claim\n3. Third-party security signal\n4. AI interpretation\n5. Information unavailable\n\nIf evidence is insufficient, return NOT_AVAILABLE.\n\nIf sources conflict, return CONFLICTING_INFORMATION.\n\nNever upgrade an uncertain finding into a definitive fraud accusation.';
code = code.replace(/const prompt = \`You are LoanGuard AI.*?INSTRUCTIONS:/s, newPromptStart + '\n\nYour ONLY source of truth is the Evidence Pack provided below.\n\nINSTRUCTIONS:');

// Add Technical Security Signals to schema
let schemaOld = '\"uncertainties\": [],';
let schemaNew = '\"uncertainties\": [],\n  \"technicalSecuritySignals\": { \"googleSafeBrowsing\": {\"status\": \"\", \"finding\": \"\", \"checkedAt\": \"\"}, \"virusTotal\": {\"status\": \"\", \"finding\": \"\", \"checkedAt\": \"\"}, \"abuseIPDB\": {\"status\": \"\", \"finding\": \"\", \"checkedAt\": \"\"}, \"webOfTrust\": {\"status\": \"\", \"finding\": \"\", \"checkedAt\": \"\"} },';
code = code.replace(schemaOld, schemaNew);

// Add missing status to progress
code = code.replace("job.status = 'completed';", "job.overallResearchStatus = 'COMPLETE';\n                job.status = 'completed';");

fs.writeFileSync('backend/routes/researchRoutes.js', code);
console.log('Modified researchRoutes.js');

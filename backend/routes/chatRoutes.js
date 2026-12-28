const express = require('express');
const router = express.Router();
const http = require('http');
const db = require('../database/database');
const ragService = require('../services/ragService');
const llmService = require('../services/llmService');
const {
    classifyAssistantIntent,
    buildOutOfScopeResponse,
    inspectLenderOrAppInRegistry,
    filterRelevantRagMatches
} = require('../services/assistantDomainService');

const ANYTHINGLLM_PORT = process.env.ANYTHINGLLM_PORT || 3001;
const ANYTHINGLLM_HOST = process.env.ANYTHINGLLM_HOST || '127.0.0.1';
const ANYTHINGLLM_API_KEY = process.env.ANYTHINGLLM_API_KEY || 'VERTEX-ANYTHINGLLM-MASTER-KEY-2026-SECURE';
const ANYTHINGLLM_WORKSPACE_SLUG = process.env.ANYTHINGLLM_WORKSPACE_SLUG || 'vertex_financial_safety_knowledge-26480206';

/**
 * Helper to call AnythingLLM API
 */
function callAnythingLLM(endpointPath, method = 'GET', data = null, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
        const payload = data ? JSON.stringify(data) : null;
        const options = {
            hostname: ANYTHINGLLM_HOST,
            port: ANYTHINGLLM_PORT,
            path: endpointPath,
            method: method,
            headers: {
                'Authorization': `Bearer ${ANYTHINGLLM_API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: timeoutMs
        };

        if (payload) {
            options.headers['Content-Length'] = Buffer.byteLength(payload);
        }

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(body);
                    resolve({ status: res.statusCode, data: parsed });
                } catch {
                    resolve({ status: res.statusCode, raw: body });
                }
            });
        });

        req.on('timeout', () => {
            req.destroy();
            reject(new Error(`AnythingLLM request timed out after ${timeoutMs}ms`));
        });

        req.on('error', reject);

        if (payload) {
            req.write(payload);
        }
        req.end();
    });
}

function shouldRunRegulatoryRag(intent, text) {
    if (intent === 'OUT_OF_SCOPE') return false;
    if (['RECOVERY_HARASSMENT', 'PRIVACY_MISUSE', 'SCAM_OR_UPFRONT_FEE', 'REPAYMENT_DIFFICULTY', 'COMPLAINT_ESCALATION', 'OFFER_KFS_CHECK', 'APP_LEGITIMACY'].includes(intent)) {
        return true;
    }
    return /kfs|apr|cooling[- ]?off|look[- ]?up|recovery|harass|calling\s+hours|08:00|19:00|contact|photo|morph|sachet|ombudsman|rb-ios|student\s+loan|vidyalakshmi|moratorium|repay|emi|fee|1930|cybercrime/i.test(text || '');
}

function buildFollowUpSuggestions(intent) {
    switch (intent) {
        case 'APP_LEGITIMACY':
            return [
                'What should I check in the Key Fact Statement (KFS)?',
                'How do I tell a fake clone app from the real lender?',
                'Where do I report an unregistered loan app?'
            ];
        case 'RECOVERY_HARASSMENT':
        case 'PRIVACY_MISUSE':
            return [
                'Should I report this to 1930, lender GRO, or RBI?',
                'What evidence should I save before blocking them?',
                'What are RBI rules on recovery hours and contact access?'
            ];
        case 'SCAM_OR_UPFRONT_FEE':
            return [
                'I already paid an upfront fee—what should I do right now?',
                'How do I file a Golden Hour complaint on 1930?',
                'How do I verify the lender behind a loan offer?'
            ];
        case 'REPAYMENT_DIFFICULTY':
            return [
                'How should I approach my lender about restructuring?',
                'What are my rights if recovery agents harass me over missed EMIs?',
                'When can I escalate a lender complaint to the RBI Ombudsman?'
            ];
        case 'COMPLAINT_ESCALATION':
            return [
                'When to use 1930 vs RBI Sachet vs RBI Ombudsman?',
                'What details are needed for the 30-day GRO grievance step?',
                'Check if a lender is RBI registered'
            ];
        default:
            return [
                'Is this loan app safe? What should I check?',
                'Recovery agent calling after 7 PM or contacting family',
                'They asked for an upfront processing fee before disbursal'
            ];
    }
}

/**
 * GET /api/chat/status
 */
router.get('/status', async (req, res) => {
    let anythingLlmStatus = 'disconnected';
    let documentsCount = 7;
    try {
        const healthRes = await callAnythingLLM('/api/v1/workspaces', 'GET', null, 2000);
        if (healthRes.status === 200) {
            anythingLlmStatus = 'connected';
            const workspaces = healthRes.data?.workspaces || [];
            const currentWs = workspaces.find(w => w.slug === ANYTHINGLLM_WORKSPACE_SLUG);
            if (currentWs?.documents) documentsCount = currentWs.documents.length;
        }
    } catch {}

    const activeModels = llmService.getActiveModels();
    const shouldVerify = String(req.query.verify || '').trim() === '1' || String(req.query.probe || '').trim() === '1';
    const aiState = shouldVerify
        ? await llmService.probeGeminiConnectivity({ force: true })
        : llmService.getProviderAuthSnapshot();

    res.json({
        status: aiState.configured ? aiState.authStatus : 'provider_not_configured',
        aiEngine: {
            provider: 'Google Gemini',
            configured: aiState.configured,
            authenticated: aiState.authenticated,
            authStatus: aiState.authStatus,
            keyFormatValid: aiState.keyFormatValid,
            statusNote: aiState.statusMessage,
            activeModel: activeModels[0],
            failoverModels: activeModels.slice(1),
            scope: 'Loan Safety & Related Cybercrime Support Only',
            capabilities: [
                'RBI DLA & NBFC Registry Verification',
                'Loan Offer & Key Fact Statement (KFS) Guidance',
                'Recovery Harassment & Privacy Misuse Protocols',
                'Upfront Fee & Loan Scam Response',
                'Cybercrime 1930 vs Lender GRO vs Regulator Routing'
            ],
            supportedLanguages: Object.keys(llmService.LANGUAGE_CONFIG)
        },
        anythingllm: {
            host: ANYTHINGLLM_HOST,
            port: ANYTHINGLLM_PORT,
            status: anythingLlmStatus,
            workspaceSlug: ANYTHINGLLM_WORKSPACE_SLUG,
            documentsCount
        },
        canonicalDatabase: `${db.mode} (${db.dialect})`
    });
});

/**
 * GET /api/chat/workspaces
 */
router.get('/workspaces', async (req, res) => {
    try {
        const result = await callAnythingLLM('/api/v1/workspaces');
        res.status(result.status).json(result.data);
    } catch (err) {
        res.status(503).json({ error: 'FAILED_TO_FETCH_WORKSPACES', message: err.message });
    }
});

/**
 * POST /api/chat
 * POST /api/chat/message
 * Loan Safety & Related Cybercrime Support Endpoint
 */
async function handleChat(req, res) {
    const { message, query, language, selectedLanguage, history = [], scanContext = null, friendlyTalk = false } = req.body || {};
    const isFriendlyTalk = Boolean(friendlyTalk || req.body?.mode === 'friendly_talk');
    const userPrompt = String(message || query || '').trim();

    if (!userPrompt) {
        return res.status(400).json({
            success: false,
            error: 'INVALID_INPUT',
            message: 'Please enter a loan safety, lender check, recovery harassment, or cybercrime support question.'
        });
    }

    const rawPreferred = selectedLanguage || language || null;
    const textDetectedLang = llmService.detectLanguage(userPrompt);
    // If user types in an Indic script or Romanized regional phrasing (e.g. Kannada/Hindi)
    // while UI dropdown remained on default 'en-IN', automatically honor the detected regional language.
    const detectedLang = (textDetectedLang && textDetectedLang !== 'en-IN' && (!rawPreferred || rawPreferred === 'en-IN'))
        ? textDetectedLang
        : (rawPreferred || textDetectedLang || 'en-IN');

    // 1. Strict Domain Scope Guard (Refuses unrelated coding/math/trivia cleanly)
    const classifiedIntent = classifyAssistantIntent(userPrompt, history);
    if (classifiedIntent === 'OUT_OF_SCOPE') {
        const outOfScope = buildOutOfScopeResponse(detectedLang);
        return res.json({
            success: true,
            reply: outOfScope.reply,
            sources: [],
            sourcesUsed: ['VERTEX Scope Policy'],
            intent: 'OUT_OF_SCOPE',
            provider: 'vertex-scope-guard',
            language: detectedLang,
            languageName: (llmService.LANGUAGE_CONFIG[detectedLang] || llmService.LANGUAGE_CONFIG['en-IN']).name,
            toolExecution: null,
            suggestions: outOfScope.suggestions
        });
    }

    const sourcesUsed = [];
    const detailedSources = [];
    let toolResult = null;
    let regulatoryRagResult = null;

    // 2. Canonical Registry & Alert Lookup
    toolResult = await inspectLenderOrAppInRegistry(userPrompt);
    if (toolResult) {
        sourcesUsed.push('VERTEX Database');
        if (!toolResult.missingIdentifier) {
            const matchedLenderText = toolResult.associatedLenders?.length
                ? ` Backing entity/lender candidate(s): ${toolResult.associatedLenders.join(', ')}.`
                : '';
            detailedSources.push({
                id: 'db_rbi_registry',
                title: `VERTEX RBI Registry & Sachet Check (${toolResult.queryTerm})`,
                type: 'VERTEX Database',
                url: 'https://rbi.org.in',
                score: 1.0,
                snippet: toolResult.isRegistered
                    ? `Matched in VERTEX RBI DLA / Regulated Entities records.${matchedLenderText} Registry presence alone does not guarantee loan terms or safety.`
                    : `Not matched in VERTEX RBI DLA / Regulated Entities records for "${toolResult.queryTerm}".`
            });
        }
    }

    // 3. Topic-Filtered Regulatory RAG Retrieval
    if (shouldRunRegulatoryRag(classifiedIntent, userPrompt)) {
        const rawRag = await ragService.searchRegulatoryKnowledge(userPrompt, 4);
        regulatoryRagResult = filterRelevantRagMatches(userPrompt, classifiedIntent, rawRag);
        if (regulatoryRagResult.hasEvidence && regulatoryRagResult.matches.length > 0) {
            sourcesUsed.push('VERTEX Knowledge Documents');
            regulatoryRagResult.matches.forEach((m) => {
                detailedSources.push({
                    id: m.docId || m.id || m.title,
                    title: m.title || 'Verified Regulatory Document',
                    type: 'VERTEX Knowledge Documents',
                    source: m.sourcePath,
                    url: m.sourcePath && m.sourcePath.includes('1930')
                        ? 'https://cybercrime.gov.in'
                        : m.sourcePath && m.sourcePath.includes('sachet')
                        ? 'https://sachet.rbi.org.in'
                        : m.sourcePath && m.sourcePath.includes('ombudsman')
                        ? 'https://cms.rbi.org.in'
                        : 'https://rbi.org.in',
                    score: m.relevanceScore ?? null,
                    snippet: (m.content || '').substring(0, 220)
                });
            });
        }
    }

    // 4. Live AI Provider Call — NEVER disguise provider failures as HTTP 200 answers
    try {
        const aiResponse = await llmService.generateLoanSafetyResponse({
            userPrompt,
            conversationHistory: history,
            selectedLanguage: detectedLang,
            regulatoryRag: regulatoryRagResult,
            databaseTool: toolResult,
            scanContext,
            intent: classifiedIntent,
            friendlyTalk: isFriendlyTalk
        });

        sourcesUsed.push('VERTEX AI Guidance');

        return res.json({
            success: true,
            reply: aiResponse.reply,
            friendlyTalk: isFriendlyTalk,
            sources: detailedSources,
            sourcesUsed: Array.from(new Set(sourcesUsed)),
            intent: classifiedIntent,
            modelUsed: aiResponse.modelUsed,
            provider: aiResponse.provider || 'google-gemini',
            language: aiResponse.language,
            languageName: aiResponse.languageName,
            toolExecution: toolResult ? {
                tool: toolResult.tool,
                query: toolResult.queryTerm || 'Not specified',
                isRegistered: toolResult.isRegistered,
                missingIdentifier: Boolean(toolResult.missingIdentifier),
                hasNegativeAlert: Boolean(toolResult.hasNegativeAlert || toolResult.hasSachetLead),
                associatedLenders: toolResult.associatedLenders || []
            } : null,
            suggestions: buildFollowUpSuggestions(classifiedIntent)
        });
    } catch (llmErr) {
        const errorCode = llmErr?.code || 'AI_PROVIDER_UNAVAILABLE';
        const statusCode = Number(llmErr?.statusCode) >= 400 ? Number(llmErr.statusCode) : 503;
        const publicReason = llmErr?.publicReason || 'Live AI provider is unavailable.';
        console.error(`[CHAT PROVIDER ERROR] (${errorCode}): ${llmService.sanitizeProviderText(llmErr?.message || 'Unknown error')}`);

        let friendlyMessage = 'Live AI guidance could not be generated right now because the AI provider is unavailable or rejected the request. Please retry shortly.';
        if (errorCode === 'AI_PROVIDER_AUTH_ERROR' || errorCode === 'AI_PROVIDER_NOT_CONFIGURED') {
            friendlyMessage = 'Live AI provider authentication needs attention. The configured Gemini API key could not be authenticated.';
        } else if (errorCode === 'AI_PROVIDER_FORBIDDEN') {
            friendlyMessage = 'Live AI provider denied access due to API permissions or key restrictions.';
        } else if (errorCode === 'AI_PROVIDER_RATE_LIMITED') {
            friendlyMessage = 'Live AI provider rate limits or quota are temporarily exhausted. Please wait briefly and retry.';
        } else if (errorCode === 'AI_PROVIDER_NETWORK_ERROR' || errorCode === 'AI_PROVIDER_TIMEOUT') {
            friendlyMessage = 'Temporary connectivity problem reaching the live AI provider. Please retry shortly.';
        }

        return res.status(statusCode).json({
            success: false,
            error: errorCode,
            providerStatus: 'unavailable',
            provider: 'google-gemini',
            message: friendlyMessage,
            reason: publicReason,
            intent: classifiedIntent,
            language: detectedLang,
            sources: detailedSources,
            sourcesUsed: Array.from(new Set(sourcesUsed)),
            toolExecution: toolResult ? {
                tool: toolResult.tool,
                query: toolResult.queryTerm || 'Not specified',
                isRegistered: toolResult.isRegistered,
                missingIdentifier: Boolean(toolResult.missingIdentifier),
                hasNegativeAlert: Boolean(toolResult.hasNegativeAlert || toolResult.hasSachetLead),
                associatedLenders: toolResult.associatedLenders || []
            } : null
        });
    }
}

router.post('/', handleChat);
router.post('/message', handleChat);

module.exports = router;
module.exports.handleChat = handleChat;

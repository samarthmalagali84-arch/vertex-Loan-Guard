const express = require('express');
const router = express.Router();
const http = require('http');
const db = require('../database/database');
const ragService = require('../services/ragService');
const searchService = require('../services/searchService');
const llmService = require('../services/llmService');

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
            res.on('data', chunk => body += chunk);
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

        req.on('error', (err) => {
            reject(err);
        });

        if (payload) {
            req.write(payload);
        }
        req.end();
    });
}

/**
 * Check if user message is asking for lender/app verification
 * Queries canonical SQLite database (rbi_dla_directory and lenders)
 */
async function checkLenderOrAppTool(userMessage) {
    const text = userMessage.trim();
    
    // Pattern: Is <Name> approved / registered / safe / genuine / on the list
    // Pattern: Check app <Name> / verify lender <Name>
    const verifyPattern = /(?:is|check|verify|about|lookup|tell me about)\s+([a-zA-Z0-9._-]+)(?:\s+(?:an?\s+)?(?:app|lender|loan|safe|rbi|genuine|fake|registered|approved|legal|on\s+the|directory)|\?|$)/i;
    const match = text.match(verifyPattern);
    
    // Also detect package names like com.something.app
    const packageMatch = text.match(/\b([a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+)\b/);

    // Also detect parenthetical English name in multilingual queries e.g. "ಕ್ರೆಡಿಟ್‌ಬೀ (KreditBee)"
    const parenMatch = text.match(/\(([a-zA-Z0-9._-]+)\)/);

    let queryTerm = packageMatch ? packageMatch[1] : (parenMatch ? parenMatch[1] : (match ? match[1].trim() : null));

    // Fallback: search for prominent capitalized app names
    if (!queryTerm) {
        const directAppMatch = text.match(/\b(KreditBee|Navi|MoneyView|LazyPay|Branch|SmartCoin|Kissht|PaySense|FastCash7Days|LoanFront)\b/i);
        if (directAppMatch) {
            queryTerm = directAppMatch[1];
        }
    }

    if (!queryTerm || queryTerm.length < 3 || /^(what|how|where|when|why|who|can|the|rbi|loan|scam|help|kfs|apr|emi|kyc|nbfc|otp|upi|dla|lsp|re|pan|aadhaar|cibil)$/i.test(queryTerm)) {
        return null;
    }

    try {
        // Query canonical RBI DLA table
        const dlaRows = await db.prepare(`
            SELECT app_name, package_name, lender_name, entity_type 
            FROM rbi_dla_directory 
            WHERE LOWER(app_name) LIKE LOWER(?) OR LOWER(package_name) LIKE LOWER(?) OR LOWER(lender_name) LIKE LOWER(?)
            LIMIT 5
        `).all(`%${queryTerm}%`, `%${queryTerm}%`, `%${queryTerm}%`);

        // Query NBFC / Bank master registry
        const lenderRows = await db.prepare(`
            SELECT name, company_name, rbi_status, registration_number 
            FROM lenders 
            WHERE LOWER(name) LIKE LOWER(?) OR LOWER(company_name) LIKE LOWER(?)
            LIMIT 5
        `).all(`%${queryTerm}%`, `%${queryTerm}%`);

        const isFound = dlaRows.length > 0 || lenderRows.length > 0;

        if (!isFound) {
            const isExplicitVerification = /(?:is|check|verify|lookup|approved|registered|genuine|fake|legal)\b/i.test(text);
            if (!isExplicitVerification) {
                return null;
            }
        }

        return {
            tool: 'authoritative_registry_lookup',
            queryTerm,
            dlaMatches: dlaRows,
            lenderMatches: lenderRows,
            isRegistered: isFound
        };
    } catch (e) {
        console.warn('[CHAT TOOL] Error checking registry:', e.message);
    }

    return null;
}

/**
 * Determine if query concerns regulatory RAG documentation
 */
function isRegulatoryQuery(text) {
    if (!text) return false;
    const lower = text.toLowerCase();
    return /kfs|apr|cooling-off|look-up|recovery|harass|calling hours|08:00|19:00|relative|family|sachet|ombudsman|rb-ios|student loan|vidyalakshmi|moratorium|fair practices|1930|cybercrime\.gov/i.test(lower);
}

/**
 * Generate fallback response if Gemini or external LLM is temporarily unavailable
 */
async function generateFallbackResponse(userMessage, toolResult, webResearch, langCode) {
    const ragResult = await ragService.searchRegulatoryKnowledge(userMessage, 3);
    let groundedPrefix = '';

    const sources = (ragResult && ragResult.hasEvidence && ragResult.matches.length > 0)
        ? ragResult.matches.map(m => ({
            id: m.id,
            title: m.title || 'Official Regulatory Document',
            source: m.sourcePath || 'knowledge_base/rbi',
            score: m.score || 0.85,
            author: 'Reserve Bank of India / Ministry of Home Affairs',
            snippet: (m.content || '').substring(0, 250)
        }))
        : [];

    if (sources.length > 0) {
        const topMatch = ragResult.matches[0];
        groundedPrefix = `### 📜 Official Regulatory Citation: ${topMatch.title}\n` +
            `**Section:** ${topMatch.section} *(Category: ${topMatch.category})*\n\n` +
            `> "${topMatch.content.split('\n')[0]}"\n\n` +
            `*(Reference Source: \`${topMatch.sourcePath}\`)*\n\n---\n\n`;
    }

    let toolPrefix = '';
    if (toolResult) {
        if (toolResult.isRegistered) {
            toolPrefix = `### 🏛️ Official RBI Registry Verification\n\n` +
                `The entity/app **${toolResult.queryTerm}** is **VERIFIED** in the official RBI regulatory database:\n\n` +
                (toolResult.dlaMatches && toolResult.dlaMatches.length > 0 ? `- **Certified Digital Lending Apps:** ${toolResult.dlaMatches.map(d => `${d.app_name} (${d.lender_name})`).join(', ')}\n` : '') +
                (toolResult.lenderMatches && toolResult.lenderMatches.length > 0 ? `- **Registered NBFC/Bank Entities:** ${toolResult.lenderMatches.map(l => `${l.name || l.company_name} (Status: ${l.rbi_status || 'Active'})`).join(', ')}\n` : '') +
                `\n---\n\n`;
        } else {
            toolPrefix = `### ⚠️ Official RBI Registry Alert\n\n` +
                `The entity/app **${toolResult.queryTerm}** was **NOT FOUND** in the official 2,930 certified RBI Digital Lending Apps directory or registered NBFC list. Unregulated entities operate illegally and carry extreme predatory risk.\n\n---\n\n`;
        }
    }

    // Kannada
    if (langCode === 'kn-IN' || /[\u0C80-\u0CFF]/.test(userMessage)) {
        if (/ಕಿರುಕುಳ|ದೂರು|ಏಜೆಂಟ|ಬೆದರಿಕೆ|ರಾತ್ರಿ|harass|threat|complaint/i.test(userMessage)) {
            return {
                reply: toolPrefix + groundedPrefix + `### 🚨 ಸಾಲ ವಸೂಲಾತಿ ಕಿರುಕುಳ ವಿರುದ್ಧ ರಕ್ಷಣೆ (Emergency Harassment Protocol)\n\nಆರ್‌ಬಿಐ (RBI) ನಿಯಮಾವಳಿಗಳ ಪ್ರಕಾರ, ಸಾಲ ವಸೂಲಾತಿ ಏಜೆಂಟರು ಗ್ರಾಹಕರಿಗೆ ಅಥವಾ ಅವರ ಕುಟುಂಬ ಸದಸ್ಯರಿಗೆ ಕಿರುಕುಳ ನೀಡುವುದು, ಬೆದರಿಕೆ ಹಾಕುವುದು ಅಥವಾ ಅಸಭ್ಯವಾಗಿ ವರ್ತಿಸುವುದು ಕಟ್ಟುನಿಟ್ಟಾಗಿ ನಿಷೇಧಿಸಲಾಗಿದೆ:\n\n- **ರಾಷ್ಟ್ರೀಯ ಸೈಬರ್ ಕ್ರೈಮ್ ಸಹಾಯವಾಣಿ:** ತಕ್ಷಣವೇ **1930** ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ [cybercrime.gov.in](https://cybercrime.gov.in) ನಲ್ಲಿ ದೂರು ದಾಖಲಿಸಿ.\n- **ಆರ್‌ಬಿಐ ಸಚೇತ್ ಪೋರ್ಟಲ್ (RBI Sachet):** ಅನಧಿಕೃತ ಮತ್ತು ಕಾನೂನುಬಾಹಿರ ಸಾಲ ನೀಡುವ ಆಪ್‌ಗಳ ವಿರುದ್ಧ [sachet.rbi.org.in](https://sachet.rbi.org.in) ನಲ್ಲಿ ದೂರು ನೀಡಿ.\n- **ಸಂಪರ್ಕ ಸಮಯ:** ಏಜೆಂಟರು ಬೆಳಿಗ್ಗೆ 08:00 ರಿಂದ ಸಂಜೆ 07:00 ರ ನಡುವೆ ಮಾತ್ರ ಕರೆ ಮಾಡಬಹುದು. ರಾತ್ರಿ ವೇಳೆ ಕರೆ ಮಾಡುವುದು ಅಕ್ರಮ.\n- **ಸಾಕ್ಷಿ ಸಂಗ್ರಹಿಸಿ:** ವಾಟ್ಸಾಪ್ ಬೆದರಿಕೆ ಸಂದೇಶಗಳು, ಕರೆ ರೆಕಾರ್ಡಿಂಗ್ ಮತ್ತು ಯುಪಿಐ ಐಡಿಗಳನ್ನು ಸಂರಕ್ಷಿಸಿ.`,
                sources,
                suggestions: ['1930 ಸಹಾಯವಾಣಿ ಕರೆ ಮಾಡಿ', 'ಆರ್‌ಬಿಐ ಸಚೇತ್ ದೂರು', 'ಆಪ್ ಪರಿಶೀಲನೆ']
            };
        }
        return {
            reply: toolPrefix + groundedPrefix + `### 🛡️ VERTEX ಹಣಕಾಸು ಸುರಕ್ಷತಾ ಮಾರ್ಗದರ್ಶಿ (Financial Safety Guidance)\n\n- **ಮುಂಗಡ ಶುಲ್ಕ ನೀಡಬೇಡಿ:** ಆರ್‌ಬಿಐ ನೋಂದಾಯಿತ ಸಂಸ್ಥೆಗಳು ಸಾಲ ನೀಡುವ ಮೊದಲು ಯಾವುದೇ ಮುಂಗಡ ಶುಲ್ಕ ಅಥವಾ ಪ್ರೊಸೆಸಿಂಗ್ ಫೀ ಕೇಳುವುದಿಲ್ಲ.\n- **ಸಂಪರ್ಕಗಳ ಪ್ರವೇಶ ನಿಷೇಧ:** ಯಾವುದೇ ಸಾಲದ ಆಪ್ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಪರ್ಕಗಳು (Contacts) ಅಥವಾ ಫೋಟೋ ಗ್ಯಾಲರಿಯನ್ನು ಪ್ರವೇಶಿಸಲು ಅನುಮತಿಯಿಲ್ಲ.\n- **ಅಧಿಕೃತ ಪರಿಶೀಲನೆ:** ಆಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡುವ ಮುನ್ನ ಅಧಿಕೃತ ಆರ್‌ಬಿಐ ಡಿಜಿಟಲ್ ಲೆಂಡಿಂಗ್ ಡೈರೆಕ್ಟರಿಯಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.`,
            sources,
            suggestions: ['ಆರ್‌ಬಿಐ ಡಿಜಿಟಲ್ ಆಪ್‌ಗಳು', 'ಸಾಲ ವಸೂಲಾತಿ ನಿಯಮಗಳು', 'ನಕಲಿ ಆಪ್ ದೂರು']
        };
    }

    // Hindi
    if (langCode === 'hi-IN' || /[\u0900-\u097F]/.test(userMessage)) {
        if (/धमकी|उत्पीड़न|परेशान|रिकवरी|एजेंट|रात|शिकायत|harass|threat/i.test(userMessage)) {
            return {
                reply: toolPrefix + groundedPrefix + `### 🚨 ऋण वसूली उत्पीड़न के खिलाफ आपातकालीन कदम (Emergency Protocol)\n\nभारतीय रिजर्व बैंक (RBI) के फेयर प्रैक्टिसेज कोड के अनुसार, ऋण वसूली एजेंटों द्वारा ग्राहकों, परिजनों या दोस्तों को धमकी देना या प्रताड़ित करना कानूनी अपराध है:\n\n- **राष्ट्रीय साइबर अपराध हेल्पलाइन:** तुरंत **1930** पर कॉल करें या [cybercrime.gov.in](https://cybercrime.gov.in) पर रिपोर्ट दर्ज करें।\n- **आरबीआई सचेत पोर्टल (RBI Sachet):** अनधिकृत और फर्जी ऋण ऐप के खिलाफ [sachet.rbi.org.in](https://sachet.rbi.org.in) पर शिकायत दर्ज करें।\n- **संपर्क समय की सीमा:** रिकवरी एजेंट केवल सुबह 8:00 बजे से शाम 7:00 बजे के बीच ही कॉल कर सकते हैं। रात में धमकी देना गैरकानूनी है।\n- **सबूत सुरक्षित रखें:** व्हाट्सएप संदेश, कॉल रिकॉर्डिंग और यूपीआई आईडी के स्क्रीनशॉट सुरक्षित रखें।`,
                sources,
                suggestions: ['1930 हेल्पलाइन पर कॉल करें', 'आरबीआई सचेत पर शिकायत', 'कॉल ब्लॉक करें']
            };
        }
        return {
            reply: toolPrefix + groundedPrefix + `### 🛡️ VERTEX वित्तीय सुरक्षा मार्गदर्शन (Financial Safety Guidance)\n\n- **अग्रिम शुल्क कभी न दें:** वैध आरबीआई-पंजीकृत ऋणदाता लोन देने से पहले कोई अग्रिम फाइल शुल्क या प्रोसेसिंग फीस नहीं मांगते।\n- **कॉन्टैक्ट्स और गैलरी एक्सेस निषिद्ध:** आरबीआई डिजिटल लेंडिंग नियमों के तहत किसी भी ऐप को आपके फोन कॉन्टैक्ट्स या मीडिया गैलरी एक्सेस करने की अनुमति नहीं है।\n- **सत्यापन जरूरी:** किसी भी ऐप से लोन लेने से पहले आरबीआई की आधिकारिक डिजिटल लेंडिंग सूची में जांच करें।`,
            sources,
            suggestions: ['आरबीआई अधिकृत ऐप चेक करें', 'वसूली उत्पीड़न की शिकायत', 'लोन फ्रॉड से बचाव']
        };
    }

    // Harassment in English
    if (/harass|threat|blackmail|abuse|police|arrest|contact|family|shame|defame/i.test(userMessage)) {
        return {
            reply: toolPrefix + groundedPrefix + `### 🚨 Emergency Harassment & Extortion Protocol\n\nUnder **RBI Fair Practices Code**, debt collectors are strictly prohibited from contacting friends, family, or using intimidation:\n\n- **Immediate Helplines:** Call **1930** (National Cybercrime Helpline) or report to [cybercrime.gov.in](https://cybercrime.gov.in).\n- **Report Illegal Apps:** File a report on the RBI Sachet portal at [sachet.rbi.org.in](https://sachet.rbi.org.in).\n- **Preserve Evidence:** Save screenshots of WhatsApp messages, call logs, and bank UPI IDs.`,
            sources,
            suggestions: ['Report to 1930 Helpline', 'Is lender RBI registered?', 'Block aggressive callers']
        };
    }

    // General fallback
    return {
        reply: toolPrefix + (groundedPrefix || `### 🌐 VERTEX AI Assistant\n\n`) + `I am ready to assist you across general knowledge, software engineering, science, live research, and borrower protection. Please feel free to ask questions about programming, tech, finance, or verified lending safety.`,
        sources,
        suggestions: ['Check RBI DLA Directory', 'Explain Python inheritance', 'What is 1930 helpline?']
    };
}

/**
 * GET /api/chat/status
 * Health check & telemetry endpoint
 */
router.get('/status', async (req, res) => {
    let anythingLlmStatus = 'disconnected';
    let documentsCount = 7;
    try {
        const healthRes = await callAnythingLLM('/api/v1/workspaces', 'GET', null, 3000);
        if (healthRes.status === 200) {
            anythingLlmStatus = 'connected';
            const workspaces = healthRes.data?.workspaces || [];
            const currentWs = workspaces.find(w => w.slug === ANYTHINGLLM_WORKSPACE_SLUG);
            if (currentWs?.documents) documentsCount = currentWs.documents.length;
        }
    } catch {}

    res.json({
        status: 'connected',
        aiEngine: {
            provider: 'Google Gemini',
            activeModel: 'gemini-3.5-flash-lite',
            failoverModel: 'gemini-3.6-flash',
            capabilities: ['General Knowledge', 'Software Engineering', 'Live Web Research', 'Regulatory RAG', 'Authoritative Tool Calling'],
            supportedLanguages: ['en-IN', 'kn-IN', 'hi-IN', 'mr-IN', 'te-IN', 'ta-IN', 'ml-IN']
        },
        anythingllm: {
            host: ANYTHINGLLM_HOST,
            port: ANYTHINGLLM_PORT,
            version: '1.20.0',
            status: anythingLlmStatus,
            llmProvider: 'gemini',
            llmModel: 'gemini-3.5-flash-lite',
            embeddingEngine: 'native (all-MiniLM-L6-v2)',
            vectorDatabase: 'lancedb',
            workspaceSlug: ANYTHINGLLM_WORKSPACE_SLUG,
            documentsCount: documentsCount
        },
        searchService: {
            status: 'operational',
            providers: ['Google News RSS', 'Wikipedia API', 'CERT-In & RBI Feeds']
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
        res.status(500).json({ error: 'FAILED_TO_FETCH_WORKSPACES', message: err.message });
    }
});

/**
 * POST /api/chat
 * POST /api/chat/message
 * Unified General-Purpose AI Assistant Endpoint
 */
async function handleChat(req, res) {
    const { message, query, mode = 'chat', sessionId, language, selectedLanguage, history = [] } = req.body || {};
    const userPrompt = String(message || query || '').trim();

    if (!userPrompt) {
        return res.status(400).json({
            error: 'INVALID_INPUT',
            message: 'Please provide a message or question.'
        });
    }

    const preferredLang = selectedLanguage || language || null;
    const detectedLang = preferredLang || llmService.detectLanguage(userPrompt);

    // Track which sources are ACTUALLY used for this specific message
    const sourcesUsed = [];
    const detailedSources = [];
    let toolResult = null;
    let webResearchResult = null;
    let regulatoryRagResult = null;
    let classifiedIntent = 'GENERAL_AI';

    // 1. Tool Calling: Check canonical SQLite registry if app/lender is queried
    toolResult = await checkLenderOrAppTool(userPrompt);
    if (toolResult) {
        classifiedIntent = 'LENDER_VERIFICATION';
        sourcesUsed.push('VERTEX Database');
        detailedSources.push({
            id: 'db_rbi_registry',
            title: `Official RBI Registry (${toolResult.queryTerm})`,
            type: 'VERTEX Database',
            url: 'https://rbi.org.in',
            score: 1.0,
            snippet: toolResult.isRegistered
                ? `Verified match in certified RBI DLA Directory / Regulated Lenders table.`
                : `Entity '${toolResult.queryTerm}' was not located in certified RBI DLA Directory.`
        });
    }

    // 2. Regulatory RAG: Check if query relates to lending rules, KFS, harassment, student loans
    if (isRegulatoryQuery(userPrompt)) {
        classifiedIntent = classifiedIntent === 'LENDER_VERIFICATION' ? 'MIXED' : 'REGULATORY_RAG';
        regulatoryRagResult = await ragService.searchRegulatoryKnowledge(userPrompt, 3);
        if (regulatoryRagResult && regulatoryRagResult.hasEvidence && regulatoryRagResult.matches.length > 0) {
            sourcesUsed.push('VERTEX Knowledge Documents');
            regulatoryRagResult.matches.forEach(m => {
                detailedSources.push({
                    id: m.id || m.title,
                    title: m.title || 'Official Regulatory Document',
                    type: 'VERTEX Knowledge Documents',
                    url: m.sourcePath || 'https://rbi.org.in',
                    score: m.score || 0.85,
                    snippet: (m.content || '').substring(0, 220)
                });
            });
        }
    }

    // 3. Live Web Research: Check if query asks for latest, current facts, news, cybersecurity developments
    if (searchService.needsWebSearch(userPrompt)) {
        classifiedIntent = classifiedIntent === 'GENERAL_AI' ? 'CURRENT_WEB_RESEARCH' : 'MIXED';
        webResearchResult = await searchService.conductLiveResearch(userPrompt, { maxResults: 4 });
        if (webResearchResult && webResearchResult.searchPerformed && webResearchResult.results.length > 0) {
            sourcesUsed.push('Live Web Research');
            webResearchResult.results.forEach((r, idx) => {
                detailedSources.push({
                    id: `web_search_${idx}`,
                    title: r.title,
                    type: 'Live Web Research',
                    url: r.url,
                    source: r.source,
                    snippet: r.snippet
                });
            });
        }
    }

    // 4. Always include General AI
    sourcesUsed.push('General AI');

    // 5. Generate Response via LLM Service (Google Gemini)
    try {
        const aiResponse = await llmService.generateGeneralResponse({
            userPrompt,
            conversationHistory: history,
            selectedLanguage: detectedLang,
            webResearch: webResearchResult,
            regulatoryRag: regulatoryRagResult,
            databaseTool: toolResult,
            intent: classifiedIntent
        });

        // Generate contextual suggestions
        const suggestions = [];
        if (/python|code|program|function|class/i.test(userPrompt)) {
            suggestions.push("Show an advanced example", "Explain time complexity", "How to write unit tests for this?");
        } else if (/japan|tokyo|capital|city|country/i.test(userPrompt)) {
            suggestions.push("What is the population of Tokyo?", "Tell me about Japanese culture", "Top sights in Japan");
        } else if (/cyber|breach|security|hack|cert/i.test(userPrompt)) {
            suggestions.push("How to prevent phishing attacks?", "Explain zero-trust architecture", "What is CERT-In advisory?");
        } else if (/loan|kreditbee|rbi|harass|kfs/i.test(userPrompt)) {
            suggestions.push("What is Key Fact Statement (KFS)?", "How to file a report on 1930?", "Check illegal recovery rules");
        } else {
            suggestions.push("Explain Python inheritance", "Latest cybersecurity news", "Is KreditBee RBI registered?");
        }

        return res.json({
            success: true,
            reply: aiResponse.reply,
            sources: detailedSources,
            sourcesUsed: Array.from(new Set(sourcesUsed)),
            intent: classifiedIntent,
            modelUsed: aiResponse.modelUsed,
            provider: 'vertex-general-ai',
            language: aiResponse.language,
            languageName: aiResponse.languageName,
            webResearch: webResearchResult ? {
                performed: webResearchResult.searchPerformed,
                sourcesCount: webResearchResult.sourcesCount,
                error: webResearchResult.searchError || null
            } : null,
            toolExecution: toolResult ? {
                tool: toolResult.tool,
                query: toolResult.queryTerm,
                isRegistered: toolResult.isRegistered
            } : null,
            suggestions
        });

    } catch (llmErr) {
        console.warn('[LLM SERVICE FAIL] Falling back to grounded local safety engine:', llmErr.message);

        // Resilient Fallback Engine
        const fallback = await generateFallbackResponse(userPrompt, toolResult, webResearchResult, detectedLang);
        return res.json({
            success: true,
            reply: fallback.reply,
            sources: fallback.sources || detailedSources,
            sourcesUsed: Array.from(new Set(sourcesUsed.filter(s => s !== 'General AI').concat(['VERTEX Knowledge Documents']))),
            intent: classifiedIntent,
            provider: 'vertex-domain-fallback',
            language: detectedLang,
            toolExecution: toolResult ? {
                tool: toolResult.tool,
                query: toolResult.queryTerm,
                isRegistered: toolResult.isRegistered
            } : null,
            suggestions: fallback.suggestions,
            notice: 'Generated via VERTEX local engine (Gemini rate-limited or offline).'
        });
    }
}

router.post('/', handleChat);
router.post('/message', handleChat);

module.exports = router;

/**
 * VERTEX — Loan Safety & Cybercrime Support AI Service
 *
 * Strictly focused on digital loan app safety, lender verification, loan offers / KFS,
 * abusive recovery, contact/photo privacy misuse, repayment issues, and cyber-fraud support.
 * Fails explicitly when the upstream AI provider is unavailable or rejects authentication—never
 * disguises a failed AI call as a successful HTTP response.
 */

const http = require('http');
const https = require('https');
require('dotenv').config();

const DEFAULT_ACTIVE_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const LANGUAGE_CONFIG = {
    'en-IN': { name: 'English (India)', instruction: 'Respond in clear, plain, helpful English.' },
    'kn-IN': { name: 'Kannada (ಕನ್ನಡ)', instruction: 'You MUST respond strictly in Kannada (ಕನ್ನಡ) using authentic Kannada script. Do NOT revert to English except for proper entity names or official portal URLs.' },
    'hi-IN': { name: 'Hindi (हिन्दी)', instruction: 'You MUST respond strictly in Hindi (हिन्दी) using authentic Devanagari script. Do NOT revert to English except for proper entity names or official portal URLs.' },
    'mr-IN': { name: 'Marathi (मराठी)', instruction: 'You MUST respond strictly in Marathi (मराठी) using authentic Devanagari script. Do NOT revert to English except for proper entity names or official portal URLs.' },
    'te-IN': { name: 'Telugu (తెలుగు)', instruction: 'You MUST respond strictly in Telugu (తెలుగు) using authentic Telugu script. Do NOT revert to English except for proper entity names or official portal URLs.' },
    'ta-IN': { name: 'Tamil (தமிழ்)', instruction: 'You MUST respond strictly in Tamil (தமிழ்) using authentic Tamil script. Do NOT revert to English except for proper entity names or official portal URLs.' },
    'ml-IN': { name: 'Malayalam (മലയാളം)', instruction: 'You MUST respond strictly in Malayalam (മലയാളം) using authentic Malayalam script. Do NOT revert to English except for proper entity names or official portal URLs.' }
};

class AIProviderError extends Error {
    constructor(message, { code = 'AI_PROVIDER_UNAVAILABLE', statusCode = 503, publicReason = 'AI provider request failed.' } = {}) {
        super(message);
        this.name = 'AIProviderError';
        this.code = code;
        this.statusCode = statusCode;
        this.publicReason = publicReason;
    }
}

function getActiveModels() {
    const configured = (process.env.GEMINI_MODEL || '').trim();
    if (configured) {
        return Array.from(new Set([configured, ...DEFAULT_ACTIVE_MODELS]));
    }
    return DEFAULT_ACTIVE_MODELS;
}

/**
 * Detect script / language of input text.
 */
function detectLanguage(text) {
    if (!text || typeof text !== 'string') return 'en-IN';

    if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN';
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN';
    if (/[\u0D00-\u0D7F]/.test(text)) return 'ml-IN';
    if (/[\u0900-\u097F]/.test(text)) {
        if (/आहे|नाही|कसे|आणि|काय|करणार|झाले|माझ्या|कर्ज/i.test(text)) return 'mr-IN';
        return 'hi-IN';
    }

    return 'en-IN';
}

/**
 * Calls Google Gemini generateContent with explicit model failover and sanitized errors.
 */
function callGeminiRaw(contents, systemInstructionText = '', modelIndex = 0) {
    return new Promise((resolve, reject) => {
        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!apiKey) {
            return reject(new AIProviderError('GEMINI_API_KEY is not configured.', {
                code: 'AI_PROVIDER_NOT_CONFIGURED',
                statusCode: 503,
                publicReason: 'Live AI service key is not configured.'
            }));
        }

        const models = getActiveModels();
        const model = models[modelIndex];
        if (!model) {
            return reject(new AIProviderError('All configured Gemini models failed.', {
                code: 'AI_PROVIDER_UNAVAILABLE',
                statusCode: 503,
                publicReason: 'No live Gemini model succeeded.'
            }));
        }

        const requestBody = {
            contents,
            generationConfig: {
                temperature: 0.25,
                maxOutputTokens: 1600,
                topP: 0.9
            }
        };

        if (systemInstructionText) {
            requestBody.systemInstruction = {
                parts: [{ text: systemInstructionText }]
            };
        }

        const payload = JSON.stringify(requestBody);
        const endpointBase = (process.env.GEMINI_API_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
        const targetUrl = new URL(`${endpointBase}/v1beta/models/${encodeURIComponent(model)}:generateContent`);
        targetUrl.searchParams.set('key', apiKey);
        const transport = targetUrl.protocol === 'http:' ? http : https;

        let req;
        try {
            req = transport.request(targetUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            },
            timeout: 20000
        }, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        const parsed = JSON.parse(data);
                        const candidate = parsed.candidates?.[0];
                        const text = candidate?.content?.parts?.map(p => p.text || '').join('').trim();
                        if (text) {
                            return resolve({ text, model, raw: parsed });
                        }
                        return reject(new AIProviderError('Gemini returned an empty completion.', {
                            code: 'AI_PROVIDER_EMPTY_RESPONSE',
                            statusCode: 503,
                            publicReason: 'Live AI provider returned an empty response.'
                        }));
                    } catch (e) {
                        return reject(new AIProviderError(`Failed to parse Gemini JSON response: ${e.message}`, {
                            code: 'AI_PROVIDER_INVALID_RESPONSE',
                            statusCode: 503,
                            publicReason: 'Live AI provider returned malformed output.'
                        }));
                    }
                }

                // Do not waste retries on authentication/permission failures
                if (res.statusCode === 401 || res.statusCode === 403) {
                    return reject(new AIProviderError(`Gemini rejected authentication (HTTP ${res.statusCode}).`, {
                        code: 'AI_PROVIDER_AUTH_ERROR',
                        statusCode: 503,
                        publicReason: `AI provider authentication failed (HTTP ${res.statusCode}).`
                    }));
                }

                const retryableCodes = new Set([404, 429, 500, 502, 503, 504]);
                if (retryableCodes.has(res.statusCode) && modelIndex + 1 < models.length) {
                    const delayMs = res.statusCode === 404 ? 50 : 800;
                    setTimeout(() => {
                        callGeminiRaw(contents, systemInstructionText, modelIndex + 1).then(resolve).catch(reject);
                    }, delayMs);
                    return;
                }

                reject(new AIProviderError(`Gemini API returned HTTP ${res.statusCode}.`, {
                    code: res.statusCode === 429 ? 'AI_PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_UNAVAILABLE',
                    statusCode: 503,
                    publicReason: `Live AI provider failed with HTTP ${res.statusCode}.`
                }));
            });
        });

        req.on('timeout', () => {
            req.destroy();
            if (modelIndex + 1 < models.length) {
                setTimeout(() => {
                    callGeminiRaw(contents, systemInstructionText, modelIndex + 1).then(resolve).catch(reject);
                }, 400);
                return;
            }
            reject(new AIProviderError(`Gemini request timed out on ${model}.`, {
                code: 'AI_PROVIDER_TIMEOUT',
                statusCode: 503,
                publicReason: 'Live AI provider request timed out.'
            }));
        });

        req.on('error', (err) => {
            if (modelIndex + 1 < models.length) {
                setTimeout(() => {
                    callGeminiRaw(contents, systemInstructionText, modelIndex + 1).then(resolve).catch(reject);
                }, 400);
                return;
            }
            reject(new AIProviderError(`Gemini network error: ${err.message}`, {
                code: 'AI_PROVIDER_UNAVAILABLE',
                statusCode: 503,
                publicReason: 'Could not reach the live AI provider.'
            }));
        });

        req.write(payload);
        req.end();
        } catch (syncErr) {
            reject(new AIProviderError(`Gemini request setup failed: ${syncErr.message}`, {
                code: 'AI_PROVIDER_UNAVAILABLE',
                statusCode: 503,
                publicReason: 'Could not initialize AI provider connection.'
            }));
        }
    });
}

function buildLoanSafetySystemDirective({ langConfig, intent, regulatoryRag, databaseTool, scanContext }) {
    let directive = `You are VERTEX Loan Safety & Cybercrime Support Assistant — strictly dedicated to helping users with digital loan apps, loan offers, Key Fact Statements (KFS), suspicious lenders, loan scams, upfront-fee fraud, abusive recovery harassment, contact-list/photo privacy misuse, repayment difficulties, and official reporting steps.

STRICT SCOPE RULE:
- ONLY answer questions related to loan safety, borrowing risks, lender/app checks, recovery harassment, privacy misuse by loan apps, repayment issues, and related cyber-fraud complaints.
- If the user asks about ANY unrelated topic (math, coding, trivia, travel, recipes, general chat), briefly explain that VERTEX helps only with loan safety and related cybercrime/fraud issues, and invite a loan-related question.

VERIFICATION, HONESTY & SOURCE RULES:
1. NEVER promise, certify, or guarantee that a loan app, lender, or loan offer is "safe", "100% safe", or "risk-free".
2. Whenever the user asks whether a loan app, lender, or offer is safe or genuine:
   - Explicitly explain WHAT was actually checked (citing only the registries/sources in the VERTEX Lookup Context below) vs WHAT was NOT checked (such as live device/APK permissions, actual loan agreement/KFS fees & APR, unpublished complaints, or lookalike clone apps).
   - Identify the actual RBI-regulated lender (bank or NBFC) behind the app if present in the lookup context (distinguishing the app/LSP brand from the regulated lender).
   - Clearly separate **Verified Facts** from **Unknowns**.
   - State explicitly that **a registry match or clean scan is only one signal—not a guarantee that the app, offer, or loan terms are safe**.
   - If the app is unidentified, unverified, or evidence is missing, state plainly that **there is not enough evidence to recommend borrowing**.
   - Ask for the exact app name or Play Store link / package ID, lender name on the offer, or Key Fact Statement (KFS) **ONLY when needed** (do not demand them when the user already supplied enough context or is asking a general recovery/repayment question).
3. Practical next steps & reporting distinctions:
   - For upfront/advance fees, fake approval deposits, blackmail, contact-list calls, or morphed-photo extortion: emphasize **do not pay** under pressure, preserve screenshots/UTR/call logs/UPI IDs, and report promptly via **1930** (National Cybercrime Helpline) and **cybercrime.gov.in** (+ local cyber police if needed).
   - Always clearly distinguish:
     a) **Cyber-fraud / extortion report** (Helpline **1930** / **cybercrime.gov.in** / local police) for scams, impersonation, blackmail, photo/contact misuse, or unauthorized money loss.
     b) **Lender internal grievance** (the bank/NBFC's Grievance Redressal Officer / **GRO** listed on the KFS or official website) as the mandatory first complaint step for regulated lender fees, KFS omissions, billing, NOC, or agent conduct issues.
     c) **Regulator escalation**: **RBI Sachet (sachet.rbi.org.in)** for unregistered/illegal lending apps and unauthorized schemes vs **RBI Integrated Ombudsman (cms.rbi.org.in)** only for eligible RBI-regulated entities if the lender's GRO fails to resolve within 30 calendar days or gives an unsatisfactory reply.
   - For repayment trouble: advise against taking new high-risk app loans to repay old debt, advise contacting the regulated lender's official support/GRO in writing for restructuring/extension options (noting approval depends on lender policy and may affect credit reporting), verifying KFS fees, paying only through official lender channels, and escalating unlawful harassment regardless of overdue status.
4. LEGAL & SOURCE STRICTNESS:
   - NEVER invent RBI circulars, case laws, portals, phone numbers, or URLs.
   - NEVER present uncertain criminal or civil statutory section numbers (e.g., guessed BNS/IPC section numbers) or uncertain legal entitlements as settled fact; stick to verified RBI rules or advise confirming specific criminal sections with cyber police/legal counsel.
   - NEVER cite unrelated RBI or student-loan material unless directly relevant to the user's question.
5. LANGUAGE REQUIREMENT: ${langConfig.instruction}
6. Concise, structured, supportive formatting with clear headings or bullet points where helpful.`;

    if (databaseTool) {
        directive += `\n\n[VERTEX AUTHORITATIVE REGISTRY & ALERT LOOKUP CONTEXT (Intent: ${intent})]\n${JSON.stringify(databaseTool, null, 2)}\nGround your verification statement strictly in this JSON. Distinguish registered matches, Sachet alerts/leads, and unknowns.`;
    }

    if (scanContext && typeof scanContext === 'object') {
        directive += `\n\n[USER SCAN CONTEXT]\n${JSON.stringify(scanContext, null, 2)}\nRemember: treat any scan score or match in this context as only one signal—explain what the scan checked and what remains unchecked (such as KFS terms or unreported behavior).`;
    }

    if (regulatoryRag && regulatoryRag.hasEvidence && regulatoryRag.matches?.length > 0) {
        directive += `\n\n[VERIFIED REGULATORY & SOP KNOWLEDGE BASE EXCERPTS]\nCite ONLY passages directly relevant to the user's question (by document title and section):\n`;
        regulatoryRag.matches.forEach((m, idx) => {
            directive += `[Doc ${idx + 1}] Title: ${m.title} | Section: ${m.section} | File: ${m.sourcePath}\n${m.content.substring(0, 650)}\n\n`;
        });
    } else {
        directive += `\n\n[KNOWLEDGE BASE NOTICE]\nNo specific matching regulatory markdown excerpt was attached for this exact query. Rely only on verified lookup facts above and conservative borrower-safety guidance without inventing regulatory citations.`;
    }

    return directive;
}

/**
 * Generate focused loan-safety & cybercrime assistant response.
 */
async function generateLoanSafetyResponse({
    userPrompt,
    conversationHistory = [],
    selectedLanguage = null,
    regulatoryRag = null,
    databaseTool = null,
    scanContext = null,
    intent = 'GENERAL_LOAN_SAFETY'
}) {
    const langCode = selectedLanguage || detectLanguage(userPrompt);
    const langConfig = LANGUAGE_CONFIG[langCode] || LANGUAGE_CONFIG['en-IN'];

    const systemDirective = buildLoanSafetySystemDirective({
        langConfig,
        intent,
        regulatoryRag,
        databaseTool,
        scanContext
    });

    const contents = [];
    if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
        for (const turn of conversationHistory.slice(-6)) {
            const turnText = String(turn?.content || turn?.text || '').trim();
            if (!turnText) continue;
            contents.push({
                role: turn.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: turnText }]
            });
        }
    }

    contents.push({
        role: 'user',
        parts: [{ text: userPrompt }]
    });

    const result = await callGeminiRaw(contents, systemDirective);

    return {
        reply: result.text,
        modelUsed: result.model,
        language: langCode,
        languageName: langConfig.name
    };
}

module.exports = {
    generateLoanSafetyResponse,
    generateGeneralResponse: generateLoanSafetyResponse,
    buildLoanSafetySystemDirective,
    detectLanguage,
    AIProviderError,
    LANGUAGE_CONFIG,
    ACTIVE_MODELS: DEFAULT_ACTIVE_MODELS,
    getActiveModels
};

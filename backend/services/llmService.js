/**
 * VERTEX — General-Purpose AI LLM Service
 * 
 * Provides robust multi-turn conversational AI with:
 * - Genuine Google Gemini models (gemini-3.5-flash-lite, gemini-3.6-flash)
 * - Strict multilingual preservation across 7 Indian languages (en, kn, hi, mr, te, ta, ml)
 * - Multi-turn conversational memory & follow-up reasoning
 * - Knowledge synthesis across General AI, Web Research, Database, and Regulatory RAG
 */

const https = require('https');
require('dotenv').config();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ACTIVE_MODELS = ['gemini-3.5-flash-lite'];

const LANGUAGE_CONFIG = {
    'en-IN': { name: 'English (India)', instruction: 'Respond in clear, natural English.' },
    'kn-IN': { name: 'Kannada (ಕನ್ನಡ)', instruction: 'You MUST respond strictly in Kannada (ಕನ್ನಡ) using authentic Kannada script. Do NOT translate or revert to English.' },
    'hi-IN': { name: 'Hindi (हिन्दी)', instruction: 'You MUST respond strictly in Hindi (हिन्दी) using authentic Devanagari script. Do NOT revert to English.' },
    'mr-IN': { name: 'Marathi (मराठी)', instruction: 'You MUST respond strictly in Marathi (मराठी) using authentic Devanagari script. Do NOT revert to English.' },
    'te-IN': { name: 'Telugu (తెలుగు)', instruction: 'You MUST respond strictly in Telugu (తెలుగు) using authentic Telugu script. Do NOT revert to English.' },
    'ta-IN': { name: 'Tamil (தமிழ்)', instruction: 'You MUST respond strictly in Tamil (தமிழ்) using authentic Tamil script. Do NOT revert to English.' },
    'ml-IN': { name: 'Malayalam (മലയാളം)', instruction: 'You MUST respond strictly in Malayalam (മലയാളം) using authentic Malayalam script. Do NOT revert to English.' }
};

/**
 * Detect script / language of input text
 */
function detectLanguage(text) {
    if (!text || typeof text !== 'string') return 'en-IN';
    
    if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN'; // Kannada
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN'; // Telugu
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN'; // Tamil
    if (/[\u0D00-\u0D7F]/.test(text)) return 'ml-IN'; // Malayalam
    if (/[\u0900-\u097F]/.test(text)) {
        // Devanagari can be Hindi or Marathi; check Marathi specific words
        if (/आहे|नाही|कसे|आणि|काय|करणार|झाले/i.test(text)) return 'mr-IN';
        return 'hi-IN';
    }

    return 'en-IN';
}

/**
 * Call Gemini API with automatic model failover
 */
function callGeminiRaw(contents, modelIndex = 0) {
    return new Promise((resolve, reject) => {
        if (!GEMINI_API_KEY) {
            return reject(new Error('GEMINI_API_KEY is not configured in environment.'));
        }

        const model = ACTIVE_MODELS[modelIndex] || ACTIVE_MODELS[0];
        const payload = JSON.stringify({
            contents,
            generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 2048,
                topP: 0.95
            }
        });

        const req = https.request(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            },
            timeout: 25000
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        const parsed = JSON.parse(data);
                        const candidate = parsed.candidates?.[0];
                        const text = candidate?.content?.parts?.[0]?.text;
                        if (text) {
                            return resolve({ text, model, raw: parsed });
                        }
                    } catch (e) {
                        return reject(new Error(`Failed to parse Gemini response: ${e.message}`));
                    }
                }

                // If rate limited or 503/429, retry with backoff up to 2 times
                if ((res.statusCode === 503 || res.statusCode === 429) && modelIndex < 2) {
                    console.warn(`[GEMINI RETRY] Model ${model} returned HTTP ${res.statusCode}. Retrying in 1200ms (attempt ${modelIndex + 1})...`);
                    setTimeout(() => {
                        callGeminiRaw(contents, modelIndex + 1).then(resolve).catch(reject);
                    }, 1200);
                    return;
                }

                reject(new Error(`Gemini API returned HTTP ${res.statusCode}: ${data.substring(0, 200)}`));
            });
        });

        req.on('timeout', () => {
            req.destroy();
            if (modelIndex < 2) {
                console.warn(`[GEMINI RETRY] Model ${model} timed out. Retrying in 1000ms...`);
                setTimeout(() => {
                    callGeminiRaw(contents, modelIndex + 1).then(resolve).catch(reject);
                }, 1000);
                return;
            }
            reject(new Error(`Gemini request timed out on model ${model}`));
        });

        req.on('error', (err) => {
            if (modelIndex < 2) {
                setTimeout(() => {
                    callGeminiRaw(contents, modelIndex + 1).then(resolve).catch(reject);
                }, 1000);
                return;
            }
            reject(new Error(`Gemini network error: ${err.message}`));
        });

        req.write(payload);
        req.end();
    });
}

/**
 * Generate assistant response
 */
async function generateGeneralResponse({
    userPrompt,
    conversationHistory = [],
    selectedLanguage = null,
    webResearch = null,
    regulatoryRag = null,
    databaseTool = null,
    intent = 'GENERAL_AI'
}) {
    const langCode = selectedLanguage || detectLanguage(userPrompt);
    const langConfig = LANGUAGE_CONFIG[langCode] || LANGUAGE_CONFIG['en-IN'];

    // Construct Context & System Instructions
    let systemDirective = `You are VERTEX AI — an intelligent, authoritative, and helpful general-purpose conversational assistant.
Your capabilities span:
- General knowledge, history, geography, and world affairs
- Computer science, software engineering, programming (Python, Java, C, C++, JavaScript, TypeScript, SQL, algorithms)
- Engineering, mathematics, science, physics, and university-level subjects
- Cybersecurity, tech developments, architecture, and secure coding
- Financial literacy, borrower protection, and digital lending safety in India

RESPONSE GUIDELINES:
1. Answer the user's actual question directly, accurately, and thoroughly.
2. NEVER force unrelated questions into a loan or scam warning. If asked about Python, programming, capitals, travel, or math, answer that specific subject directly.
3. LANGUAGE REQUIREMENT: ${langConfig.instruction}
4. Distinguish verified facts from assumptions. If uncertain, admit it honestly.
5. If source context is provided below, use it to ground your answer and cite facts accurately.`;

    if (webResearch && webResearch.searchPerformed && webResearch.results?.length > 0) {
        systemDirective += `\n\n[LIVE WEB RESEARCH RESULTS]\nThe following current information was retrieved in real time from public web sources:\n`;
        webResearch.results.forEach((r, idx) => {
            systemDirective += `[Source ${idx + 1}]: "${r.title}" (${r.url})\nSnippet: ${r.snippet}\n\n`;
        });
        systemDirective += `Synthesize these live search facts into your response and cite relevant source titles.`;
    } else if (webResearch && webResearch.searchError) {
        systemDirective += `\n\n[NOTICE: Live web research was attempted for this query, but was temporarily unavailable: "${webResearch.searchError}". Answer based on reliable training knowledge, and inform the user that live search was unavailable.]`;
    }

    if (regulatoryRag && regulatoryRag.hasEvidence && regulatoryRag.matches?.length > 0) {
        systemDirective += `\n\n[OFFICIAL REGULATORY & STATUTORY KNOWLEDGE]\n`;
        regulatoryRag.matches.forEach((m, idx) => {
            systemDirective += `[Doc ${idx + 1}]: ${m.title} (Section: ${m.section || 'General'})\n"${m.content.substring(0, 350)}..."\n\n`;
        });
    }

    if (databaseTool) {
        systemDirective += `\n\n[VERTEX CANONICAL DATABASE LOOKUP RESULT]\n${JSON.stringify(databaseTool, null, 2)}\nIncorporate these verified registry facts into your response.`;
    }

    // Build Gemini contents array preserving multi-turn history
    const contents = [];

    // Combine system directive into initial message context
    const initialInstruction = `${systemDirective}\n\nUser Question: ${userPrompt}`;

    if (conversationHistory.length > 0) {
        // Take up to last 6 turns to keep context fast and focused
        const recentHistory = conversationHistory.slice(-6);
        for (const turn of recentHistory) {
            contents.push({
                role: turn.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: turn.content || turn.text || '' }]
            });
        }
        // Append current prompt with instructions
        contents.push({
            role: 'user',
            parts: [{ text: `${systemDirective}\n\nUser Message: ${userPrompt}` }]
        });
    } else {
        contents.push({
            role: 'user',
            parts: [{ text: initialInstruction }]
        });
    }

    const result = await callGeminiRaw(contents);

    return {
        reply: result.text,
        modelUsed: result.model,
        language: langCode,
        languageName: langConfig.name
    };
}

module.exports = {
    generateGeneralResponse,
    detectLanguage,
    LANGUAGE_CONFIG,
    ACTIVE_MODELS
};

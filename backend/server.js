require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3050;

// Middleware
app.use(cors());
app.use(express.json({ limit: '16mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize database and seed if needed
const db = require('./database/database');
const seed = require('./database/seed');
const seedRbiLenders = require('./database/seed_rbi_lenders');
const seedRbiDla = require('./database/seed_rbi_dla');
const seedPartners = require('./database/seed_partners');

let initError = null;
let initialized = false;

async function initializeBackend() {
    if (initialized) return;
    await db.initialize();

    const seedState = await db.get(`
        SELECT
            (SELECT COUNT(*) FROM lenders) AS lenders,
            (SELECT COUNT(*) FROM rbi_dla_directory) AS dla,
            (SELECT COUNT(*) FROM partner_offers) AS partners,
            (SELECT COUNT(*) FROM data_sources_registry) AS sources
    `).catch(() => null);

    if (!seedState || seedState.lenders === 0) {
        await seed(db);
        await seedRbiLenders(db);
    }
    if (!seedState || seedState.dla === 0 || seedState.sources === 0) {
        await seedRbiDla(db);
    }
    if (!seedState || seedState.partners < 6) {
        await seedPartners(db);
    }
    try {
        const ragService = require('./services/ragService');
        await ragService.indexKnowledgeBase({ force: false });
    } catch (ragSyncErr) {
        console.warn('[STARTUP RAG SYNC] Skipped incremental KB indexing:', ragSyncErr.message);
    }
    initialized = true;
}

const initPromise = initializeBackend().catch((err) => {
    initError = err;
    console.error('❌ Database initialization failed:', err.message);
    if (require.main === module) {
        process.exit(1);
    }
});

app.ready = initPromise;
app.db = db;

app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    try {
        await initPromise;
        if (initError) {
            return res.status(503).json({
                error: 'Database unavailable',
                message: initError.message
            });
        }
        return next();
    } catch (err) {
        return res.status(503).json({
            error: 'Database initialization failed',
            message: err.message
        });
    }
});

// Diagnostic Version Endpoint (STEP 14)
app.get('/api/debug/version', (req, res) => {
    res.json({
        app: "ScamScope",
        debugVersion: "CHAT-FIX-2026-10-01",
        serverPid: process.pid,
        timestamp: new Date().toISOString(),
        chatRoutesVersion: "1.2.0-DIRECT-MAP",
        frontendChatVersion: "1.2.0-CACHE-BUSTED"
    });
});

// API Routes
app.get('/api/health', async (req, res) => {
    const llmService = require('./services/llmService');
    const shouldVerify = String(req.query.verify || '').trim() === '1' || String(req.query.probe || '').trim() === '1';
    const aiState = shouldVerify
        ? await llmService.probeGeminiConnectivity({ force: true })
        : llmService.getProviderAuthSnapshot();

    try {
        await initPromise;
        if (initError) {
            return res.status(503).json({
                status: 'degraded',
                aiProvider: 'gemini',
                aiConfigured: aiState.configured,
                aiAuthenticated: aiState.authenticated,
                aiAuthStatus: aiState.authStatus,
                aiKeyFormatValid: aiState.keyFormatValid,
                aiStatusMessage: aiState.statusMessage,
                database: 'error',
                error: initError.message
            });
        }
        const health = await db.healthCheck();
        return res.json({
            status: 'ok',
            aiProvider: 'gemini',
            aiConfigured: aiState.configured,
            aiAuthenticated: aiState.authenticated,
            aiAuthStatus: aiState.authStatus,
            aiKeyFormatValid: aiState.keyFormatValid,
            aiStatusMessage: aiState.statusMessage,
            database: health.ok ? 'connected' : 'error',
            dialect: health.dialect,
            mode: health.mode
        });
    } catch (err) {
        return res.status(503).json({
            status: 'error',
            aiProvider: 'gemini',
            aiConfigured: aiState.configured,
            aiAuthenticated: aiState.authenticated,
            aiAuthStatus: aiState.authStatus,
            aiKeyFormatValid: aiState.keyFormatValid,
            aiStatusMessage: aiState.statusMessage,
            database: 'disconnected',
            error: err.message
        });
    }
});

app.get('/api/diagnostics', async (req, res) => {
    const llmService = require('./services/llmService');
    const shouldVerify = String(req.query.verify || '').trim() === '1' || String(req.query.probe || '').trim() === '1';
    const aiState = shouldVerify
        ? await llmService.probeGeminiConnectivity({ force: true })
        : llmService.getProviderAuthSnapshot();
    res.json({
        providerDetected: 'gemini',
        apiKeyDetected: aiState.configured,
        aiConfigured: aiState.configured,
        aiAuthenticated: aiState.authenticated,
        aiAuthStatus: aiState.authStatus,
        aiKeyFormatValid: aiState.keyFormatValid,
        aiStatusMessage: aiState.statusMessage,
        googleSearchGroundingConfigured: true,
        researchServiceInitialized: true
    });
});

app.get('/api/research-test', async (req, res) => {
    try {
        const { GoogleGenAI } = globalThis.__VERTEX_GOOGLE_GENAI__ || require('@google/genai');
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

        const response = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: 'Research KreditBee in India. Identify its official website, developer/company information, lending partner information, and provide the URLs of the sources you used. Clearly distinguish facts from claims.',
            config: {
                tools: [{ googleSearch: {} }]
            }
        });

        let groundingSources = [];
        if (response.candidates && response.candidates[0].groundingMetadata && response.candidates[0].groundingMetadata.groundingChunks) {
            const chunks = response.candidates[0].groundingMetadata.groundingChunks;
            chunks.forEach(chunk => {
                if (chunk.web && chunk.web.uri) {
                    groundingSources.push({
                        title: chunk.web.title,
                        url: chunk.web.uri
                    });
                }
            });
        }

        res.json({
            success: true,
            model: 'gemini-3.8-flash',
            groundingUsed: groundingSources.length > 0,
            sources: groundingSources,
            answer: response.text
        });

    } catch (error) {
        res.json({
            success: false,
            model: 'gemini-3.8-flash',
            errorCategory: error.status || 'UNKNOWN',
            errorMessage: error.message,
            rawError: JSON.stringify(error, Object.getOwnPropertyNames(error))
        });
    }
});
app.get('/api/groq-research-test', async (req, res) => {
    try {
        const groqKey = process.env.GROQ_API_KEY;
        if (!groqKey) {
            return res.json({
                success: false,
                provider: 'groq',
                model: 'openai/gpt-oss-120b',
                errorCategory: 'MISSING_API_KEY',
                errorMessage: 'GROQ_API_KEY is not configured in .env'
            });
        }

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${groqKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'openai/gpt-oss-120b',
                messages: [{ role: 'user', content: 'Research KreditBee in India. Identify: \n1. official application/website\n2. developer/company\n3. lending partner(s)\n4. regulatory information\n5. privacy policy\n6. grievance/contact information\n7. relevant customer-review evidence.\n\nUse real web sources and return the URLs used.' }],
                tools: [{ type: 'browser_search' }]
            })
        });

        const data = await response.json();

        if (!response.ok) {
            return res.json({
                success: false,
                provider: 'groq',
                model: 'openai/gpt-oss-120b',
                errorCategory: data.error?.type || response.status,
                errorMessage: data.error?.message || 'Unknown Groq Error',
                rawError: JSON.stringify(data)
            });
        }

        let sources = [];
        const executedTools = data.choices[0]?.message?.executed_tools || [];

        executedTools.forEach(tool => {
            if (tool.search_results && tool.search_results.results) {
                tool.search_results.results.forEach(result => {
                    if (result.url) {
                        sources.push({
                            title: result.title || 'Source',
                            url: result.url,
                            snippet: (result.content || '').substring(0, 100)
                        });
                    }
                });
            }
        });

        // Deduplicate sources
        const uniqueSources = [];
        const seenUrls = new Set();
        sources.forEach(s => {
            if (!seenUrls.has(s.url)) {
                seenUrls.add(s.url);
                uniqueSources.push(s);
            }
        });

        res.json({
            success: true,
            provider: 'groq',
            model: 'openai/gpt-oss-120b',
            webResearchUsed: uniqueSources.length > 0,
            answer: data.choices[0]?.message?.content,
            sources: uniqueSources,
            citations: true,
            toolCallsCount: executedTools.length
        });

    } catch (error) {
        res.json({
            success: false,
            provider: 'groq',
            model: 'openai/gpt-oss-120b',
            errorCategory: 'RUNTIME_ERROR',
            errorMessage: error.message,
            cause: error.cause ? error.cause.message : null
        });
    }
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/applications', require('./routes/loanAssistanceRoutes'));
app.use('/api/analyze', require('./routes/analyzeRoutes'));
app.use('/api', require('./routes/modelStatusRoutes'));
app.use('/api/scan', require('./routes/scanRoutes'));
app.use('/api/scans', require('./routes/scanRoutes'));
app.use('/api/loan-analysis', require('./routes/loanAnalysisRoutes'));
app.use('/api/research', require('./routes/researchRoutes'));

app.use('/api/lenders', require('./routes/lenderRoutes'));
app.use('/api/rbi-cims', require('./routes/rbiCimsRoutes'));
app.use('/api/partners', require('./routes/partnerRoutes'));
app.use('/api/reports', require('./routes/userReportRoutes'));
app.use('/api/user-reports', require('./routes/userReportRoutes'));
app.use('/api/messages', require('./routes/messageScannerRoutes'));
app.use('/api/message', require('./routes/messageScannerRoutes'));
app.use('/api/apk', require('./routes/apkScannerRoutes'));
app.use('/api/calls', require('./routes/callScannerRoutes'));
app.use('/api/loans', require('./routes/loanAssistanceRoutes'));
app.use('/api/account', require('./routes/accountRoutes'));
app.use('/api/trust', require('./routes/trustRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/threats', require('./routes/threatRoutes'));
app.use('/api/audio', require('./routes/audioRoutes'));
app.use('/api/agreements', require('./routes/agreementRoutes'));
app.use('/api/privacy', require('./routes/privacyRoutes'));
app.use('/api/evidence', require('./routes/evidenceRoutes'));
app.use('/api/threat-history', require('./routes/historyRoutes'));
app.use('/api/scam-watch', require('./routes/scamWatchRoutes'));
app.use('/api/graph', require('./routes/graphRoutes'));
app.use('/api/emergency', require('./routes/emergencyRoutes'));
app.use('/api/awareness', require('./routes/awarenessRoutes'));

// 404 handler for API routes to never return HTML doctype
app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'ENDPOINT_NOT_FOUND',
        message: `API endpoint ${req.method} ${req.originalUrl} not found.`,
        availableEndpoints: [
            '/api/scan',
            '/api/messages/scan',
            '/api/apk/scan',
            '/api/calls/check',
            '/api/reports/submit',
            '/api/loans/student-apply',
            '/api/loans/personal-apply',
            '/api/account/summary',
            '/api/chat'
        ]
    });
});

// Non-API fallback cleanly returns structured JSON if legacy static HTML is absent
app.use((req, res) => {
    const legacyHtml = path.join(__dirname, '../frontend/index.html');
    if (fs.existsSync(legacyHtml)) {
        return res.sendFile(legacyHtml);
    }
    return res.status(404).json({ error: 'ROUTE_NOT_FOUND', message: 'Use Next.js frontend routes or /api/* endpoints.' });
});

if (require.main === module) {
    initPromise.then(() => {
        if (initError) {
            console.error('❌ Cannot start server cleanly:', initError.message);
            process.exit(1);
        }
        app.listen(PORT, () => {
            console.log(`⚡ ScamScope backend started on port ${PORT}`);
            console.log(`⚡ Active database dialect: ${db.dialect} (${db.mode})`);
        });
    }).catch((err) => {
        console.error('❌ Fatal startup error:', err.message);
        process.exit(1);
    });
}

module.exports = app;

/**
 * BorrowBeacon — Gemini Provider Connectivity & Non-Secret Error Handling Test Suite
 */

const assert = require('assert');
const http = require('http');
const express = require('express');
const path = require('path');

process.env.DB_CLIENT = process.env.DB_CLIENT || 'sqlite';

const llmService = require('../services/llmService');
const chatRoutes = require('../routes/chatRoutes');
const serverApp = require('../server');

function startMockGemini(modeState) {
    let lastReqHeaders = null;
    let lastReqUrl = '';
    const srv = http.createServer((req, res) => {
        lastReqHeaders = req.headers;
        lastReqUrl = req.url || '';
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            if (req.url && req.url.endsWith('/v1beta/models') && req.method === 'GET') {
                if (modeState.mode === 'ok') {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash' }] }));
                } else {
                    res.writeHead(modeState.statusCode || 401, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: { code: modeState.statusCode || 401, message: 'Mock failure' } }));
                }
                return;
            }

            if (modeState.mode === 'ok') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    candidates: [{ content: { parts: [{ text: 'Verified guidance grounded in RBI rules.' }] } }]
                }));
                return;
            }

            res.writeHead(modeState.statusCode || 401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                error: {
                    code: modeState.statusCode || 401,
                    message: `Upstream failure for key=${process.env.GEMINI_API_KEY}`
                }
            }));
        });
    });

    return new Promise((resolve) => {
        srv.listen(0, '127.0.0.1', () => {
            resolve({
                server: srv,
                baseUrl: `http://127.0.0.1:${srv.address().port}`,
                getLastRequest: () => ({ headers: lastReqHeaders, url: lastReqUrl })
            });
        });
    });
}

function startExpressApp() {
    const app = express();
    app.use(express.json());
    app.use('/api/chat', chatRoutes);
    return new Promise((resolve) => {
        const srv = app.listen(0, '127.0.0.1', () => {
            resolve({ server: srv, baseUrl: `http://127.0.0.1:${srv.address().port}` });
        });
    });
}

async function runTests() {
    console.log('==================================================================');
    console.log(' BorrowBeacon — Provider Connectivity & Secret Hygiene Test Suite ');
    console.log('==================================================================');

    const origEnv = {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_API_BASE_URL: process.env.GEMINI_API_BASE_URL
    };

    const modeState = { mode: 'ok', statusCode: 200 };
    const mockGemini = await startMockGemini(modeState);
    const chatApp = await startExpressApp();
    let passed = 0;

    try {
        await serverApp.ready;

        // 1. Key sanitization strips quotes/whitespace and never prints key in URLs or logs
        process.env.GEMINI_API_KEY = '  "AIzaSyTestFakeKeyDoNotLeak1234567890"  ';
        process.env.GEMINI_API_BASE_URL = mockGemini.baseUrl;
        const clean = llmService.getSanitizedApiKey();
        assert.strictEqual(clean, 'AIzaSyTestFakeKeyDoNotLeak1234567890');
        assert.ok(!llmService.sanitizeProviderText(`fail https://x/?key=${clean}`, clean).includes(clean));
        console.log('[PASS] 1. Key sanitization strips whitespace/quotes and redacts key patterns.');
        passed++;

        // 2. Unverified configured key reports aiConfigured=true WITHOUT claiming authentication
        const beforeSnap = llmService.getProviderAuthSnapshot();
        assert.strictEqual(beforeSnap.configured, true);
        assert.strictEqual(beforeSnap.authenticated, null, 'aiConfigured must not imply authentication succeeded');
        assert.strictEqual(beforeSnap.authStatus, 'unverified');

        const statusResUnverified = await fetch(`${chatApp.baseUrl}/api/chat/status`);
        const statusJsonUnverified = await statusResUnverified.json();
        assert.strictEqual(statusJsonUnverified.aiEngine.configured, true);
        assert.strictEqual(statusJsonUnverified.aiEngine.authenticated, null);
        assert.strictEqual(statusJsonUnverified.aiEngine.authStatus, 'unverified');
        assert.ok(!JSON.stringify(statusJsonUnverified).includes(clean));
        console.log('[PASS] 2. /api/chat/status distinguishes aiConfigured from verified authentication.');
        passed++;

        // 3. Authentication uses x-goog-api-key header (never query string) and verifies HTTP 200
        modeState.mode = 'ok';
        const chatOk = await fetch(`${chatApp.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Is KreditBee safe?' })
        });
        assert.strictEqual(chatOk.status, 200);
        const lastReq = mockGemini.getLastRequest();
        assert.ok(!lastReq.url.includes('key='), 'API key must NOT be appended to URL query params');
        assert.strictEqual(lastReq.headers['x-goog-api-key'], clean, 'API key must be sent in x-goog-api-key header');
        assert.strictEqual(llmService.getProviderAuthSnapshot().authenticated, true);
        console.log('[PASS] 3. Requests send API key securely via x-goog-api-key header.');
        passed++;

        // 4. Tailored non-secret HTTP 401, 403, 429, and network error handling
        const cases = [
            { mode: 'err', code: 401, expectedErr: 'AI_PROVIDER_AUTH_ERROR', rx: /needs attention|key/i, auth: false },
            { mode: 'err', code: 403, expectedErr: 'AI_PROVIDER_FORBIDDEN', rx: /restricted|permission/i, auth: false },
            { mode: 'err', code: 429, expectedErr: 'AI_PROVIDER_RATE_LIMITED', rx: /rate limit|quota/i, auth: true }
        ];
        for (const c of cases) {
            modeState.mode = c.mode;
            modeState.statusCode = c.code;
            const res = await fetch(`${chatApp.baseUrl}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: 'Is KreditBee safe?' })
            });
            assert.strictEqual(res.status, 503);
            const j = await res.json();
            assert.strictEqual(j.error, c.expectedErr);
            assert.ok(c.rx.test(`${j.message} ${j.reason}`), `Expected message for ${c.code} to match ${c.rx}, got: ${j.reason}`);
            assert.ok(!JSON.stringify(j).includes(clean), 'Error payload must never leak API key');
            assert.strictEqual(llmService.getProviderAuthSnapshot().authenticated, c.auth);
        }

        // Network failure case
        process.env.GEMINI_API_BASE_URL = 'http://127.0.0.1:59997';
        const netRes = await fetch(`${chatApp.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Is KreditBee safe?' })
        });
        assert.strictEqual(netRes.status, 503);
        const netJson = await netRes.json();
        assert.ok(['AI_PROVIDER_NETWORK_ERROR', 'AI_PROVIDER_TIMEOUT'].includes(netJson.error));
        assert.ok(/connectivity|retry/i.test(`${netJson.message} ${netJson.reason}`));
        assert.ok(!JSON.stringify(netJson).includes(clean));
        console.log('[PASS] 4. Tailored non-secret responses verified for 401, 403, 429, and network failures.');
        passed++;

        // 5. Real .env Gemini connectivity probe (non-secret status check)
        if (origEnv.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = origEnv.GEMINI_API_KEY;
        if (origEnv.GEMINI_API_BASE_URL === undefined) delete process.env.GEMINI_API_BASE_URL;
        else process.env.GEMINI_API_BASE_URL = origEnv.GEMINI_API_BASE_URL;

        const liveProbe = await llmService.probeGeminiConnectivity({ force: true, timeoutMs: 8000 });
        assert.strictEqual(typeof liveProbe.configured, 'boolean');
        assert.ok(['boolean', 'object'].includes(typeof liveProbe.authenticated)); // boolean or null
        assert.ok(!String(liveProbe.statusMessage || '').includes(process.env.GEMINI_API_KEY || '__NONE__'));
        console.log(
            `[INFO] 5. Live .env Gemini probe => configured=${liveProbe.configured}, keyFormatValid=${liveProbe.keyFormatValid}, authenticated=${liveProbe.authenticated}, authStatus=${liveProbe.authStatus}`
        );
        console.log(`          Status Note: ${liveProbe.statusMessage}`);
        if (process.argv.includes('--require-live')) {
            assert.strictEqual(liveProbe.authenticated, true, 'Live Gemini authentication must succeed when --require-live is set');
        }
        passed++;

        console.log(`\n✅ ALL ${passed}/${passed} PROVIDER CONNECTIVITY CHECKS PASSED (ZERO SECRETS EXPOSED).`);
    } finally {
        if (origEnv.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = origEnv.GEMINI_API_KEY;
        if (origEnv.GEMINI_API_BASE_URL === undefined) delete process.env.GEMINI_API_BASE_URL;
        else process.env.GEMINI_API_BASE_URL = origEnv.GEMINI_API_BASE_URL;
        await new Promise((r) => mockGemini.server.close(r));
        await new Promise((r) => chatApp.server.close(r));
        const db = require('../database/database');
        await db.close();
    }
}

runTests().catch((err) => {
    console.error('❌ Provider connectivity suite failed:', err);
    process.exit(1);
});

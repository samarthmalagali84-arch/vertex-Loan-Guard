const assert = require('assert');
const http = require('http');
const express = require('express');
const db = require('../database/database');
const ragService = require('../services/ragService');
const llmService = require('../services/llmService');
const chatRoutes = require('../routes/chatRoutes');
const {
    classifyAssistantIntent,
    extractEntityIdentifier,
    inspectLenderOrAppInRegistry,
    filterRelevantRagMatches
} = require('../services/assistantDomainService');

function startTestServer() {
    const app = express();
    app.use(express.json());
    app.use('/api/chat', chatRoutes);
    return new Promise((resolve) => {
        const srv = app.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            resolve({ server: srv, baseUrl: `http://127.0.0.1:${addr.port}` });
        });
    });
}

function startMockGeminiServer(modeState) {
    let lastCapturedRequest = null;
    const srv = http.createServer((req, res) => {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                lastCapturedRequest = JSON.parse(body || '{}');
            } catch {
                lastCapturedRequest = { raw: body };
            }

            if (modeState.mode === 'auth_error') {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: { code: 401, message: 'API key not valid' } }));
                return;
            }
            if (modeState.mode === 'outage') {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: { code: 503, message: 'Model overloaded' } }));
                return;
            }
            if (modeState.mode === 'empty') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ candidates: [{ content: { parts: [] } }] }));
                return;
            }

            const sysText = lastCapturedRequest?.systemInstruction?.parts?.[0]?.text || '';
            const userText = (lastCapturedRequest?.contents || []).slice(-1)[0]?.parts?.[0]?.text || '';
            const reply = modeState.responder(userText, sysText);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                candidates: [{ content: { parts: [{ text: reply }] } }]
            }));
        });
    });

    return new Promise((resolve) => {
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            resolve({
                server: srv,
                baseUrl: `http://127.0.0.1:${addr.port}`,
                getLastRequest: () => lastCapturedRequest
            });
        });
    });
}

async function runTests() {
    console.log('==================================================================');
    console.log(' VERTEX — Focused Loan-Safety & Provider Integrity Test Suite');
    console.log('==================================================================');

    await db.initialize();
    await ragService.indexKnowledgeBase({ force: false });

    const origBaseUrl = process.env.GEMINI_API_BASE_URL;
    const origKey = process.env.GEMINI_API_KEY;
    const origGroqKey = process.env.GROQ_API_KEY;
    const mockState = {
        mode: 'ok',
        responder: () => 'Mock response'
    };

    const mockGemini = await startMockGeminiServer(mockState);
    const appServer = await startTestServer();
    let passed = 0;

    try {
        // 1. Domain scope classification checks
        assert.strictEqual(classifyAssistantIntent('What is 25 * 14?'), 'OUT_OF_SCOPE');
        assert.strictEqual(classifyAssistantIntent('Explain Python inheritance with an example'), 'OUT_OF_SCOPE');
        assert.strictEqual(classifyAssistantIntent('What is the capital of Japan?'), 'OUT_OF_SCOPE');
        assert.strictEqual(classifyAssistantIntent('Is this loan app safe?'), 'APP_LEGITIMACY');
        assert.strictEqual(classifyAssistantIntent('Recovery agents are calling at 11 PM and threatening my contacts'), 'PRIVACY_MISUSE');
        assert.strictEqual(classifyAssistantIntent('They asked for an upfront processing fee before disbursal'), 'SCAM_OR_UPFRONT_FEE');
        assert.strictEqual(classifyAssistantIntent('I am struggling to repay my EMI this month'), 'REPAYMENT_DIFFICULTY');
        // Multi-turn follow-up keeps loan context without shifting off-topic
        assert.strictEqual(
            classifyAssistantIntent('Where should I file that complaint?', [
                { role: 'user', content: 'A loan app is threatening to message my contacts' }
            ]),
            'COMPLAINT_ESCALATION'
        );
        // Multi-turn shift to coding still blocked
        assert.strictEqual(
            classifyAssistantIntent('Now write a Python binary search', [
                { role: 'user', content: 'Is KreditBee safe?' }
            ]),
            'OUT_OF_SCOPE'
        );
        console.log('[PASS] 1. Scope classifier isolates loan-safety/cybercrime from coding/math/trivia.');
        passed++;

        // 2. Entity extraction must NOT treat "this" or acronyms like "EMI" as an app name
        const missingId = extractEntityIdentifier('Is this loan app safe?');
        assert.strictEqual(missingId.queryTerm, null);
        assert.strictEqual(missingId.packageName, null);
        const emiId = extractEntityIdentifier('I am struggling to repay my EMI this month');
        assert.strictEqual(emiId.queryTerm, null);
        const kbId = extractEntityIdentifier('Is KreditBee safe? Which lender is behind it?');
        assert.strictEqual(kbId.queryTerm, 'KreditBee');
        const pkgId = extractEntityIdentifier('Check https://play.google.com/store/apps/details?id=com.kreditbee.android');
        assert.strictEqual(pkgId.packageName, 'com.kreditbee.android');
        console.log('[PASS] 2. Identifier extraction ignores pronouns like "this" and extracts brands/package IDs.');
        passed++;

        // 3. Registry inspection identifies lender behind known app & marks missing ID cleanly
        const missingReg = await inspectLenderOrAppInRegistry('Is this loan app safe?');
        assert.strictEqual(missingReg.missingIdentifier, true);
        assert.strictEqual(missingReg.isRegistered, false);
        assert.ok(missingReg.notChecked.length >= 2);

        const kbReg = await inspectLenderOrAppInRegistry('Is KreditBee safe?');
        assert.strictEqual(kbReg.missingIdentifier, false);
        assert.strictEqual(kbReg.isRegistered, true);
        assert.ok(kbReg.associatedLenders.some(l => /Krazybee/i.test(l)), 'Expected Krazybee lender behind KreditBee');
        console.log('[PASS] 3. Registry lookup checks RBI DLA/lenders/Sachet and resolves Krazybee behind KreditBee.');
        passed++;

        // 4. Student loan KB must NOT leak onto unrelated recovery/upfront-fee queries
        const rawFeeRag = await ragService.searchRegulatoryKnowledge('They asked for an upfront processing fee before disbursal', 4);
        const filteredFeeRag = filterRelevantRagMatches('They asked for an upfront processing fee before disbursal', 'SCAM_OR_UPFRONT_FEE', rawFeeRag);
        assert.ok(
            filteredFeeRag.matches.every(m => !/student_loan/i.test(m.sourcePath)),
            'Must not attach student loan guidelines to an advance-fee scam query'
        );
        console.log('[PASS] 4. Topic filter prevents unrelated student-loan or off-topic RBI material.');
        passed++;

        // 5. Off-topic POST /api/chat returns focused refusal (HTTP 200, OUT_OF_SCOPE) without calling AI
        process.env.GEMINI_API_BASE_URL = mockGemini.baseUrl;
        process.env.GEMINI_API_KEY = 'test-mock-key';
        mockState.mode = 'auth_error'; // even if provider is failing, off-topic policy handles scope directly

        const offTopicRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Explain Python inheritance with an example' })
        });
        assert.strictEqual(offTopicRes.status, 200);
        const offTopicJson = await offTopicRes.json();
        assert.strictEqual(offTopicJson.success, true);
        assert.strictEqual(offTopicJson.intent, 'OUT_OF_SCOPE');
        assert.strictEqual(offTopicJson.provider, 'vertex-scope-guard');
        assert.ok(/loan safety/i.test(offTopicJson.reply), 'Off-topic refusal must mention loan safety scope');
        assert.ok(offTopicJson.suggestions.every(s => !/python|japan/i.test(s)), 'Suggestions must stay loan-related');
        console.log('[PASS] 5. Off-topic question cleanly declined and redirected to loan safety.');
        passed++;

        // 6. CRITICAL: Failed AI provider (401, 503 outage, missing key, empty completion) MUST NOT return HTTP 200
        mockState.mode = 'auth_error';
        const authErrRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Is KreditBee safe?' })
        });
        assert.strictEqual(authErrRes.status, 503, 'Auth failure must return HTTP 503, never 200');
        const authErrJson = await authErrRes.json();
        assert.strictEqual(authErrJson.success, false);
        assert.strictEqual(authErrJson.error, 'AI_PROVIDER_AUTH_ERROR');
        assert.strictEqual(authErrJson.reply, undefined, 'Failed AI response must not invent a fake reply field');
        assert.ok(authErrJson.toolExecution && authErrJson.toolExecution.isRegistered === true);

        delete process.env.GROQ_API_KEY;
        mockState.mode = 'outage';
        const outageRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Recovery agents are threatening to call my contacts' })
        });
        assert.strictEqual(outageRes.status, 503, 'Provider outage must return HTTP 503, never 200');
        const outageJson = await outageRes.json();
        assert.strictEqual(outageJson.success, false);
        assert.strictEqual(outageJson.error, 'AI_PROVIDER_UNAVAILABLE');

        delete process.env.GEMINI_API_KEY;
        const missingKeyRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'I cannot repay my EMI this month' })
        });
        assert.strictEqual(missingKeyRes.status, 503);
        const missingKeyJson = await missingKeyRes.json();
        assert.strictEqual(missingKeyJson.success, false);
        assert.strictEqual(missingKeyJson.error, 'AI_PROVIDER_NOT_CONFIGURED');
        console.log('[PASS] 6. Provider failures (401, 503, missing key) return explicit HTTP 503 (never disguised HTTP 200).');
        passed++;

        // 7. Live-provider HTTP 200 flow verifies grounded systemInstruction on:
        //    (a) insufficient app legitimacy ("Is this loan app safe?")
        //    (b) known lender lookup ("Is KreditBee safe?")
        //    (c) recovery harassment + privacy misuse
        //    (d) upfront fee / repayment difficulty
        process.env.GEMINI_API_KEY = 'test-mock-key';
        mockState.mode = 'ok';
        mockState.responder = (userText) => {
            if (/this loan app/i.test(userText)) {
                return 'What was checked: RBI DLA directory & NBFC list. No app name, Play Store link, lender name, or KFS was provided, so there is not enough evidence to recommend borrowing. Please share the app name/store link, lender name, or KFS.';
            }
            if (/KreditBee/i.test(userText)) {
                return 'Checked VERTEX RBI DLA directory and lender registry (Krazybee Services Private Limited). Not checked: your live APK permissions or Key Fact Statement (KFS). A registry match is only one signal and does not guarantee safety.';
            }
            return 'Do not pay under coercion. Call 1930 / cybercrime.gov.in for cyber-fraud or blackmail, complain to the lender GRO (and RBI Ombudsman cms.rbi.org.in after 30 days) for regulated lenders, and report illegal apps on sachet.rbi.org.in.';
        };

        // (a) Insufficient details
        const vagueAppRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Is this loan app safe?' })
        });
        assert.strictEqual(vagueAppRes.status, 200);
        const vagueJson = await vagueAppRes.json();
        assert.strictEqual(vagueJson.success, true);
        assert.strictEqual(vagueJson.intent, 'APP_LEGITIMACY');
        assert.strictEqual(vagueJson.toolExecution.missingIdentifier, true);
        const vagueSys = mockGemini.getLastRequest().systemInstruction.parts[0].text;
        assert.ok(vagueSys.includes('"missingIdentifier": true'));
        assert.ok(/not a guarantee/i.test(vagueSys));
        assert.ok(/not enough evidence/i.test(vagueSys));

        // (b) Recovery harassment + privacy misuse
        const harassRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'Recovery agents are calling at 11 PM and threatening to send morphed photos to my contacts. Where should I report?'
            })
        });
        assert.strictEqual(harassRes.status, 200);
        const harassJson = await harassRes.json();
        assert.strictEqual(harassJson.success, true);
        assert.strictEqual(harassJson.intent, 'PRIVACY_MISUSE');
        assert.ok(harassJson.sources.some(s => /harassment|1930/i.test(s.title)));
        const harassSys = mockGemini.getLastRequest().systemInstruction.parts[0].text;
        assert.ok(/08:00.*19:00|19:00/i.test(harassSys), 'Verified calling hours should be grounded in RAG context');
        assert.ok(!/Section 383\/384 BNS/i.test(harassSys), 'Uncertain mixed IPC/BNS section numbers must not appear');

        // (c) Repayment difficulty
        const repayRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'I am having difficulty repaying my EMI after losing my job.'
            })
        });
        assert.strictEqual(repayRes.status, 200);
        const repayJson = await repayRes.json();
        assert.strictEqual(repayJson.intent, 'REPAYMENT_DIFFICULTY');
        assert.strictEqual(repayJson.toolExecution, null, 'Generic EMI question must not fabricate a registry entity lookup');

        // (d) Kannada loan query auto-overrides default en-IN UI dropdown & resolves transliterated brand
        const knRes = await fetch(`${appServer.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'ಈ ಲೋನ್ ಆಪ್ ಸುರಕ್ಷಿತವೇ? ಕ್ರೆಡಿಟ್ ಬೀ ಬಗ್ಗೆ ತಿಳಿಸಿ',
                selectedLanguage: 'en-IN'
            })
        });
        assert.strictEqual(knRes.status, 200);
        const knJson = await knRes.json();
        assert.strictEqual(knJson.success, true);
        assert.strictEqual(knJson.intent, 'APP_LEGITIMACY');
        assert.strictEqual(knJson.language, 'kn-IN');
        assert.ok(knJson.toolExecution && knJson.toolExecution.associatedLenders.some(l => /Krazybee/i.test(l)));

        console.log('[PASS] 7. Live-provider prompt & HTTP integration verified across legitimacy, harassment, privacy, repayment, and Kannada auto-detection.');
        passed++;

        console.log(`\n✅ ALL ${passed}/${passed} ASSISTANT LOAN-SAFETY & PROVIDER INTEGRITY TESTS PASSED.`);
    } finally {
        if (origBaseUrl === undefined) delete process.env.GEMINI_API_BASE_URL;
        else process.env.GEMINI_API_BASE_URL = origBaseUrl;

        if (origKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = origKey;

        if (origGroqKey === undefined) delete process.env.GROQ_API_KEY;
        else process.env.GROQ_API_KEY = origGroqKey;

        appServer.server.closeAllConnections?.();
        mockGemini.server.closeAllConnections?.();
        appServer.server.close();
        mockGemini.server.close();
    }
}

runTests().catch((err) => {
    console.error('❌ Test failed:', err);
    process.exit(1);
});

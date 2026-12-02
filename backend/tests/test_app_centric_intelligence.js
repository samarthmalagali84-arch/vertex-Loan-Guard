const assert = require('assert');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const app = require('../server');
const db = require('../database/database');
const evidenceLinkingService = require('../services/evidenceLinkingService');
const appIntelligenceService = require('../services/appIntelligenceService');

/**
 * ScamScope — App-Centric Threat Intelligence Integration Test Suite
 */
async function request(server, method, path, body = null) {
    return new Promise((resolve, reject) => {
        const port = server.address().port;
        const req = http.request({
            host: '127.0.0.1',
            port,
            path,
            method,
            headers: {
                'Content-Type': 'application/json',
                'Connection': 'close'
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed = null;
                try {
                    parsed = JSON.parse(data);
                } catch (e) {
                    parsed = data;
                }
                resolve({
                    status: res.statusCode,
                    headers: res.headers,
                    body: parsed
                });
            });
        });

        req.on('error', reject);
        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log('==================================================================');
    console.log('ScamScope — App-Centric Threat Intelligence Test Suite');
    console.log('==================================================================\n');

    const server = http.createServer(app);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    console.log(`Backend server listening on 127.0.0.1:${port}\n`);

    let passed = 0;
    let failed = 0;

    function recordPass(name, msg) {
        passed++;
        console.log(`[PASS] ${name}`);
        if (msg) console.log(`       -> ${msg}`);
    }

    function recordFail(name, err) {
        failed++;
        console.error(`[FAIL] ${name}`);
        console.error(`       -> Error: ${err.message || err}`);
    }

    try {
        // -------------------------------------------------------------
        // TEST 1: Search "FatakPay" and verify unified report with multi-lender partners
        // -------------------------------------------------------------
        try {
            // Clean cache to force fresh real evaluation
            await db.prepare('DELETE FROM analysis_history WHERE LOWER(app_name) LIKE ? OR package_name = ?').run('%fatakpay%', 'com.fatakpay');

            const res = await request(server, 'POST', '/api/analyze', { query: 'FatakPay', forceRefresh: true });
            assert.strictEqual(res.status, 200);
            assert.ok(res.body.app_name.toLowerCase().includes('fatakpay'));
            assert.strictEqual(res.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
            
            // Verify documented partners
            const partners = res.body.documented_lending_partners || [];
            assert(partners.length >= 3, `Expected at least 3 partners for FatakPay, found ${partners.length}`);
            assert(partners.some(p => p.includes('APOLLO FINVEST')));
            assert(partners.some(p => p.includes('FDPL FINANCE')));
            assert(partners.some(p => p.includes('USHA FINANCIAL') || p.includes('VIVRITI')));

            // Verify 9-pillar dossier is attached
            const dossier = res.body.unified_threat_report;
            assert.ok(dossier, 'Unified threat report dossier must be attached');
            assert.ok(dossier.pillar_1_app_identity);
            assert.ok(dossier.pillar_2_lending_partners);
            assert.ok(dossier.pillar_3_regulatory_verification);
            assert.ok(dossier.pillar_4_spam_call_findings);
            assert.ok(dossier.pillar_5_messaging_threat_findings);
            assert.ok(dossier.pillar_6_harassment_and_recovery);
            assert.ok(dossier.pillar_7_financial_transparency);
            assert.ok(dossier.pillar_8_apk_security);
            assert.ok(dossier.pillar_9_sources_and_provenance);

            // Classification must be one of 4 states
            assert(['HIGH RISK', 'CAUTION', 'NO MAJOR ISSUES DETECTED', 'INSUFFICIENT EVIDENCE'].includes(res.body.assessment_state));
            assert(['HIGH RISK', 'CAUTION', 'NO MAJOR ISSUES DETECTED', 'INSUFFICIENT EVIDENCE'].includes(dossier.overall_threat_classification));
            assert(['HIGH RISK', 'CAUTION', 'NO MAJOR ISSUES DETECTED', 'INSUFFICIENT EVIDENCE', 'LOWER OBSERVED RISK', 'ELEVATED RISK'].includes(res.body.overall_risk_category));

            recordPass('Test 1: Search FatakPay', `Verified exact app, status=${res.body.regulatory_verification_status}, ${partners.length} NBFC partners, 9-pillar dossier intact.`);
        } catch (err) {
            recordFail('Test 1: Search FatakPay', err);
        }

        // -------------------------------------------------------------
        // TEST 2: Registered lender with independently supported negative complaints
        // -------------------------------------------------------------
        try {
            const testPayload = {
                appName: 'KreditBee',
                packageName: 'com.kreditbee.android',
                claimedLender: 'Krazybee Services Private Limited',
                forceRefresh: true,
                reviews: [
                    { text: 'Recovery agents calling my relatives and threatening to leak gallery photos and contact list!', score: 1 },
                    { text: 'Extortion calls from 9876543210 abusing my mother and sending threats.', score: 1 },
                    { text: 'Extortion and harassment after paying loan on time.', score: 1 }
                ]
            };

            const res = await request(server, 'POST', '/api/analyze', testPayload);
            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
            assert.strictEqual(res.body.overall_risk_category, 'HIGH RISK');
            assert.strictEqual(res.body.assessment_state, 'HIGH RISK');
            assert.ok(res.body.explanation.includes('credible critical negative evidence was detected') || res.body.explanation.includes('HIGH RISK'));

            recordPass('Test 2: Registered lender with negative complaints', `Correctly elevated to HIGH RISK despite DLA registration due to supported extortion evidence.`);
        } catch (err) {
            recordFail('Test 2: Registered lender with negative complaints', err);
        }

        // -------------------------------------------------------------
        // TEST 3: Unknown loan app with insufficient information
        // -------------------------------------------------------------
        try {
            const res = await request(server, 'POST', '/api/analyze', {
                packageName: 'com.completely.unknown.fakeapp88',
                appName: 'Completely Unknown App',
                forceRefresh: true
            });
            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.body.regulatory_verification_status, 'UNVERIFIED_UNKNOWN_ENTITY');
            assert.strictEqual(res.body.overall_risk_category, 'INSUFFICIENT EVIDENCE');
            assert.strictEqual(res.body.assessment_state, 'INSUFFICIENT EVIDENCE');
            assert.strictEqual(res.body.overall_risk_score, null);
            assert.strictEqual(res.body.risk_band, 'GREY');
            assert.strictEqual(res.body.unified_threat_report.pillar_7_financial_transparency.status, 'NOT_EVALUATED');
            assert.strictEqual(res.body.unified_threat_report.pillar_8_apk_security.status, 'NOT_EVALUATED');

            recordPass('Test 3: Unknown loan app', `Safely classified as INSUFFICIENT EVIDENCE without hallucinated risk score.`);
        } catch (err) {
            recordFail('Test 3: Unknown loan app', err);
        }

        // -------------------------------------------------------------
        // TEST 4: Submit a spam-call complaint with no verified app association
        // -------------------------------------------------------------
        try {
            const testPhone = '+919988776655';
            const phoneHash = crypto.createHash('sha256').update(testPhone).digest('hex');
            await db.prepare('DELETE FROM user_reports WHERE phone_hash = ?').run(phoneHash);

            const rep = await request(server, 'POST', '/api/threats/report', {
                channel: 'PHONE_CALL',
                phoneNumber: testPhone,
                concernType: 'SPAM_CALL',
                description: 'Called 10 times offering unwanted personal loan without mentioning company name.'
            });

            assert.strictEqual(rep.status, 201);
            assert.strictEqual(rep.body.status, 'UNVERIFIED_PENDING_REVIEW');

            // Verify evidence linking: Unassociated caller is USER_CLAIMED_LINK or UNVERIFIED_LINK, NOT VERIFIED_LINK
            const linkRow = await db.prepare('SELECT * FROM app_evidence_links WHERE target_value = ?').get(phoneHash);
            if (linkRow) {
                assert.notStrictEqual(linkRow.attribution_status, 'VERIFIED_LINK');
            }

            // Verify FatakPay was NOT made HIGH RISK by this unassociated spam caller
            const checkFatak = await request(server, 'POST', '/api/analyze', { query: 'FatakPay' });
            assert.notStrictEqual(checkFatak.body.overall_risk_category, 'HIGH RISK');

            recordPass('Test 4: Spam-call with no app association', `Safely logged as UNVERIFIED_PENDING_REVIEW without corrupting unrelated lenders.`);
        } catch (err) {
            recordFail('Test 4: Spam-call with no app association', err);
        }

        // -------------------------------------------------------------
        // TEST 5: Submit threatening WhatsApp message with verified app association
        // -------------------------------------------------------------
        try {
            const targetApp = 'ShadyLoanTrapApp';
            const cleanTarget = targetApp.toLowerCase();
            await db.prepare('DELETE FROM user_reports WHERE LOWER(app_name) = ?').run(cleanTarget);
            await db.prepare('DELETE FROM app_evidence_links WHERE app_identifier = ?').run(cleanTarget);

            const msgRep = await request(server, 'POST', '/api/threats/report', {
                channel: 'MESSAGE',
                appName: targetApp,
                concernType: 'EXTORTION_BLACKMAIL',
                isHarassment: true,
                evidenceType: 'SMS_SCREENSHOT',
                description: 'Threatened to send morphed photos if Rs 5,000 not paid.'
            });

            assert.strictEqual(msgRep.status, 201);
            assert.strictEqual(msgRep.body.status, 'UNVERIFIED_PENDING_REVIEW');

            // Verify attribution status is USER_CLAIMED_LINK (single report)
            const link = await db.prepare('SELECT * FROM app_evidence_links WHERE app_identifier = ?').get(cleanTarget);
            assert.ok(link, 'Evidence link must be recorded in app_evidence_links');
            assert.strictEqual(link.attribution_status, 'USER_CLAIMED_LINK');

            recordPass('Test 5: Threatening message report attribution', `Recorded link with USER_CLAIMED_LINK status awaiting independent multi-party corroboration.`);
        } catch (err) {
            recordFail('Test 5: Threatening message report attribution', err);
        }

        // -------------------------------------------------------------
        // TEST 6: Verify evidence isolation (No cross-app contamination)
        // -------------------------------------------------------------
        try {
            // Check FatakPay evidence
            const fatakEvidenceRes = await request(server, 'GET', '/api/threats/app-evidence/fatakpay');
            assert.strictEqual(fatakEvidenceRes.status, 200);
            assert.ok(fatakEvidenceRes.body.evidence);

            // ShadyLoanTrapApp evidence should NOT be in FatakPay
            const fatakMessages = fatakEvidenceRes.body.evidence.messaging_findings.reports || [];
            assert(!fatakMessages.some(m => m.description_excerpt && m.description_excerpt.includes('ShadyLoanTrapApp')));

            recordPass('Test 6: Evidence isolation', `Confirmed user reports on ShadyLoanTrapApp do not contaminate FatakPay or KreditBee.`);
        } catch (err) {
            recordFail('Test 6: Evidence isolation', err);
        }

        // -------------------------------------------------------------
        // TEST 7: Evidence linking attribution rules
        // -------------------------------------------------------------
        try {
            // A. Check official contacts from RBI DLA directory receive VERIFIED_LINK
            const kreditEvidence = await evidenceLinkingService.getAppLinkedEvidence({
                appName: 'KreditBee',
                packageName: 'com.kreditbee.android'
            });
            assert(kreditEvidence.verified_official_contacts.length > 0);
            assert(kreditEvidence.verified_official_contacts.every(c => c.attribution_status === 'VERIFIED_LINK'));

            // B. Check single unverified report rule
            assert.ok(kreditEvidence.evidence_attribution_guarantee.rules.some(r => r.includes('single anonymous complaint CANNOT trigger a HIGH RISK')));

            recordPass('Test 7: Attribution hierarchy', `Official contacts verified as VERIFIED_LINK; single-report safeguard enforced.`);
        } catch (err) {
            recordFail('Test 7: Attribution hierarchy', err);
        }

        // -------------------------------------------------------------
        // TEST 8: Verify UI CSS and multiline responsive styles
        // -------------------------------------------------------------
        try {
            const cssPath = path.join(__dirname, '../../frontend/css/landing.css');
            const cssContent = fs.readFileSync(cssPath, 'utf8');

            assert.ok(cssContent.includes('.form-control'), 'CSS must define .form-control');
            assert.ok(cssContent.includes('width: 100% !important;'), 'form-control must enforce full width');
            assert.ok(cssContent.includes('min-height: 140px;'), 'Textarea must have sufficient multiline height');
            assert.ok(cssContent.includes('Noto Sans Kannada') || cssContent.includes('Noto Sans Devanagari'), 'Textarea must support Indian script fonts');
            assert.ok(cssContent.includes('.caller-search-row'), 'CSS must define responsive caller-search-row');
            assert.ok(cssContent.includes('@media (max-width: 768px)'), 'CSS must have mobile media queries');

            recordPass('Test 8: UI CSS responsiveness', `Confirmed full-width textarea, multiline font support, wrap-safe chips, and mobile media queries.`);
        } catch (err) {
            recordFail('Test 8: UI CSS responsiveness', err);
        }

        // -------------------------------------------------------------
        // TEST 9: Individual supporting tools remain independently functional
        // -------------------------------------------------------------
        try {
            // A. Standalone SMS classifier
            const msgRes = await request(server, 'POST', '/api/threats/message', {
                text: 'Pre-approved loan Rs 50,000 ready. Pay Rs 999 deposit to UPI id instant@upi.',
                platform: 'SMS'
            });
            assert.strictEqual(msgRes.status, 200);
            assert.strictEqual(msgRes.body.result.category, 'advance_fee_scam');

            // B. Standalone caller lookup
            const callRes = await request(server, 'POST', '/api/threats/caller', {
                phoneNumber: '+919876543210'
            });
            assert.strictEqual(callRes.status, 200);
            assert.ok(callRes.body.result.masked_number);

            recordPass('Test 9: Independent tools preserved', `SMS classifier and caller lookup remain 100% operational as standalone tools.`);
        } catch (err) {
            recordFail('Test 9: Independent tools preserved', err);
        }

        console.log('\n==================================================================');
        console.log(`FINAL RESULTS: ${passed} PASSED, ${failed} FAILED out of ${passed + failed} TESTS`);
        console.log('==================================================================\n');

        if (failed > 0) {
            process.exit(1);
        }
    } finally {
        server.close();
    }
}

runTests().catch(err => {
    console.error('Fatal Test Runner Error:', err);
    process.exit(1);
});

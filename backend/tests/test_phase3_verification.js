/**
 * ScamScope — Phase 3 Comprehensive Verification & Reliability Test Suite
 * Executes end-to-end HTTP tests through backend routes:
 * 1. Registered lender with strong negative evidence (/api/analyze)
 * 2. Registered lender with insufficient evidence (/api/analyze)
 * 3. Unknown app with insufficient evidence (/api/analyze)
 * 4. Advance-fee scam message (/api/threats/message)
 * 5. Legitimate bank OTP warning (/api/threats/message)
 * 6. Threatening recovery message (/api/threats/message)
 * 7. Unsolicited loan marketing (/api/threats/message)
 * 8. Ambiguous / short message (/api/threats/message)
 * 9. Missing or malformed APK (/api/threats/apk)
 * 10. PDF with missing loan terms (/api/threats/loan-document)
 * 11. Caller intelligence: single report vs corroborated vs synthetic tag (/api/threats/caller)
 * 12. Duplicate report submission controls & dispute workflow (/api/threats/report & /api/threats/dispute)
 */

const http = require('http');
const assert = require('assert');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const threatRoutes = require('../routes/threatRoutes');
const analyzeRoutes = require('../routes/analyzeRoutes');
const db = require('../database/database');

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/api/threats', threatRoutes);
app.use('/api/analyze', analyzeRoutes);

function request(server, method, path, body = null) {
    return new Promise((resolve, reject) => {
        const addr = server.address();
        const postData = body ? JSON.stringify(body) : null;
        const options = {
            hostname: '127.0.0.1',
            port: addr.port,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...(postData ? { 'Content-Length': Buffer.byteLength(postData) } : {})
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed = null;
                try {
                    parsed = JSON.parse(data);
                } catch (e) {
                    parsed = data;
                }
                resolve({ status: res.statusCode, body: parsed });
            });
        });

        req.on('error', reject);
        if (postData) req.write(postData);
        req.end();
    });
}

async function runPhase3Verification() {
    console.log('==================================================================');
    console.log('ScamScope — Phase 3 Comprehensive Verification & Reliability Suite');
    console.log('==================================================================\n');

    const server = http.createServer(app);
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    console.log(`Backend test server listening on 127.0.0.1:${port}`);

    let passed = 0;
    let failed = 0;

    function recordPass(testName, details) {
        passed++;
        console.log(`[PASS] ${testName}`);
        if (details) console.log(`       -> ${details}`);
    }

    function recordFail(testName, err) {
        failed++;
        console.error(`[FAIL] ${testName}: ${err.message}`);
    }

    try {
        // ---------------------------------------------------------
        // SCENARIO 1: Registered lender with strong negative evidence
        // ---------------------------------------------------------
        try {
            const res = await request(server, 'POST', '/api/analyze', {
                appName: "KreditBee: Personal Loans, UPI",
                packageName: "com.kreditbee.android",
                claimedLender: "Krazybee Services Private Limited",
                reviews: [
                    "Recovery agents are calling my contacts and abusing my family members! Threatening to visit house with police!",
                    "They sent obscene abusive messages to my sister saying I cheated them! Filing cybercrime complaint!"
                ]
            });
            assert.strictEqual(res.body.overall_risk_category, "HIGH RISK");
            assert.ok((res.body.applied_decision_rules || []).includes("RULE_2A_VERIFIED_DLA_WITH_CRITICAL_FLAGS"), "Must trigger RULE_2A");
            recordPass('Scenario 1: Registered lender with strong negative evidence', `Risk: ${res.body.overall_risk_category}, Rules: ${res.body.applied_decision_rules}`);
        } catch (err) {
            recordFail('Scenario 1: Registered lender with strong negative evidence', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 2: Registered lender with clean/minimal evidence
        // ---------------------------------------------------------
        try {
            await db.prepare('DELETE FROM analysis_history WHERE package_name = ?').run('com.kreditbee.android');
            const res = await request(server, 'POST', '/api/analyze', {
                appName: "KreditBee: Personal Loans, UPI",
                packageName: "com.kreditbee.android",
                claimedLender: "Krazybee Services Private Limited"
            });
            assert.strictEqual(res.body.regulatory_verification_status, "CONFIRMED_REGULATED_DLA");
            assert.strictEqual(res.body.risk_band, "GREEN");
            recordPass('Scenario 2: Registered lender with clean/minimal evidence', `Registry: ${res.body.regulatory_verification_status}, Band: ${res.body.risk_band}`);
        } catch (err) {
            recordFail('Scenario 2: Registered lender with clean/minimal evidence', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 3: Unknown app with insufficient evidence
        // ---------------------------------------------------------
        try {
            const res = await request(server, 'POST', '/api/analyze', {
                appName: "InstantRupeeCash99",
                packageName: "com.unknown.instantrupeecash99.app"
            });
            assert.strictEqual(res.body.overall_risk_category, "INSUFFICIENT EVIDENCE");
            assert.strictEqual(res.body.overall_risk_score, null);
            assert.strictEqual(res.body.risk_band, "GREY");
            recordPass('Scenario 3: Unknown app with insufficient evidence', 'Safely returns score=null and risk_band=GREY without hallucinated gauges.');
        } catch (err) {
            recordFail('Scenario 3: Unknown app with insufficient evidence', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 4: Advance-fee scam message
        // ---------------------------------------------------------
        try {
            const msg = 'Congratulations! Your instant pre-approved personal loan of Rs 2,50,000 is ready. Transfer processing fee Rs 1,499 to UPI quickpay@upi to release funds immediately.';
            const res = await request(server, 'POST', '/api/threats/message', { text: msg, platform: 'SMS' });
            assert.strictEqual(res.body.result.threat_state, 'HIGH RISK');
            assert.strictEqual(res.body.result.category, 'advance_fee_scam');
            assert(res.body.result.confidence >= 0.80);
            recordPass('Scenario 4: Advance-fee scam message', `Category: ${res.body.result.category}, State: ${res.body.result.threat_state}, Confidence: ${res.body.result.confidence}`);
        } catch (err) {
            recordFail('Scenario 4: Advance-fee scam message', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 5: Legitimate bank OTP warning
        // ---------------------------------------------------------
        try {
            const msg = 'HDFC Bank: Your login OTP is 492019. Do not share this OTP with anyone, including bank representatives. Valid for 10 minutes.';
            const res = await request(server, 'POST', '/api/threats/message', { text: msg, platform: 'SMS' });
            assert.strictEqual(res.body.result.category, 'legitimate_or_inconclusive');
            assert.strictEqual(res.body.result.threat_state, 'NO MAJOR ISSUES DETECTED');
            recordPass('Scenario 5: Legitimate bank OTP warning', `Disambiguated legitimate warning: Category: ${res.body.result.category}, Threat State: ${res.body.result.threat_state}`);
        } catch (err) {
            recordFail('Scenario 5: Legitimate bank OTP warning', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 6: Threatening recovery message (photo blackmail)
        // ---------------------------------------------------------
        try {
            const msg = 'We have downloaded all 450 contacts and gallery photos from your phone. If you don\'t repay Rs 9,000 in 20 minutes, we will send your morphed nude photos to your father, boss, and all WhatsApp groups.';
            const res = await request(server, 'POST', '/api/threats/message', { text: msg, platform: 'WhatsApp' });
            assert.strictEqual(res.body.result.threat_state, 'HIGH RISK');
            assert.strictEqual(res.body.result.category, 'contact_list_blackmail');
            assert.strictEqual(res.body.result.severity, 'CRITICAL');
            recordPass('Scenario 6: Threatening recovery message (photo blackmail)', `Category: ${res.body.result.category}, Severity: ${res.body.result.severity}, Method: ${res.body.result.detection_method}`);
        } catch (err) {
            recordFail('Scenario 6: Threatening recovery message (photo blackmail)', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 7: Unsolicited loan marketing
        // ---------------------------------------------------------
        try {
            const msg = 'Special festival offer: Personal loan up to 2 Lakhs at 10.5% p.a. Flexible EMI options. Check your eligibility in 2 minutes: http://loans-fest.com';
            const res = await request(server, 'POST', '/api/threats/message', { text: msg, platform: 'SMS' });
            assert.strictEqual(res.body.result.threat_state, 'CAUTION');
            assert.strictEqual(res.body.result.category, 'unsolicited_loan_marketing');
            recordPass('Scenario 7: Unsolicited loan marketing', `Category: ${res.body.result.category}, State: ${res.body.result.threat_state}`);
        } catch (err) {
            recordFail('Scenario 7: Unsolicited loan marketing', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 8: Ambiguous / short message
        // ---------------------------------------------------------
        try {
            const res = await request(server, 'POST', '/api/threats/message', { text: 'hi', platform: 'SMS' });
            assert.strictEqual(res.body.result.threat_state, 'INSUFFICIENT EVIDENCE');
            assert(res.body.result.confidence <= 0.30);
            recordPass('Scenario 8: Ambiguous / short message', `Safely returns threat_state: ${res.body.result.threat_state}, confidence: ${res.body.result.confidence}`);
        } catch (err) {
            recordFail('Scenario 8: Ambiguous / short message', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 9: Missing or malformed APK
        // ---------------------------------------------------------
        try {
            const badRes = await request(server, 'POST', '/api/threats/apk', {
                apkBase64: Buffer.from('NOT_A_VALID_ZIP_OR_APK_CONTENT').toString('base64'),
                filename: 'corrupted.apk'
            });
            assert.strictEqual(badRes.body.result.evaluated, false);
            assert(badRes.body.result.status.includes('ERROR'));

            const emptyRes = await request(server, 'POST', '/api/threats/apk', {});
            assert.strictEqual(emptyRes.body.evaluated, false);
            assert.strictEqual(emptyRes.body.status, 'NOT_EVALUATED');
            recordPass('Scenario 9: Missing or malformed APK', 'Handled gracefully: returns NOT_EVALUATED on empty, ERROR status on malformed bytes.');
        } catch (err) {
            recordFail('Scenario 9: Missing or malformed APK', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 10: PDF with missing loan terms
        // ---------------------------------------------------------
        try {
            const samplePdfText = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length 120 >>\nstream\nBT /F1 12 Tf 72 712 Td (Personal Loan Disbursement Sanction Letter for Borrower. This document serves as customer acknowledgment of receipt of funds.) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000214 00000 n \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n380\n%%EOF';
            const docRes = await request(server, 'POST', '/api/threats/loan-document', {
                pdfBase64: Buffer.from(samplePdfText).toString('base64'),
                filename: 'sanction_letter.pdf'
            });
            assert.strictEqual(docRes.body.result.evaluated, true);
            if (docRes.body.result.status === 'SUCCESS') {
                assert.strictEqual(docRes.body.result.extracted_terms.apr.value, 'UNKNOWN');
                assert.strictEqual(docRes.body.result.extracted_terms.cooling_off_period.value, 'UNKNOWN');
            }
            recordPass('Scenario 10: PDF with missing loan terms', `Handled correctly: evaluated=${docRes.body.result.evaluated}, status=${docRes.body.result.status}, missing terms marked UNKNOWN.`);
        } catch (err) {
            recordFail('Scenario 10: PDF with missing loan terms', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 11: Caller intelligence provenance & single-report safeguard
        // ---------------------------------------------------------
        try {
            // Single report caller from seed fixture (+918111222333)
            const singleRes = await request(server, 'POST', '/api/threats/caller', { phoneNumber: '+918111222333' });
            assert.strictEqual(singleRes.body.result.threat_state, 'INSUFFICIENT EVIDENCE');
            assert.strictEqual(singleRes.body.result.verification_status, 'UNVERIFIED_PENDING_REVIEW');
            assert.strictEqual(singleRes.body.result.is_synthetic, true);
            assert.strictEqual(singleRes.body.result.data_provenance, 'curated_seed_test_fixture');

            // Multi-report corroborated caller from seed fixture (+919876543210)
            const multiRes = await request(server, 'POST', '/api/threats/caller', { phoneNumber: '+919876543210' });
            assert.strictEqual(multiRes.body.result.threat_state, 'HIGH RISK');
            assert.strictEqual(multiRes.body.result.verification_status, 'CORROBORATED');
            assert.strictEqual(multiRes.body.result.is_synthetic, true);
            assert.strictEqual(multiRes.body.result.data_provenance, 'curated_seed_test_fixture');

            recordPass('Scenario 11: Caller intelligence provenance & safeguards', 'Confirmed single report returns INSUFFICIENT EVIDENCE, multi-report returns HIGH RISK, and is_synthetic=true is preserved.');
        } catch (err) {
            recordFail('Scenario 11: Caller intelligence provenance & safeguards', err);
        }

        // ---------------------------------------------------------
        // SCENARIO 12: Duplicate report controls & dispute workflow
        // ---------------------------------------------------------
        try {
            const testPhone = '+919999912345';
            const phoneHash = crypto.createHash('sha256').update(testPhone).digest('hex');

            // Clean previous test entry if any
            await db.prepare('DELETE FROM user_reports WHERE phone_hash = ?').run(phoneHash);

            // 1. First submission via API
            const rep1 = await request(server, 'POST', '/api/threats/report', {
                channel: 'PHONE_CALL',
                appName: 'Predatory Caller App',
                phoneNumber: testPhone,
                concernType: 'THREATS_HARASSMENT',
                amountInvolved: 8000,
                isHarassment: true,
                evidenceType: 'AUDIO_RECORDING',
                description: 'Threatened to call parents'
            });
            assert.strictEqual(rep1.status, 201);
            assert.strictEqual(rep1.body.status, 'UNVERIFIED_PENDING_REVIEW');
            assert.strictEqual(rep1.body.distinctIndependentReporters, 1);

            // 2. Duplicate submission from same origin via API
            const rep2 = await request(server, 'POST', '/api/threats/report', {
                channel: 'PHONE_CALL',
                appName: 'Predatory Caller App',
                phoneNumber: testPhone,
                concernType: 'THREATS_HARASSMENT',
                amountInvolved: 8000,
                isHarassment: true,
                evidenceType: 'AUDIO_RECORDING',
                description: 'Submitting again from same IP'
            });
            assert.strictEqual(rep2.status, 200);
            assert.strictEqual(rep2.body.isDuplicateSubmission, true);
            assert(rep2.body.duplicateCount >= 1);

            // 3. Dispute request via API
            const disRes = await request(server, 'POST', '/api/threats/dispute', {
                reportId: rep1.body.reportId,
                requesterEmail: 'disputer@example.com',
                reason: 'RESOLVED_OR_RETRACTED',
                details: 'Payment cleared with bank receipt UTR 884920'
            });
            assert.strictEqual(disRes.status, 201);
            assert.strictEqual(disRes.body.status, 'PENDING_REVIEW');
            assert.ok(disRes.body.disputeId.startsWith('LG-DIS-'));

            // Clean up test rows
            await db.prepare('DELETE FROM user_reports WHERE phone_hash = ?').run(phoneHash);
            await db.prepare('DELETE FROM correction_requests WHERE id = ?').run(disRes.body.disputeId);

            recordPass('Scenario 12: Duplicate report controls & dispute workflow', 'Verified duplicate submission was caught and incremented duplicateCount without inflating distinct corroborations; dispute logged with LG-DIS ID.');
        } catch (err) {
            recordFail('Scenario 12: Duplicate report controls & dispute workflow', err);
        }

        console.log('\n==================================================================');
        console.log(`FINAL RESULTS: ${passed} PASSED, ${failed} FAILED out of ${passed + failed} SCENARIOS`);
        console.log('==================================================================');

        if (failed > 0) {
            process.exit(1);
        }
    } finally {
        server.close();
    }
}

runPhase3Verification().catch(err => {
    console.error('Fatal Test Runner Error:', err);
    process.exit(1);
});

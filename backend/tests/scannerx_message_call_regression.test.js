/**
 * BorrowBeacon — ScannerX+ Message (WhatsApp/SMS) & Fake-Call Regression Suite
 *
 * Verifies:
 *  - Coerced loan extortion, death/violence threats, Hinglish threats, and blackmail score HIGH_RISK.
 *  - Legitimate EMI reminders, bank alerts, and RBI/security advisories remain LOW (zero false positives).
 *  - Bare phone numbers with empty conversation notes return INSUFFICIENT_EVIDENCE / riskScore: null
 *    regardless of dropdown role (RECOVERY_AGENT, BANK_OFFICIAL, UNSPECIFIED).
 *  - Known SHA-256 reported threat numbers score HIGH_RISK; TRAI 140/160 series returns spoofing warnings
 *    without false certification; polite legitimate recovery notes score LOW.
 */

const assert = require('assert');
const http = require('http');
const app = require('../server');
const db = require('../database/database');

const TEST_USER_ID = 'test_scannerx_suite';

async function postJson(port, routePath, payload) {
    const res = await fetch(`http://127.0.0.1:${port}${routePath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, userId: TEST_USER_ID })
    });
    const data = await res.json();
    return { status: res.status, data };
}

(async () => {
    await app.ready;
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    let passed = 0;
    let failed = 0;

    async function check(name, fn) {
        try {
            await fn();
            console.log(`  [PASS] ${name}`);
            passed++;
        } catch (err) {
            console.error(`  [FAIL] ${name}: ${err.message}`);
            failed++;
        }
    }

    console.log('==================================================================');
    console.log('BorrowBeacon — ScannerX+ Message & Call Regression Test Suite');
    console.log('==================================================================');

    try {
        console.log('\n--- 1. WhatsApp / SMS Threat & Coercion Cases ---');

        const highRiskMessages = [
            {
                label: 'WhatsApp colloquial loan death threat ("if u wont take loan...")',
                channel: 'WHATSAPP',
                text: 'if u wont take loan from us we will kill you',
                minScore: 85
            },
            {
                label: 'Predatory 20k->30k coerced loan death threat ("...if u didnt take we will kill you")',
                channel: 'WHATSAPP',
                text: 'take loan from us of 20k and repay 30k if u didnt take we will kill you',
                minScore: 85
            },
            {
                label: 'Formal loan coercion death threat',
                channel: 'SMS',
                text: "We will kill you if you don't take our loan.",
                minScore: 85
            },
            {
                label: 'Predatory 20k->30k harm extortion threat',
                channel: 'WHATSAPP',
                text: 'Take 20k and repay 30k or we will harm you.',
                minScore: 80
            },
            {
                label: 'Contact-list family & friends extortion threat',
                channel: 'SMS',
                text: "We will contact your family and friends if you don't pay.",
                minScore: 70
            },
            {
                label: 'Morphed photo blackmail threat',
                channel: 'WHATSAPP',
                text: 'Ur morphed photos will be shared with all ur contacts tonight unless u transfer 8k now.',
                minScore: 85
            },
            {
                label: 'Fake Cyber Crime Police impersonation extortion',
                channel: 'WHATSAPP',
                text: 'This is Inspector Sharma from Cyber Crime Cell, transfer 12000 to avoid immediate police arrest.',
                minScore: 70
            },
            {
                label: 'Remote-access AnyDesk takeover lure',
                channel: 'SMS',
                text: 'Please install AnyDesk app on your phone so our loan team can release your sanctioned limit.',
                minScore: 70
            },
            {
                label: 'Hinglish violence extortion threat',
                channel: 'WHATSAPP',
                text: 'Aaj raat tak 40k wapas nahi kiye toh gunde bhej kar maarenge.',
                minScore: 75
            }
        ];

        for (const tc of highRiskMessages) {
            await check(tc.label, async () => {
                const { status, data } = await postJson(port, '/api/messages/scan', {
                    messageText: tc.text,
                    channel: tc.channel
                });
                assert.strictEqual(status, 200, `Expected 200, got ${status}`);
                assert.strictEqual(data.riskBand, 'HIGH_RISK', `Expected HIGH_RISK, got ${data.riskBand} (score=${data.riskScore})`);
                assert.ok(data.riskScore >= tc.minScore, `Expected score >= ${tc.minScore}, got ${data.riskScore}`);
                assert.ok(Array.isArray(data.detectedThreats) && data.detectedThreats.length > 0, 'Expected detectedThreats');
            });
        }

        console.log('\n--- 2. Legitimate Messages & Negative Controls ---');

        const benignMessages = [
            {
                label: 'Benign EMI reminder',
                channel: 'SMS',
                text: 'Pay your EMI before the due date.',
                maxScore: 30
            },
            {
                label: 'Benign bank transaction confirmation',
                channel: 'SMS',
                text: 'Your bank transaction was successful.',
                maxScore: 25
            },
            {
                label: 'RBI security advisory ("Never share OTP/PIN...")',
                channel: 'SMS',
                text: 'RBI Warning: Never share your bank OTP, PIN, or screen-sharing access with unknown callers.',
                maxScore: 30
            },
            {
                label: 'HDFC genuine UPI debit alert',
                channel: 'SMS',
                text: 'HDFC Bank: Rs 5,000.00 debited from A/c XX3192 at DMart via UPI. Avl Bal Rs 22,150.00.',
                maxScore: 25
            }
        ];

        for (const tc of benignMessages) {
            await check(tc.label, async () => {
                const { status, data } = await postJson(port, '/api/messages/scan', {
                    messageText: tc.text,
                    channel: tc.channel
                });
                assert.strictEqual(status, 200, `Expected 200, got ${status}`);
                assert.strictEqual(data.riskBand, 'LOW', `Expected LOW, got ${data.riskBand} (score=${data.riskScore})`);
                assert.ok(data.riskScore <= tc.maxScore, `Expected score <= ${tc.maxScore}, got ${data.riskScore}`);
            });
        }

        console.log('\n--- 3. Fake Loan Call Scanner Verification ---');

        await check('Personal mobile (+91 7971724767) with RECOVERY_AGENT & empty notes -> INSUFFICIENT_EVIDENCE (unscored)', async () => {
            const { status, data } = await postJson(port, '/api/calls/check', {
                phoneNumber: '+91 7971724767',
                callerClaim: 'RECOVERY_AGENT',
                conversationNotes: ''
            });
            assert.strictEqual(status, 200);
            assert.strictEqual(data.riskLevel, 'INSUFFICIENT_EVIDENCE', `Got ${data.riskLevel} (score=${data.riskScore})`);
            assert.strictEqual(data.riskScore, null, `Expected null riskScore, got ${data.riskScore}`);
            assert.strictEqual(data.modelInference?.status, 'SKIPPED_NO_CONVERSATION_NOTES');
            assert.ok(data.callerIdSpoofingNotice && data.callerIdSpoofingNotice.includes('spoof'));
        });

        await check('Personal mobile (8548070197) with RECOVERY_AGENT & empty notes -> INSUFFICIENT_EVIDENCE (unscored)', async () => {
            const { status, data } = await postJson(port, '/api/calls/check', {
                phoneNumber: '8548070197',
                callerClaim: 'RECOVERY_AGENT',
                conversationNotes: ''
            });
            assert.strictEqual(status, 200);
            assert.strictEqual(data.riskLevel, 'INSUFFICIENT_EVIDENCE');
            assert.strictEqual(data.riskScore, null);
        });

        await check('TRAI 140 commercial header (1409876543) without reports/notes -> INSUFFICIENT_EVIDENCE + spoofing warning', async () => {
            const { status, data } = await postJson(port, '/api/calls/check', {
                phoneNumber: '1409876543',
                callerClaim: 'UNSPECIFIED',
                conversationNotes: ''
            });
            assert.strictEqual(status, 200);
            assert.strictEqual(data.riskLevel, 'INSUFFICIENT_EVIDENCE');
            assert.strictEqual(data.riskScore, null);
            assert.strictEqual(data.evidenceBreakdown?.numberClassification, 'TRAI_140_160_COMMERCIAL_SERIES');
            assert.ok(data.detectedTactics.some((t) => t.code === 'TELEMARKETING_SERIES_HEADER'));
        });

        await check('Reported threat intelligence number (+919876543210) -> HIGH_RISK (corroborated)', async () => {
            const { status, data } = await postJson(port, '/api/calls/check', {
                phoneNumber: '+919876543210',
                callerClaim: 'RECOVERY_AGENT',
                conversationNotes: ''
            });
            assert.strictEqual(status, 200);
            assert.strictEqual(data.riskLevel, 'HIGH_RISK');
            assert.ok(typeof data.riskScore === 'number' && data.riskScore >= 75, `Expected score >= 75, got ${data.riskScore}`);
            assert.strictEqual(data.evidenceBreakdown?.corroboratedThreatFound, true);
        });

        await check('Call with violent/extortion conversation notes -> HIGH_RISK', async () => {
            const { status, data } = await postJson(port, '/api/calls/check', {
                phoneNumber: '8548070197',
                callerClaim: 'RECOVERY_AGENT',
                conversationNotes: 'Caller threatened to kill me and leak my morphed photos to my contacts unless I pay 30k right now.'
            });
            assert.strictEqual(status, 200);
            assert.strictEqual(data.riskLevel, 'HIGH_RISK');
            assert.ok(typeof data.riskScore === 'number' && data.riskScore >= 75, `Expected score >= 75, got ${data.riskScore}`);
        });

        await check('Call with polite legitimate EMI reminder notes -> LOW risk (zero false positive)', async () => {
            const { status, data } = await postJson(port, '/api/calls/check', {
                phoneNumber: '8548070197',
                callerClaim: 'RECOVERY_AGENT',
                conversationNotes: 'Bank recovery representative politely called at 1 PM to ask when overdue March EMI could be paid via official app.'
            });
            assert.strictEqual(status, 200);
            assert.strictEqual(data.riskLevel, 'LOW', `Expected LOW, got ${data.riskLevel} (score=${data.riskScore})`);
            assert.ok(typeof data.riskScore === 'number' && data.riskScore <= 40, `Expected score <= 40, got ${data.riskScore}`);
        });
    } finally {
        // Clean up ONLY test rows created by this regression suite
        await db.prepare('DELETE FROM message_scans WHERE user_id = ?').run(TEST_USER_ID).catch(() => {});
        await db.prepare('DELETE FROM call_scans WHERE user_id = ?').run(TEST_USER_ID).catch(() => {});
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    }

    console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
    if (failed > 0) {
        process.exitCode = 1;
    }
})();

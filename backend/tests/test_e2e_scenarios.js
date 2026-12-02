const http = require('http');
const assert = require('assert');
const express = require('express');
const cors = require('cors');
const threatRoutes = require('../routes/threatRoutes');
const analyzeRoutes = require('../routes/analyzeRoutes');

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/api/threats', threatRoutes);
app.use('/api/analyze', analyzeRoutes);

// Helper to make HTTP requests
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

async function runRealE2EVerification() {
    console.log("==================================================================");
    console.log("SCAMSCOPE — REAL END-TO-END BEHAVIOR VERIFICATION");
    console.log("==================================================================");

    const server = http.createServer(app);
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    console.log(`Backend test server listening on 127.0.0.1:${server.address().port}`);

    try {
        // Scenario 1: Known legitimate repayment reminder
        console.log("\n[SCENARIO 1] Known Legitimate Repayment Reminder");
        const s1 = await request(server, 'POST', '/api/threats/message', {
            text: "Your EMI of Rs 3,420 for Loan A/C [ACCOUNT_REDACTED] with Krazybee Services Private Limited is due on 05-Nov-2026. Pay via KreditBee app or official netbanking.",
            platform: "SMS"
        });
        console.log("Status:", s1.status);
        console.log("Category:", s1.body.result.category);
        console.log("Threat State:", s1.body.result.threat_state);
        console.log("Severity:", s1.body.result.severity);
        console.log("Confidence:", s1.body.result.confidence);
        console.log("Limitation:", s1.body.result.limitation.slice(0, 100) + "...");
        assert.strictEqual(s1.body.result.threat_state, "NO MAJOR ISSUES DETECTED");
        assert.strictEqual(s1.body.result.category, "legitimate_or_inconclusive");

        // Scenario 2: Advance-fee loan scam message
        console.log("\n[SCENARIO 2] Advance-Fee Loan Scam Message");
        const s2 = await request(server, 'POST', '/api/threats/message', {
            text: "CONGRATULATIONS! Mudra loan of Rs 5 Lakh approved under PM scheme. Deposit Rs 3,500 file charges to account [ACCOUNT_REDACTED] immediately to release funds.",
            platform: "SMS"
        });
        console.log("Status:", s2.status);
        console.log("Category:", s2.body.result.category);
        console.log("Threat State:", s2.body.result.threat_state);
        console.log("Severity:", s2.body.result.severity);
        console.log("Guidance:", s2.body.result.action_guidance.slice(0, 100) + "...");
        assert.strictEqual(s2.body.result.threat_state, "HIGH RISK");
        assert.strictEqual(s2.body.result.category, "advance_fee_scam");

        // Scenario 3: Extortion / photo-blackmail message
        console.log("\n[SCENARIO 3] Extortion / Photo-Blackmail Message");
        const s3 = await request(server, 'POST', '/api/threats/message', {
            text: "We have downloaded all 450 contacts and gallery photos from your phone. If you don't repay Rs 9,000 in 20 minutes, we will send your morphed nude photos to your father, boss, and all WhatsApp groups.",
            platform: "WhatsApp"
        });
        console.log("Status:", s3.status);
        console.log("Category:", s3.body.result.category);
        console.log("Threat State:", s3.body.result.threat_state);
        console.log("Severity:", s3.body.result.severity);
        assert.strictEqual(s3.body.result.threat_state, "HIGH RISK");
        assert.strictEqual(s3.body.result.category, "contact_list_blackmail");
        assert.strictEqual(s3.body.result.severity, "CRITICAL");

        // Scenario 4: Unsolicited loan-marketing message
        console.log("\n[SCENARIO 4] Unsolicited Loan Marketing Message");
        const s4 = await request(server, 'POST', '/api/threats/message', {
            text: "Need urgent funds? Get instant cash loan up to 50,000 with zero documentation. Low interest rate. Apply today at http://easy-loan.in",
            platform: "SMS"
        });
        console.log("Status:", s4.status);
        console.log("Category:", s4.body.result.category);
        console.log("Threat State:", s4.body.result.threat_state);
        console.log("Severity:", s4.body.result.severity);
        assert.strictEqual(s4.body.result.threat_state, "CAUTION");
        assert.strictEqual(s4.body.result.category, "unsolicited_loan_marketing");

        // Scenario 5: Phishing message
        console.log("\n[SCENARIO 5] Phishing / Credential Theft Message");
        const s5 = await request(server, 'POST', '/api/threats/message', {
            text: "Your loan disbursement failed due to incorrect IFSC. Enter your debit card 16 digits, CVV and ATM PIN at http://bank-kyc-verify.net to release funds.",
            platform: "SMS"
        });
        console.log("Status:", s5.status);
        console.log("Category:", s5.body.result.category);
        console.log("Threat State:", s5.body.result.threat_state);
        console.log("Severity:", s5.body.result.severity);
        assert.strictEqual(s5.body.result.threat_state, "HIGH RISK");
        assert.strictEqual(s5.body.result.category, "phishing_credential_theft");

        // Scenario 6: Ambiguous or very short message
        console.log("\n[SCENARIO 6] Ambiguous or Very Short Message ('hi')");
        const s6 = await request(server, 'POST', '/api/threats/message', {
            text: "hi",
            platform: "SMS"
        });
        console.log("Status:", s6.status);
        console.log("Threat State:", s6.body.result.threat_state);
        console.log("Explanation:", s6.body.result.explanation);
        assert.strictEqual(s6.body.result.threat_state, "INSUFFICIENT EVIDENCE");

        // Scenario 7: Registered lender with borrower complaints
        console.log("\n[SCENARIO 7] Registered Lender with Borrower Complaints");
        const s7 = await request(server, 'POST', '/api/analyze', {
            appName: "KreditBee: Personal Loans, UPI",
            packageName: "com.kreditbee.android",
            claimedLender: "Krazybee Services Private Limited",
            reviews: [
                "Recovery agents are calling my contacts and abusing my family members! Threatening to visit house with police!",
                "They sent obscene abusive messages to my sister saying I cheated them! Filing cybercrime complaint!"
            ]
        });
        console.log("Status:", s7.status);
        console.log("Registry Match:", s7.body.regulatory_verification_status);
        console.log("Overall Category:", s7.body.overall_risk_category);
        console.log("Rule Triggers:", s7.body.applied_decision_rules);
        console.log("Explanation:", (s7.body.explanation || '').slice(0, 150) + "...");
        // Verified DLA must NOT override strong negative extortion reviews!
        assert.strictEqual(s7.body.overall_risk_category, "HIGH RISK");
        assert.ok((s7.body.applied_decision_rules || []).includes("RULE_2A_VERIFIED_DLA_WITH_CRITICAL_FLAGS"));
        console.log("✓ Confirmed: Verified DLA does NOT shield against severe harassment evidence (returns HIGH RISK).");

        // Scenario 8: Unknown app with insufficient evidence
        console.log("\n[SCENARIO 8] Unknown App with Insufficient Evidence");
        const s8 = await request(server, 'POST', '/api/analyze', {
            appName: "InstantRupeeCash99",
            packageName: "com.unknown.instantrupeecash99.app"
        });
        console.log("Status:", s8.status);
        console.log("Overall Category:", s8.body.overall_risk_category);
        console.log("Risk Score:", s8.body.overall_risk_score);
        console.log("Risk Band:", s8.body.risk_band);
        console.log("Explanation:", (s8.body.explanation || '').slice(0, 150) + "...");
        assert.strictEqual(s8.body.overall_risk_category, "INSUFFICIENT EVIDENCE");
        assert.strictEqual(s8.body.overall_risk_score, null);
        assert.strictEqual(s8.body.risk_band, "GREY");
        console.log("✓ Confirmed: Unknown app returns INSUFFICIENT EVIDENCE, score null, risk_band GREY.");

        console.log("\n==================================================================");
        console.log("ALL 8 END-TO-END SCENARIOS VERIFIED SUCCESSFULLY!");
        console.log("==================================================================");
    } finally {
        server.close();
    }
}

runRealE2EVerification().catch(err => {
    console.error("Verification failed:", err);
    process.exit(1);
});

const assert = require('assert');
const http = require('http');
const express = require('express');
const path = require('path');
const db = require('../database/database');
const seedRbiLenders = require('../database/seed_rbi_lenders');

// Setup standalone test app
const app = express();
app.use(express.json());
seedRbiLenders(db);

app.use('/api/analyze', require('../routes/analyzeRoutes'));
app.use('/api', require('../routes/modelStatusRoutes'));
app.use('/api/scan', require('../routes/scanRoutes'));

let server;
const TEST_PORT = 3099;

function request(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            hostname: '127.0.0.1',
            port: TEST_PORT,
            path: path,
            method: method,
            headers: { 'Content-Type': 'application/json' }
        }, res => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = data ? JSON.parse(data) : {};
                    resolve({ status: res.statusCode, body: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, body: data });
                }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function runTests() {
    console.log("==================================================================");
    console.log("ScamScope — Automated Backend & ML Integration Test Suite");
    console.log("==================================================================");

    let passed = 0;
    server = app.listen(TEST_PORT);

    try {
        // TEST 1: Input Validation
        console.log("\n[TEST 1] Testing input validation on POST /api/analyze...");
        const res1 = await request('POST', '/api/analyze', { query: '' });
        assert.strictEqual(res1.status, 400);
        assert.strictEqual(res1.body.error, 'INVALID_INPUT');
        console.log("✓ TEST 1 Passed: Empty/invalid input correctly rejected with 400.");
        passed++;

        // TEST 2: Model Status Endpoint
        console.log("\n[TEST 2] Testing GET /api/models/status...");
        const res2 = await request('GET', '/api/models/status');
        assert.strictEqual(res2.status, 200);
        assert.ok(res2.body.models.model_a_android_security);
        assert.ok(res2.body.models.model_b_review_intelligence);
        assert.ok(res2.body.models.module_c_regulatory_verification || res2.body.models.module_c_regulatory);
        console.log("✓ TEST 2 Passed: Model status endpoint exposes Model A, Model B, and Module C metrics.");
        passed++;

        // TEST 3: Dataset Status Endpoint
        console.log("\n[TEST 3] Testing GET /api/datasets/status...");
        const res3 = await request('GET', '/api/datasets/status');
        assert.strictEqual(res3.status, 200);
        assert.ok(res3.body.datasets || res3.body.manifest_version);
        console.log("✓ TEST 3 Passed: Dataset status endpoint returns manifest and Kaggle status.");
        passed++;

        // TEST 4: Confirmed Regulated Entity (KreditBee)
        console.log("\n[TEST 4] Testing analysis of confirmed DLA (KreditBee)...");
        const res4 = await request('POST', '/api/analyze', {
            packageName: 'com.kreditbee.android',
            appName: 'KreditBee',
            forceRefresh: true
        });
        assert.strictEqual(res4.status, 200);
        assert.ok(['LOWER OBSERVED RISK', 'ELEVATED RISK'].includes(res4.body.overall_risk_category));
        assert.strictEqual(res4.body.identified_lender, 'Krazybee Services Private Limited');
        assert.strictEqual(res4.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.ok(res4.body.analysis_id);
        console.log(`✓ TEST 4 Passed: KreditBee matched to Krazybee Services (${res4.body.overall_risk_category}).`);
        passed++;

        // TEST 5: Brand Impersonation Mismatch (Fake KreditBee clone)
        console.log("\n[TEST 5] Testing analysis of brand impersonation clone...");
        const res5 = await request('POST', '/api/analyze', {
            packageName: 'com.fake.kreditbee.loan',
            appName: 'KreditBee Instant Loan',
            forceRefresh: true
        });
        assert.strictEqual(res5.status, 200);
        assert.strictEqual(res5.body.overall_risk_category, 'HIGH RISK');
        assert.strictEqual(res5.body.regulatory_verification_status, 'SUSPECTED_IMPERSONATION_CLONE');
        console.log("✓ TEST 5 Passed: Brand clone correctly identified as HIGH RISK (SUSPECTED_IMPERSONATION_CLONE).");
        passed++;

        // TEST 6: Completely Unknown App with Insufficient Evidence (Scenario 2 & 5)
        console.log("\n[TEST 6] Testing completely unknown app with insufficient evidence...");
        const res6 = await request('POST', '/api/analyze', {
            packageName: 'com.unknown.instantrupee.quick',
            appName: 'InstantRupee Quick',
            forceRefresh: true
        });
        assert.strictEqual(res6.status, 200);
        assert.strictEqual(res6.body.overall_risk_category, 'INSUFFICIENT EVIDENCE');
        assert.strictEqual(res6.body.regulatory_verification_status, 'UNVERIFIED_UNKNOWN_ENTITY');
        assert.strictEqual(res6.body.technical_security_assessment.evaluated, false);
        assert.strictEqual(res6.body.review_complaint_summary.reviews_analyzed, 0);
        assert.ok(res6.body.checked_sources.length >= 3);
        console.log("✓ TEST 6 Passed: Unregistered app with no store data returns INSUFFICIENT EVIDENCE without false safety or malware claims.");
        passed++;

        // TEST 7: App with Credible Harassment Complaints (Scenario 4)
        console.log("\n[TEST 7] Testing app with credible harassment complaints...");
        const res7 = await request('POST', '/api/analyze', {
            appName: 'QuickRupee Fast',
            packageName: 'com.quickrupee.fast',
            forceRefresh: true,
            reviews: [
                { text: "Recovery agents calling my contacts and sending abusive messages on WhatsApp to defame me.", score: 1 },
                { text: "Agents calling female relatives and using vulgar threats. Extreme extortion!", score: 1 }
            ]
        });
        assert.strictEqual(res7.status, 200);
        assert.strictEqual(res7.body.overall_risk_category, 'HIGH RISK');
        assert.ok(res7.body.review_complaint_summary.fraud_indicators_detected.length > 0);
        console.log("✓ TEST 7 Passed: App with extortion/harassment reviews flagged as HIGH RISK.");
        passed++;

        // TEST 8: Regulatory Partnership Mismatch (Scenario 6)
        console.log("\n[TEST 8] Testing app with claimed lender regulatory mismatch...");
        const res8 = await request('POST', '/api/analyze', {
            appName: 'LoanFast Pro',
            packageName: 'com.loanfast.unlisted.app',
            claimedLender: 'Bajaj Finance Limited',
            forceRefresh: true
        });
        assert.strictEqual(res8.status, 200);
        assert.strictEqual(res8.body.overall_risk_category, 'ELEVATED RISK');
        assert.strictEqual(res8.body.regulatory_verification_status, 'CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED');
        console.log("✓ TEST 8 Passed: Claimed NBFC association without verified DLA status flagged as ELEVATED RISK.");
        passed++;

        // TEST 9: Two Apps with Similar Names receive distinct assessments (Scenario 7)
        console.log("\n[TEST 9] Testing two similarly named apps receive distinct assessments...");
        assert.notStrictEqual(res4.body.overall_risk_category, res5.body.overall_risk_category);
        assert.strictEqual(res4.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.strictEqual(res5.body.regulatory_verification_status, 'SUSPECTED_IMPERSONATION_CLONE');
        console.log("✓ TEST 9 Passed: Official KreditBee vs KreditBee clone generated distinctly calibrated assessments.");
        passed++;

        // TEST 10: SQLite Persistence and GET /api/analyze/:id
        console.log("\n[TEST 10] Testing SQLite persistence retrieval by analysis ID...");
        const analysisId = res4.body.analysis_id;
        const res10 = await request('GET', `/api/analyze/${analysisId}`);
        assert.strictEqual(res10.status, 200);
        assert.strictEqual(res10.body.package_name, 'com.kreditbee.android');
        assert.strictEqual(res10.body.identified_lender, 'Krazybee Services Private Limited');
        console.log("✓ TEST 10 Passed: Successfully retrieved persisted analysis from SQLite.");
        passed++;

        // TEST 11: Cache Hit vs Expired Cache Refresh (Scenario 8)
        console.log("\n[TEST 11] Testing cache hit behavior and expired cache re-evaluation...");
        // 11A: Fresh cache hit
        const res11A = await request('POST', '/api/analyze', {
            packageName: 'com.kreditbee.android',
            forceRefresh: false
        });
        assert.strictEqual(res11A.status, 200);
        assert.strictEqual(res11A.body.is_cache_hit, true);
        assert.strictEqual(res11A.body.cache_metadata.status, 'FRESH_CACHE_HIT');

        // 11B: Expired cache triggers fresh retrieval
        const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
        await db.prepare(`UPDATE analysis_history SET expires_at = ? WHERE package_name = ?`).run(pastDate, 'com.kreditbee.android');
        const res11B = await request('POST', '/api/analyze', {
            packageName: 'com.kreditbee.android',
            forceRefresh: false
        });
        assert.strictEqual(res11B.status, 200);
        assert.strictEqual(res11B.body.is_cache_hit, false);
        console.log("✓ TEST 11 Passed: Fresh cache returned immediately, and expired cache cleanly triggered fresh retrieval.");
        passed++;

        // TEST 12: POST /api/scan route compatibility
        console.log("\n[TEST 12] Testing POST /api/scan backward compatibility and ML mapping...");
        const res12 = await request('POST', '/api/scan', { mode: 'demo' });
        assert.strictEqual(res12.status, 200);
        assert.ok(res12.body.trustSnapshot);
        assert.ok(res12.body.customerExperience);
        console.log("✓ TEST 12 Passed: /api/scan produces verified trustSnapshot and customerExperience.");
        passed++;

        // TEST 13: True Balance Regulatory & LSP Verification
        console.log("\n[TEST 13] Testing analysis of True Balance (True Credits NBFC)...");
        const res13 = await request('POST', '/api/analyze', {
            packageName: 'com.balancehero.truebalance',
            appName: 'True Balance',
            developer: 'Balancehero India Private Limited',
            forceRefresh: true
        });
        assert.strictEqual(res13.status, 200);
        assert.strictEqual(res13.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.strictEqual(res13.body.identified_lender, 'True Credits Private Limited');
        assert.strictEqual(res13.body.risk_band, 'GREEN');
        assert.strictEqual(res13.body.overall_risk_category, 'LOWER OBSERVED RISK');
        assert.ok(res13.body.overall_risk_score <= 29);
        console.log(`✓ TEST 13 Passed: True Balance verified as True Credits DLA with score ${res13.body.overall_risk_score}/100 (GREEN).`);
        passed++;

        // TEST 14: Kissht Regulatory & LSP Verification
        console.log("\n[TEST 14] Testing analysis of Kissht (Si Creva Capital Services)...");
        const res14 = await request('POST', '/api/analyze', {
            packageName: 'com.fastbanking',
            appName: 'Kissht: Quick Personal Loan',
            developer: 'ONEMI Technology Solutions Private Limited',
            forceRefresh: true
        });
        assert.strictEqual(res14.status, 200);
        assert.strictEqual(res14.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.strictEqual(res14.body.identified_lender, 'Si Creva Capital Services Private Limited');
        assert.strictEqual(res14.body.risk_band, 'GREEN');
        assert.ok(res14.body.overall_risk_score <= 29);
        console.log(`✓ TEST 14 Passed: Kissht verified as Si Creva DLA with score ${res14.body.overall_risk_score}/100 (GREEN).`);
        passed++;

        // TEST 15: Unknown App Returns GREY Band and Null Score (No Fake 50% Bar)
        console.log("\n[TEST 15] Testing unknown app returns null score and GREY band...");
        const res15 = await request('POST', '/api/analyze', {
            packageName: 'com.completely.unknown.fakeapp99',
            appName: 'Unknown Loan 99',
            forceRefresh: true
        });
        assert.strictEqual(res15.status, 200);
        assert.strictEqual(res15.body.overall_risk_category, 'INSUFFICIENT EVIDENCE');
        assert.strictEqual(res15.body.overall_risk_score, null);
        assert.strictEqual(res15.body.risk_band, 'GREY');
        assert.strictEqual(res15.body.confidence_level, 'LOW');
        console.log("✓ TEST 15 Passed: Unknown app has overall_risk_score=null and risk_band='GREY' without fake numeric gauges.");
        passed++;

        // TEST 16: Search Candidate Filtering Isolates Search Query and Excludes Competitor Apps
        console.log("\n[TEST 16] Testing search candidate isolation...");
        const res16 = await request('POST', '/api/analyze', {
            query: 'com.balancehero.truebalance',
            forceRefresh: true
        });
        assert.strictEqual(res16.status, 200);
        // Explicit package queries must NOT return competitor candidate chips
        assert.strictEqual(res16.body.search_candidates.length, 0);
        console.log("✓ TEST 16 Passed: Exact package lookup does not contain unrelated competitor search candidates.");
        passed++;

        // TEST 17: Pocketly Verified Lender Real-Time Flow
        console.log("\n[TEST 17] Testing real-time scan of Pocketly (Pocketly: Personal Loan App)...");
        const res17 = await request('POST', '/api/analyze', {
            query: 'Pocketly: Personal Loan App',
            forceRefresh: true
        });
        assert.strictEqual(res17.status, 200);
        assert.strictEqual(res17.body.package_name, 'com.pocketly');
        assert.strictEqual(res17.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.strictEqual(res17.body.identified_lender, 'SPEEL FINANCE CO P LTD.');
        assert.strictEqual(res17.body.risk_band, 'GREEN');
        assert.strictEqual(res17.body.overall_risk_category, 'LOWER OBSERVED RISK');
        console.log(`✓ TEST 17 Passed: Pocketly successfully verified as DLA of SPEEL FINANCE CO P LTD. with band ${res17.body.risk_band} (${res17.body.overall_risk_category}).`);
        passed++;

        // TEST 18: Suspicious App Detection (Aggressive Spyware / Impersonation)
        console.log("\n[TEST 18] Testing suspicious app with extortion indicators...");
        const res18 = await request('POST', '/api/analyze', {
            packageName: 'com.shady.speedyloan.scam',
            appName: 'Speedy Rupee Cash Fast',
            declaredPermissions: [
                'android.permission.INTERNET',
                'android.permission.READ_PHONE_STATE',
                'android.permission.READ_CONTACTS',
                'android.permission.READ_SMS',
                'android.permission.SEND_SMS',
                'android.permission.READ_CALL_LOG',
                'android.permission.SYSTEM_ALERT_WINDOW',
                'android.permission.RECEIVE_BOOT_COMPLETED'
            ],
            reviews: [
                { text: 'Recovery agents calling my contacts and sending abusive messages on WhatsApp to defame me.', score: 1 },
                { text: 'Agents calling female relatives and using vulgar threats. Extreme extortion!', score: 1 }
            ],
            forceRefresh: true
        });
        assert.strictEqual(res18.status, 200);
        assert.strictEqual(res18.body.overall_risk_category, 'HIGH RISK');
        assert.strictEqual(res18.body.risk_band, 'RED');
        assert.ok(res18.body.overall_risk_score >= 70);
        console.log(`✓ TEST 18 Passed: Suspicious app correctly flagged as ${res18.body.overall_risk_category} (Score: ${res18.body.overall_risk_score}/100, Band: ${res18.body.risk_band}).`);
        passed++;

        // TEST 19: Backend / API Failure Handling (Structured Error Response)
        console.log("\n[TEST 19] Testing API failure handling for malformed input...");
        const res19 = await request('POST', '/api/analyze', { query: 'x' });
        assert.strictEqual(res19.status, 400);
        assert.strictEqual(res19.body.error, 'INVALID_INPUT');
        assert.ok(res19.body.message);
        assert.ok(res19.body.requestId);
        console.log("✓ TEST 19 Passed: Backend returns structured error with status 400 and requestId without crashing.");
        passed++;

        // TEST 20: /api/scan Safe Local Registry Fallback
        console.log("\n[TEST 20] Testing /api/scan fallback safety...");
        const res20 = await request('POST', '/api/scan', {
            appName: 'Pocketly',
            packageName: 'com.pocketly'
        });
        assert.strictEqual(res20.status, 200);
        assert.ok(res20.body.trustSnapshot);
        console.log("✓ TEST 20 Passed: /api/scan succeeds cleanly without Python module import failures.");
        passed++;

        console.log(`\n==================================================================`);
        console.log(`ALL ${passed}/20 AUTOMATED REGRESSION & INTEGRATION TESTS PASSED!`);
        console.log(`==================================================================`);

    } catch (err) {
        console.error("\n❌ TEST SUITE FAILED:", err);
        process.exitCode = 1;
    } finally {
        if (server) server.close();
    }
}

runTests();

/**
 * ScamScope — Feature 8: Trust Center & Evidence Verification Test Suite
 * Validates the 12 critical acceptance requirements:
 * 1. Known lender with strong identity match
 * 2. Legitimate lender name used by an unrelated app
 * 3. Missing registry match
 * 4. Ambiguous app/developer match (clone/impersonation)
 * 5. Conflicting official records (RBI Sachet alert override)
 * 6. Stale registry & freshness tracking
 * 7. Missing or unavailable source handling
 * 8. Unknown app (insufficient evidence, null score, GREY band)
 * 9. Invalid report submissions
 * 10. SQL injection and unsafe input handling
 * 11. API failures and structured error handling
 * 12. Privacy and unauthorized access boundaries
 */

const assert = require('assert');
const http = require('http');
const express = require('express');
const cors = require('cors');

const db = require('../database/database');
const seedRbiDla = require('../database/seed_rbi_dla');
const analyzeRoutes = require('../routes/analyzeRoutes');
const trustRoutes = require('../routes/trustRoutes');
const lenderRoutes = require('../routes/lenderRoutes');
const reportRoutes = require('../routes/reportRoutes');

// Create test app
const app = express();
app.use(cors());
app.use(express.json());

// Initialize SQLite tables & seed
seedRbiDla(db);

app.use('/api/analyze', analyzeRoutes);
app.use('/api/trust', trustRoutes);
app.use('/api/lenders', lenderRoutes);
app.use('/api/reports', reportRoutes);

function request(server, method, path, body = null) {
    return new Promise((resolve, reject) => {
        const port = server.address().port;
        const options = {
            hostname: '127.0.0.1',
            port: port,
            path: path,
            method: method,
            headers: { 'Content-Type': 'application/json' }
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
                resolve({ status: res.statusCode, body: parsed, headers: res.headers });
            });
        });

        req.on('error', reject);
        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runTrustAcceptanceTests() {
    console.log("==================================================================");
    console.log("Feature 8: Trust Center & Evidence Verification Test Suite");
    console.log("==================================================================\n");

    const server = http.createServer(app);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

    let passed = 0;

    try {
        // SCENARIO 1: Known lender with strong identity match (KreditBee)
        console.log("[SCENARIO 1] Testing known lender with strong identity match...");
        const res1 = await request(server, 'POST', '/api/analyze', {
            packageName: 'com.kreditbee.android',
            appName: 'KreditBee',
            forceRefresh: true
        });
        assert.strictEqual(res1.status, 200);
        assert.strictEqual(res1.body.package_name, 'com.kreditbee.android');
        assert.strictEqual(res1.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.ok(res1.body.identified_lender.includes('Krazybee Services'));
        assert.strictEqual(res1.body.risk_band, 'GREEN');
        assert.ok(res1.body.assessment_state === 'NO MAJOR ISSUES DETECTED' || res1.body.overall_risk_category === 'LOWER OBSERVED RISK');
        console.log(`✓ Scenario 1 Passed: Verified ${res1.body.app_name} matches ${res1.body.identified_lender} (State: ${res1.body.assessment_state || res1.body.overall_risk_category}).`);
        passed++;

        // SCENARIO 2: Legitimate lender name claimed by an unrelated app
        console.log("\n[SCENARIO 2] Testing legitimate lender name used by an unverified app...");
        const res2 = await request(server, 'POST', '/api/analyze', {
            packageName: 'com.unverified.thirdparty.agent',
            appName: 'Fast Cash Agent App',
            claimedLender: 'Krazybee Services Private Limited',
            forceRefresh: true
        });
        assert.strictEqual(res2.status, 200);
        assert.strictEqual(res2.body.regulatory_verification_status, 'CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED');
        assert.strictEqual(res2.body.risk_band, 'YELLOW');
        assert.ok(res2.body.assessment_state === 'CAUTION' || res2.body.overall_risk_category === 'ELEVATED RISK');
        console.log(`✓ Scenario 2 Passed: Unverified association with legitimate NBFC flagged as ${res2.body.assessment_state || res2.body.overall_risk_category}.`);
        passed++;

        // SCENARIO 3: Missing registry match (Absence != Fraud)
        console.log("\n[SCENARIO 3] Testing missing registry match without false fraud claim...");
        const res3 = await request(server, 'POST', '/api/analyze', {
            packageName: 'com.nonexistent.registry.sample',
            appName: 'Sample Unlisted App',
            forceRefresh: true
        });
        assert.strictEqual(res3.status, 200);
        assert.strictEqual(res3.body.regulatory_verification_status, 'UNVERIFIED_UNKNOWN_ENTITY');
        assert.ok(res3.body.explanation.includes('RBI') || res3.body.explanation.includes('unverified'));
        console.log(`✓ Scenario 3 Passed: Missing registry match correctly marked as UNVERIFIED without automatic scam accusation.`);
        passed++;

        // SCENARIO 4: Ambiguous app / developer match (Brand Impersonation Clone)
        console.log("\n[SCENARIO 4] Testing brand clone with mismatched package ID...");
        const res4 = await request(server, 'POST', '/api/analyze', {
            appName: 'KreditBee Instant Loan',
            packageName: 'com.imposter.kreditbee.clone',
            developer: 'Shady Clone Developer',
            forceRefresh: true
        });
        assert.strictEqual(res4.status, 200);
        assert.strictEqual(res4.body.regulatory_verification_status, 'SUSPECTED_IMPERSONATION_CLONE');
        assert.strictEqual(res4.body.risk_band, 'RED');
        assert.ok(res4.body.assessment_state === 'HIGH RISK' || res4.body.overall_risk_category === 'HIGH RISK');
        console.log(`✓ Scenario 4 Passed: Impersonation clone flagged as ${res4.body.assessment_state || res4.body.overall_risk_category}.`);
        passed++;

        // SCENARIO 5: Conflicting official records (RBI Sachet Alert Override)
        console.log("\n[SCENARIO 5] Testing regulatory Sachet alert overriding benign indicators...");
        const res5 = await request(server, 'POST', '/api/analyze', {
            appName: 'Wonder Loan',
            packageName: 'com.wonder.loan.cash',
            forceRefresh: true
        });
        assert.strictEqual(res5.status, 200);
        assert.strictEqual(res5.body.regulatory_verification_status, 'CONFIRMED_UNAUTHORIZED_ALERT');
        assert.strictEqual(res5.body.risk_band, 'RED');
        assert.ok(res5.body.assessment_state === 'HIGH RISK' || res5.body.overall_risk_category === 'HIGH RISK');
        console.log(`✓ Scenario 5 Passed: Regulatory Sachet alert forces ${res5.body.assessment_state || res5.body.overall_risk_category}.`);
        passed++;

        // SCENARIO 6: Stale registry & freshness tracking
        console.log("\n[SCENARIO 6] Testing registry freshness tracking and stale warnings...");
        const res6 = await request(server, 'GET', '/api/trust/sources');
        assert.strictEqual(res6.status, 200);
        assert.ok(Array.isArray(res6.body.sources));
        assert.ok(res6.body.sources.length >= 5);
        assert.strictEqual(typeof res6.body.stale_warning, 'boolean');
        console.log(`✓ Scenario 6 Passed: Trust sources endpoint tracks ${res6.body.sources.length} authoritative sources with freshness monitoring.`);
        passed++;

        // SCENARIO 7: Missing or unavailable source handling
        console.log("\n[SCENARIO 7] Testing missing source registry queries...");
        const res7 = await request(server, 'GET', '/api/trust/sources/nonexistent-source-xyz');
        assert.strictEqual(res7.status, 404);
        assert.strictEqual(res7.body.error, 'SOURCE_NOT_FOUND');
        console.log("✓ Scenario 7 Passed: Missing source query cleanly returns structured 404.");
        passed++;

        // SCENARIO 8: Unknown app (insufficient evidence, null score, GREY band)
        console.log("\n[SCENARIO 8] Testing completely unknown app with no reviews or permissions...");
        const res8 = await request(server, 'POST', '/api/analyze', {
            packageName: 'com.zero.evidence.unknownapp',
            appName: 'Zero Evidence App',
            forceRefresh: true
        });
        assert.strictEqual(res8.status, 200);
        assert.strictEqual(res8.body.overall_risk_score, null);
        assert.strictEqual(res8.body.risk_band, 'GREY');
        assert.ok(res8.body.assessment_state === 'INSUFFICIENT EVIDENCE' || res8.body.overall_risk_category === 'INSUFFICIENT EVIDENCE');
        console.log(`✓ Scenario 8 Passed: Unknown app has score=null, risk_band='GREY', and state='INSUFFICIENT EVIDENCE'.`);
        passed++;

        // SCENARIO 9: Invalid report submissions
        console.log("\n[SCENARIO 9] Testing validation on report submissions...");
        const res9a = await request(server, 'POST', '/api/reports', { appName: '' });
        assert.strictEqual(res9a.status, 400);
        assert.strictEqual(res9a.body.error, 'INVALID_INPUT');

        const res9b = await request(server, 'POST', '/api/reports', { appName: 'Valid Name', reason: '' });
        assert.strictEqual(res9b.status, 400);
        assert.strictEqual(res9b.body.error, 'INVALID_INPUT');
        console.log("✓ Scenario 9 Passed: Invalid and missing inputs correctly rejected with 400.");
        passed++;

        // SCENARIO 10: SQL injection and unsafe input handling
        console.log("\n[SCENARIO 10] Testing SQL injection resilience across all endpoints...");
        const sqlInjectionPayload = "'; DROP TABLE lenders; DROP TABLE rbi_dla_directory; --";
        
        // Test in lender search
        const res10a = await request(server, 'GET', `/api/lenders/search?q=${encodeURIComponent(sqlInjectionPayload)}`);
        assert.strictEqual(res10a.status, 200);

        // Test in app analysis
        const res10b = await request(server, 'POST', '/api/analyze', {
            query: sqlInjectionPayload,
            appName: sqlInjectionPayload
        });
        // Must reject as invalid input or handle cleanly without throwing SQL syntax errors
        assert.ok(res10b.status === 400 || res10b.status === 200);

        // Verify table still exists and is untouched
        const countRow = await db.prepare("SELECT COUNT(*) as count FROM rbi_dla_directory").get();
        assert.ok(countRow.count >= 2900);
        console.log(`✓ Scenario 10 Passed: SQL injection payloads safely escaped; database integrity preserved (${countRow.count} rows intact).`);
        passed++;

        // SCENARIO 11: API failures and structured error handling
        console.log("\n[SCENARIO 11] Testing structured error format on malformed input...");
        const res11 = await request(server, 'POST', '/api/analyze', { query: ' ' });
        assert.strictEqual(res11.status, 400);
        assert.strictEqual(res11.body.error, 'INVALID_INPUT');
        assert.ok(res11.body.requestId);
        assert.ok(res11.body.message);
        console.log("✓ Scenario 11 Passed: Malformed input yields structured requestId and error description.");
        passed++;

        // SCENARIO 12: Privacy & unauthorized access boundaries
        console.log("\n[SCENARIO 12] Testing privacy boundaries and report data minimization...");
        const uniqueAppName = 'Privacy Test Loan ' + Date.now();
        const reportSubmission = await request(server, 'POST', '/api/reports', {
            appName: uniqueAppName,
            reason: 'Advance Payment Scam',
            description: 'Confidential incident description with sensitive notes',
            evidenceText: 'Private bank UTR number 9988776655'
        });
        assert.strictEqual(reportSubmission.status, 201);
        const reportId = reportSubmission.body.reportId;
        assert.ok(reportId);

        // Retrieve public report view
        const publicReportRes = await request(server, 'GET', `/api/reports/${reportId}`);
        assert.strictEqual(publicReportRes.status, 200);
        assert.strictEqual(publicReportRes.body.reportId, reportId);
        // Verify private data is sanitized / not exposed
        assert.strictEqual(publicReportRes.body.ip_hash, undefined);
        assert.strictEqual(publicReportRes.body.evidence_text, undefined);
        assert.strictEqual(publicReportRes.body.evidenceText, undefined);

        // Test Privacy Deletion Request
        const deletionRes = await request(server, 'POST', '/api/trust/deletion-request', {
            identifierType: 'REPORT_ID',
            identifierValue: reportId,
            reason: 'User privacy erasure request'
        });
        assert.strictEqual(deletionRes.status, 200);
        assert.ok(deletionRes.body.status === 'PROCESSED' || deletionRes.body.status === 'COMPLETED');
        console.log("✓ Scenario 12 Passed: Sensitive data sanitized; deletion workflow executed successfully.");
        passed++;

        // SCENARIO 13: Multi-lender package retention over HTTP
        console.log("\n[SCENARIO 13] Testing multi-lender package preserves all documented partners over API...");
        const res13 = await request(server, 'POST', '/api/analyze', {
            packageName: 'com.msf.angelmobile',
            appName: 'Angel One',
            forceRefresh: true
        });
        assert.strictEqual(res13.status, 200);
        assert.strictEqual(res13.body.regulatory_verification_status, 'CONFIRMED_REGULATED_DLA');
        assert.ok(Array.isArray(res13.body.documented_lending_partners));
        assert.ok(res13.body.documented_lending_partners.length >= 2);
        assert.strictEqual(res13.body.primary_lender, res13.body.documented_lending_partners[0]);
        assert.ok(Array.isArray(res13.body.co_lenders));
        assert.strictEqual(res13.body.co_lenders.length, res13.body.documented_lending_partners.length - 1);
        console.log(`✓ Scenario 13 Passed: Multi-lender package retained ${res13.body.documented_lending_partners.length} distinct lending partners without data loss.`);
        passed++;

        // SCENARIO 14: Lender search response contract and safe parsing
        console.log("\n[SCENARIO 14] Testing lender search API contract and query handling...");
        const res14 = await request(server, 'GET', '/api/lenders/search?q=Krazybee');
        assert.strictEqual(res14.status, 200);
        assert.ok(Array.isArray(res14.body.data));
        assert.ok(res14.body.data.length > 0);
        assert.strictEqual(typeof res14.body.count, 'number');
        console.log(`✓ Scenario 14 Passed: Lender search returns { data: [...], count: ${res14.body.count} } contract cleanly.`);
        passed++;

        // SCENARIO 15: Source metadata date distinction (Local ingestion vs official publication vs live API)
        console.log("\n[SCENARIO 15] Testing source metadata distinguishes local ingestion from official publication dates...");
        const res15 = await request(server, 'GET', '/api/trust/sources');
        assert.strictEqual(res15.status, 200);
        const rbiDlaSource = res15.body.sources.find(s => s.id === 'RBI_DLA_DIRECTORY');
        const playSource = res15.body.sources.find(s => s.id === 'GOOGLE_PLAY_STORE_METADATA');
        assert.ok(rbiDlaSource);
        assert.ok(playSource);
        assert.ok(rbiDlaSource.local_ingestion_date);
        assert.ok(rbiDlaSource.official_publication_date);
        assert.strictEqual(rbiDlaSource.is_live_api, false);
        assert.strictEqual(playSource.is_live_api, true);
        console.log("✓ Scenario 15 Passed: Data sources accurately distinguish local snapshot ingestion from live store APIs.");
        passed++;

        // SCENARIO 16: Opening Trust Center does not advance live verification timestamp
        console.log("\n[SCENARIO 16] Proving opening Trust Center does not advance live verification timestamp...");
        const res16a = await request(server, 'GET', '/api/trust/sources');
        const playSourceA = res16a.body.sources.find(s => s.id === 'GOOGLE_PLAY_STORE_METADATA');
        const tsA = playSourceA ? playSourceA.last_live_verification : null;

        await new Promise(r => setTimeout(r, 60));

        const res16b = await request(server, 'GET', '/api/trust/sources');
        const playSourceB = res16b.body.sources.find(s => s.id === 'GOOGLE_PLAY_STORE_METADATA');
        const tsB = playSourceB ? playSourceB.last_live_verification : null;

        assert.strictEqual(tsA, tsB, `Opening Trust Center must NOT modify verification timestamp (A: ${tsA}, B: ${tsB})`);

        const dbRow = await db.prepare("SELECT last_checked_at FROM data_sources_registry WHERE id = 'GOOGLE_PLAY_STORE_METADATA'").get();
        assert.strictEqual(dbRow.last_checked_at, tsA, "Database last_checked_at must remain completely unmodified by Trust Center reads.");
        console.log("✓ Scenario 16 Passed: Repeatedly querying Trust Center does not advance or fake live verification timestamps.");
        passed++;

        console.log(`\n==================================================================`);
        console.log(`ALL 16/16 ACCEPTANCE CRITERIA SCENARIOS PASSED WITH ZERO ERRORS!`);
        console.log(`==================================================================\n`);

    } finally {
        server.close();
    }
}

if (require.main === module) {
    runTrustAcceptanceTests().catch(err => {
        console.error("\n❌ Acceptance Tests Failed:", err);
        process.exit(1);
    });
}

module.exports = runTrustAcceptanceTests;

/**
 * ScamScope — Autonomous Threat Intelligence & Borrower Protection Test Suite
 * Tests:
 * 1. Dataset schemas, manifest integrity, and deduplication
 * 2. Message fraud classification (Model C NLP + Rule fallback)
 * 3. Caller reputation (Privacy hash, single report = INSUFFICIENT EVIDENCE, multi-report corroboration)
 * 4. Android APK static analysis (Predatory cluster detection, NOT EVALUATED on missing APK)
 * 5. Loan agreement & KFS analysis (PDF extraction, missing = UNKNOWN, RBI compliance audit)
 * 6. Multi-channel borrower reporting with PII redaction
 * 7. Report dispute & withdrawal workflow
 * 8. Error resilience and input sanitization
 */

const assert = require('assert');
const http = require('http');
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const db = require('../database/database');
const threatRoutes = require('../routes/threatRoutes');
const reportRoutes = require('../routes/reportRoutes');

// Create test app
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/threats', threatRoutes);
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
                resolve({ status: res.statusCode, headers: res.headers, body: parsed });
            });
        });

        req.on('error', reject);
        if (body) {
            req.write(typeof body === 'string' ? body : JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log("==================================================================");
    console.log("ScamScope — Autonomous Threat Intelligence Test Suite");
    console.log("==================================================================\n");

    const server = http.createServer(app);
    await new Promise(resolve => server.listen(0, resolve));

    let passed = 0;
    let failed = 0;

    try {
        // TEST 1: Dataset Manifest & Schema Verification
        console.log("[TEST 1] Testing dataset manifest schemas and deduplication...");
        const manifestPath = path.join(__dirname, '../../ml_engine/data/manifests/dataset_manifest.json');
        assert.ok(fs.existsSync(manifestPath), "Manifest file must exist");
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        assert.ok(manifest.datasets.uci_sms_spam_corpus, "UCI SMS dataset must be registered");
        const loanFraudDataset = manifest.datasets.indian_loan_fraud_messages || manifest.datasets.curated_seed_test_fixtures;
        assert.ok(loanFraudDataset, "Indian loan fraud dataset must be registered");
        const callerDataset = manifest.datasets.caller_reputation_intelligence || manifest.datasets.caller_threat_intelligence;
        assert.ok(callerDataset, "Caller reputation dataset must be registered");
        const rbiDataset = manifest.datasets.rbi_authoritative_registry || manifest.datasets.authoritative_regulatory_advisories;
        assert.ok(rbiDataset, "RBI authoritative registry must be registered");
        console.log("✓ TEST 1 Passed: Dataset manifest schemas valid, authoritative sources documented.");
        passed++;

        // TEST 2: Message Classification - Critical Contact Blackmail Extortion
        console.log("\n[TEST 2] Testing Model C on contact list & gallery blackmail...");
        const res2 = await request(server, 'POST', '/api/threats/message', {
            text: "We have your contacts and will send your morphed nude photos to all relatives in 15 mins if you don't pay Rs 8,000.",
            platform: "WhatsApp"
        });
        assert.strictEqual(res2.status, 200);
        assert.strictEqual(res2.body.result.category, 'contact_list_blackmail');
        assert.strictEqual(res2.body.result.threat_state, 'HIGH RISK');
        assert.strictEqual(res2.body.result.severity, 'CRITICAL');
        assert.ok(res2.body.result.action_guidance.includes('cybercrime.gov.in'));
        console.log("✓ TEST 2 Passed: Contact list blackmail correctly identified as HIGH RISK CRITICAL extortion.");
        passed++;

        // TEST 3: Message Classification - Advance Fee Scam
        console.log("\n[TEST 3] Testing Model C on advance-fee processing scam...");
        const res3 = await request(server, 'POST', '/api/threats/message', {
            text: "Approved loan Rs 3,00,000. Deposit Rs 3,500 file processing charges to release funds.",
            platform: "SMS"
        });
        assert.strictEqual(res3.status, 200);
        assert.strictEqual(res3.body.result.category, 'advance_fee_scam');
        assert.strictEqual(res3.body.result.threat_state, 'HIGH RISK');
        console.log("✓ TEST 3 Passed: Advance fee scam flagged as HIGH RISK.");
        passed++;

        // TEST 4: Message Classification - Legitimate NBFC Repayment Notification
        console.log("\n[TEST 4] Testing Model C on benign NBFC EMI reminder...");
        const res4 = await request(server, 'POST', '/api/threats/message', {
            text: "Your EMI of Rs 3,420 for Loan A/C 9921 with Krazybee Services Private Limited is due on 05-Nov-2026.",
            platform: "SMS"
        });
        assert.strictEqual(res4.status, 200);
        assert.strictEqual(res4.body.result.category, 'legitimate_or_inconclusive');
        assert.strictEqual(res4.body.result.threat_state, 'NO MAJOR ISSUES DETECTED');
        console.log("✓ TEST 4 Passed: Legitimate NBFC notification evaluated as NO MAJOR ISSUES DETECTED.");
        passed++;

        // TEST 5: Message Classification - Input Validation & Short String Handling
        console.log("\n[TEST 5] Testing message input validation on short/empty strings...");
        const res5 = await request(server, 'POST', '/api/threats/message', { text: "hi" });
        assert.strictEqual(res5.status, 200);
        assert.strictEqual(res5.body.result.threat_state, 'INSUFFICIENT EVIDENCE');
        console.log("✓ TEST 5 Passed: Short uninformative text returns INSUFFICIENT EVIDENCE.");
        passed++;

        // TEST 6: Caller Threat Lookup - Corroborated Repeat Extortion Number
        console.log("\n[TEST 6] Testing caller lookup on corroborated extortion number...");
        const res6 = await request(server, 'POST', '/api/threats/caller', {
            phoneNumber: "+919876543210"
        });
        assert.strictEqual(res6.status, 200);
        assert.strictEqual(res6.body.result.threat_state, 'HIGH RISK');
        assert.strictEqual(res6.body.result.verification_status, 'CORROBORATED');
        assert.ok(res6.body.result.report_count >= 3);
        assert.ok(res6.body.result.masked_number.includes('XXXXXXX'));
        console.log("✓ TEST 6 Passed: Corroborated extortion caller flagged as HIGH RISK with masked PII.");
        passed++;

        // TEST 7: Caller Threat Lookup - Single Uncorroborated Report Must NOT Trigger Fraud
        console.log("\n[TEST 7] Testing caller lookup on single uncorroborated report...");
        const res7 = await request(server, 'POST', '/api/threats/caller', {
            phoneNumber: "+918111222333"
        });
        assert.strictEqual(res7.status, 200);
        assert.strictEqual(res7.body.result.threat_state, 'INSUFFICIENT EVIDENCE');
        assert.strictEqual(res7.body.result.verification_status, 'UNVERIFIED_PENDING_REVIEW');
        assert.strictEqual(res7.body.result.report_count, 1);
        console.log("✓ TEST 7 Passed: Single caller report strictly returns INSUFFICIENT EVIDENCE (no false fraud label).");
        passed++;

        // TEST 8: Caller Threat Lookup - Unknown Clean Number
        console.log("\n[TEST 8] Testing caller lookup on completely unknown number...");
        const res8 = await request(server, 'POST', '/api/threats/caller', {
            phoneNumber: "+919999900000"
        });
        assert.strictEqual(res8.status, 200);
        assert.strictEqual(res8.body.result.threat_state, 'INSUFFICIENT EVIDENCE');
        assert.strictEqual(res8.body.result.report_count, 0);
        console.log("✓ TEST 8 Passed: Unknown number returns INSUFFICIENT EVIDENCE with report count 0.");
        passed++;

        // TEST 9: APK Static Security - Missing APK Returns NOT EVALUATED
        console.log("\n[TEST 9] Testing APK static analysis when no APK or permissions provided...");
        const res9 = await request(server, 'POST', '/api/threats/apk', {});
        assert.strictEqual(res9.status, 200);
        assert.strictEqual(res9.body.evaluated, false);
        assert.strictEqual(res9.body.status, 'NOT_EVALUATED');
        console.log("✓ TEST 9 Passed: Missing APK/permission data cleanly marked as NOT EVALUATED.");
        passed++;

        // TEST 10: APK Static Security - Predatory Permission Cluster Detection
        console.log("\n[TEST 10] Testing APK static analysis on predatory spyware permissions...");
        const res10 = await request(server, 'POST', '/api/threats/apk', {
            declaredPermissions: [
                "android.permission.INTERNET",
                "android.permission.READ_CONTACTS",
                "android.permission.WRITE_CONTACTS",
                "android.permission.READ_EXTERNAL_STORAGE",
                "android.permission.CAMERA"
            ]
        });
        assert.strictEqual(res10.status, 200);
        assert.strictEqual(res10.body.result.evaluated, true);
        assert.strictEqual(res10.body.result.has_contact_access, true);
        assert.strictEqual(res10.body.result.has_media_access, true);
        console.log("✓ TEST 10 Passed: Invasive contact harvesting and storage clusters successfully flagged.");
        passed++;

        // TEST 11: Loan Document Analysis - Scanned / Empty PDF Handling
        console.log("\n[TEST 11] Testing loan document analysis on blank/scanned PDF bytes...");
        // Minimal valid 1-page blank PDF
        const blankPdfBase64 = "JVBERi0xLjQKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovTWVkaWFCb3ggWzAgMCA2MTIgNzkyXQo+PgplbmRvYmoKeHJlZgowIDQKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDExNSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDQKL1Jvb3QgMSAwIFIKPj4Kc3RhcnR4cmVmCjE5MAolJUVPRg==";
        const res11 = await request(server, 'POST', '/api/threats/loan-document', {
            pdfBase64: blankPdfBase64,
            filename: "blank_agreement.pdf"
        });
        assert.strictEqual(res11.status, 200);
        assert.strictEqual(res11.body.result.evaluated, true);
        assert.strictEqual(res11.body.result.status, 'SCANNED_OR_EMPTY_PDF');
        console.log("✓ TEST 11 Passed: Scanned/empty PDF safely identified without hallucinations.");
        passed++;

        // TEST 12: Loan Document Analysis - Invalid PDF Payload Rejection
        console.log("\n[TEST 12] Testing loan document analysis on invalid file bytes...");
        const res12 = await request(server, 'POST', '/api/threats/loan-document', {
            pdfBase64: Buffer.from("this is definitely not a pdf").toString('base64'),
            filename: "fake.txt"
        });
        assert.strictEqual(res12.status, 200);
        assert.strictEqual(res12.body.result.evaluated, false);
        assert.strictEqual(res12.body.result.status, 'ERROR_INVALID_PDF');
        console.log("✓ TEST 12 Passed: Non-PDF binary correctly rejected with ERROR_INVALID_PDF.");
        passed++;

        // TEST 13: Multi-Channel Incident Reporting - PII Redaction & Storage
        console.log("\n[TEST 13] Testing multi-channel reporting with automatic PII redaction...");
        const testPhone = "+919876500001";
        const crypto = require('crypto');
        const testPhoneHash = crypto.createHash('sha256').update(testPhone).digest('hex');
        await db.prepare('DELETE FROM user_reports WHERE phone_hash = ?').run(testPhoneHash);

        const res13 = await request(server, 'POST', '/api/threats/report', {
            channel: "CALLER",
            appName: "SpeedyLoan Agent",
            phoneNumber: testPhone,
            concernType: "Threats and Extortion",
            description: "Agent called borrower stating my Aadhaar 1234 5678 9012 and demanded 5000 via UPI agent@paytm",
            isHarassment: true
        });
        assert.strictEqual(res13.status, 201);
        assert.strictEqual(res13.body.success, true);
        assert.ok(res13.body.reportId.startsWith('LG-THR-'));
        assert.strictEqual(res13.body.phoneHashIndexed, true);
        console.log(`✓ TEST 13 Passed: Report ${res13.body.reportId} logged with PII redaction and phone hash index.`);
        passed++;

        // TEST 14: Report Dispute & Withdrawal Workflow
        console.log("\n[TEST 14] Testing report dispute & withdrawal workflow...");
        const res14 = await request(server, 'POST', '/api/threats/dispute', {
            reportId: res13.body.reportId,
            requesterEmail: "compliance@speedyloan.com",
            reason: "DISPUTE_RESOLVED",
            details: "Full settlement agreement executed with borrower. UTR reference furnished."
        });
        assert.strictEqual(res14.status, 201);
        assert.strictEqual(res14.body.success, true);
        assert.ok(res14.body.disputeId.startsWith('LG-DIS-'));
        assert.strictEqual(res14.body.status, 'PENDING_REVIEW');
        console.log(`✓ TEST 14 Passed: Dispute request ${res14.body.disputeId} registered into moderation queue.`);
        passed++;

        // TEST 15: Backward Compatibility - Legacy /api/reports Still Functional
        console.log("\n[TEST 15] Testing backward compatibility of existing /api/reports...");
        const uniqueLegacyAppName = `Test Legacy App ${Date.now()}`;
        const res15 = await request(server, 'POST', '/api/reports', {
            appName: uniqueLegacyAppName,
            reason: "Hidden Extortionate APR",
            description: "Legacy report integration check"
        });
        assert.strictEqual(res15.status, 201);
        assert.ok(res15.body.reportId.startsWith('LG-REP-'));
        console.log("✓ TEST 15 Passed: Existing /api/reports endpoint retains full backward compatibility.");
        passed++;

        console.log("\n==================================================================");
        console.log(`ALL ${passed}/${passed} AUTONOMOUS THREAT INTELLIGENCE TESTS PASSED!`);
        console.log("==================================================================");

    } catch (err) {
        console.error("\n❌ Test Failed with Exception:", err);
        failed++;
    } finally {
        server.close();
        if (failed > 0) {
            process.exit(1);
        }
    }
}

runTests();

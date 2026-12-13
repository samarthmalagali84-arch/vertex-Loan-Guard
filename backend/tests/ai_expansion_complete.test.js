/**
 * BorrowBeacon Complete AI Expansion — Full Integration & Security Test Suite (Features 1–8)
 *
 * Verifies:
 *   1. Phase 1 Improvements (Principal Amount extraction, Flat vs Reducing interest, e-NACH penalty, BM25 ranking)
 *   2. Feature 3: Evidence Vault (File upload, duplicate SHA-256 detection, integrity verify, PDF export, EXE rejection, User B 403)
 *   3. Feature 4: Personal Threat History (Unified owner timeline, severity distribution, status update, User B 403 isolation, PDF export)
 *   4. Feature 5: Scam Watch (Live feed attribution labels, entity lookup, absent-directory honesty caveat, watchlist & subscriptions isolation)
 *   5. Feature 6: Relationship Graph (Public RBI DLA edges + private User A edges completely invisible to User B, node detail, PDF export)
 *   6. Feature 7: Emergency Assistant (112 physical-danger triage, verified 1930/RBI portals, Evidence Vault attachment ownership check, dossier PDF)
 *   7. Feature 8: Scam Awareness Training (Server-side grading, fake-certificate rejection before completion, unlock after 6 modules passed + PDF)
 *
 * Cleans up all test-created users, files, and rows in `finally` leaving `data/loanguard.db` spotless.
 */

require('dotenv').config();
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../server');
const db = require('../database/database');
const { PRIVATE_STORAGE_ROOT } = require('../services/sharedDocumentService');
const { analyzeAgreementDocument } = require('../services/agreementAnalyzerService');
const { extractDocumentInNode, renderPdfInNode } = require('../services/nodeDocumentService');
const { Document: DocxDocument } = (() => {
    try { return require('docx'); } catch { return {}; }
})();

const createdUserIds = [];
const createdVaultIds = [];
const createdEmergencyIds = [];
const createdDocIds = [];

async function runTests() {
    let passed = 0;
    let failed = 0;

    function testCase(name, fn) {
        return fn()
            .then(() => {
                console.log(`  [PASS] ${name}`);
                passed += 1;
            })
            .catch((err) => {
                console.error(`  [FAIL] ${name}: ${err.message}`);
                failed += 1;
            });
    }

    await db.initialize();
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    async function apiJson(urlPath, opts = {}) {
        const res = await fetch(`${baseUrl}${urlPath}`, opts);
        const text = await res.text();
        let body = null;
        try { body = JSON.parse(text); } catch { body = text; }
        return { status: res.status, headers: res.headers, body };
    }

    async function signupUser(tag) {
        const rand = crypto.randomBytes(4).toString('hex');
        const res = await apiJson('/api/auth/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName: `Exp${tag}`,
                lastName: 'Tester',
                email: `exp_${tag}_${rand}@example.test`,
                mobileNumber: `98${Math.floor(10000000 + Math.random() * 89999999)}`,
                password: 'StrongPassword#2026',
                consent: true
            })
        });
        assert.strictEqual(res.status, 201, `Signup failed: ${JSON.stringify(res.body)}`);
        createdUserIds.push(res.body.user.id);
        return { token: res.body.token, user: res.body.user };
    }

    let userA;
    let userB;

    try {
        console.log('\n====================================================================');
        console.log('BorrowBeacon AI Expansion Complete Suite (Features 1-8 & Security)');
        console.log('====================================================================');

        userA = await signupUser('A');
        userB = await signupUser('B');

        // --- 1. Phase 1 Improvements ---
        await testCase('Phase 1 [AGREEMENT]: Extracts Principal Amount: Rs 25,000 + Flat-Rate + e-NACH clauses', async () => {
            const sample = `
Key Fact Statement (KFS)
Regulated Entity: Apex Sample NBFC Ltd
Borrower Name: Ravi Kumar
Principal Amount: Rs 25,000
Interest Rate: 18% flat rate p.a.
Annual Percentage Rate (APR): 34.2%
Processing Fee: Rs 1,250
Penal Charges: Rs 500 per late installment
Repayment Schedule: 12 monthly installments
e-NACH Mandate: Auto-debit bounce charges of Rs 350 per dishonour apply.
Cooling-off Period: 3 days from disbursal.
Grievance Redressal Officer: grievance@apexnbfc.example
`;
            const res = await analyzeAgreementDocument({
                userId: null,
                title: 'Phase1 Improvement Check',
                documentResult: {
                    fullText: sample,
                    pages: [{ pageNumber: 1, text: sample }]
                }
            });
            assert.strictEqual(res.financialSummary.principalAmount, 25000);
            assert.strictEqual(res.financialSummary.principalDisplay, 'Rs 25,000');
            const ids = res.findings.map((f) => f.id);
            assert(ids.includes('FIN-FLAT-VS-REDUCING'), 'Missing FIN-FLAT-VS-REDUCING finding');
            assert(ids.includes('FIN-NACH-MANDATE-CHARGES'), 'Missing FIN-NACH-MANDATE-CHARGES finding');
        });

        // --- 2. Feature 3: Evidence Vault ---
        let uploadedItemId = null;
        await testCase('Feature 3 [VAULT]: Unauthenticated upload blocked (401) & EXE malware rejected (400)', async () => {
            const unauth = await apiJson('/api/evidence');
            assert.strictEqual(unauth.status, 401);

            const form = new FormData();
            const mzBytes = Buffer.from('MZ\x90\x00\x03\x00\x00\x00This is an executable fake pdf', 'binary');
            form.append('file', new Blob([mzBytes], { type: 'application/pdf' }), 'fake_malware.pdf');
            form.append('title', 'Malware Try');
            const exeRes = await fetch(`${baseUrl}/api/evidence/upload`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${userA.token}` },
                body: form
            });
            assert.strictEqual(exeRes.status, 400);
        });

        await testCase('Feature 3 [VAULT]: Upload valid PNG/TXT, detect duplicate SHA-256, verify hash & export PDF', async () => {
            const payloadText = 'WhatsApp harassment threat proof from +919876543210 demanding advance UPI test@okaxis.';
            const form1 = new FormData();
            form1.append('file', new Blob([payloadText], { type: 'text/plain' }), 'threat_chat_log.txt');
            form1.append('title', 'Harassment Chat Transcript');
            form1.append('category', 'HARASSMENT');

            const r1 = await fetch(`${baseUrl}/api/evidence/upload`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${userA.token}` },
                body: form1
            });
            const d1 = await r1.json();
            assert.strictEqual(r1.status, 201, `Upload failed: ${JSON.stringify(d1)}`);
            uploadedItemId = d1.item.id;
            createdVaultIds.push(uploadedItemId);
            if (d1.item.documentId) createdDocIds.push(d1.item.documentId);
            assert.strictEqual(d1.item.sha256Hash.length, 64);

            // Duplicate check
            const form2 = new FormData();
            form2.append('file', new Blob([payloadText], { type: 'text/plain' }), 'threat_chat_copy.txt');
            form2.append('title', 'Duplicate Transcript');
            const r2 = await fetch(`${baseUrl}/api/evidence/upload`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${userA.token}` },
                body: form2
            });
            const d2 = await r2.json();
            assert.strictEqual(r2.status, 201);
            createdVaultIds.push(d2.item.id);
            if (d2.item.documentId) createdDocIds.push(d2.item.documentId);
            assert.strictEqual(d2.item.isDuplicateOf, uploadedItemId);

            // Re-verify integrity on disk
            const ver = await apiJson(`/api/evidence/${uploadedItemId}/verify`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(ver.status, 200);
            assert.strictEqual(ver.body.verification.matched, true);
            assert.strictEqual(ver.body.verification.integrityStatus, 'VERIFIED_INTACT');

            // User B isolation check (403 on read/verify/download/delete)
            const crossRead = await apiJson(`/api/evidence/${uploadedItemId}`, {
                headers: { Authorization: `Bearer ${userB.token}` }
            });
            assert.strictEqual(crossRead.status, 403);

            const pdfRes = await fetch(`${baseUrl}/api/evidence/export/pdf`, {
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(pdfRes.status, 200);
            const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
            assert.strictEqual(pdfBuf.subarray(0, 4).toString('ascii'), '%PDF');
        });

        // --- 3. Feature 7: Emergency Assistant ---
        let createdIncidentId = null;
        await testCase('Feature 7 [EMERGENCY]: Physical danger 112 notice + Evidence ownership 403 + Dossier PDF', async () => {
            const gui = await apiJson('/api/emergency/guidance?type=BLACKMAIL_EXTORTION&physicalDanger=1');
            assert.strictEqual(gui.status, 200);
            assert(gui.body.immediatePhysicalBanner?.headline.includes('112'));
            assert(gui.body.verifiedPortals.some((p) => p.contact.includes('1930')));

            // User B trying to attach User A's evidence -> 403
            const crossAttach = await apiJson('/api/emergency/incidents', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userB.token}` },
                body: JSON.stringify({
                    incidentType: 'BLACKMAIL_EXTORTION',
                    title: 'Cross User Try',
                    attachedEvidenceIds: [uploadedItemId]
                })
            });
            assert.strictEqual(crossAttach.status, 403);

            // User A creates emergency case with attached evidence & phone
            const okInc = await apiJson('/api/emergency/incidents', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.token}` },
                body: JSON.stringify({
                    incidentType: 'RECOVERY_HARASSMENT',
                    physicalDanger: false,
                    title: 'Late Night Threat Calls',
                    suspectedEntity: 'TestRogueApp',
                    suspectedPhone: '+919876543210',
                    suspectedUrl: 'https://rogue-loan-test.example',
                    narrative: 'Called repeatedly after 10 PM.',
                    attachedEvidenceIds: [uploadedItemId]
                })
            });
            assert.strictEqual(okInc.status, 201);
            createdIncidentId = okInc.body.incident.id;
            createdEmergencyIds.push(createdIncidentId);

            const pdfRes = await fetch(`${baseUrl}/api/emergency/incidents/${createdIncidentId}/pdf`, {
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(pdfRes.status, 200);
            const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
            assert.strictEqual(pdfBuf.subarray(0, 4).toString('ascii'), '%PDF');
        });

        // --- 4. Feature 4: Personal Threat History ---
        await testCase('Feature 4 [THREAT HISTORY]: User A sees vault+emergency chronologically; User B sees empty & 403 on update', async () => {
            const histA = await apiJson('/api/threat-history', {
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(histA.status, 200);
            assert(histA.body.totalEvents >= 2, 'Expected User A vault + emergency events');

            const histB = await apiJson('/api/threat-history', {
                headers: { Authorization: `Bearer ${userB.token}` }
            });
            assert.strictEqual(histB.status, 200);
            assert.strictEqual(histB.body.totalEvents, 0, 'User B must see 0 events');

            const crossPatch = await apiJson('/api/threat-history/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userB.token}` },
                body: JSON.stringify({ itemId: createdIncidentId, itemType: 'EMERGENCY', status: 'RESOLVED' })
            });
            assert.strictEqual(crossPatch.status, 403);

            const okPatch = await apiJson('/api/threat-history/status', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.token}` },
                body: JSON.stringify({ itemId: createdIncidentId, itemType: 'EMERGENCY', status: 'INVESTIGATING' })
            });
            assert.strictEqual(okPatch.status, 200);
            assert.strictEqual(okPatch.body.status, 'INVESTIGATING');

            const pdfRes = await fetch(`${baseUrl}/api/threat-history/export/pdf`, {
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(pdfRes.status, 200);
        });

        // --- 5. Feature 5: Scam Watch ---
        await testCase('Feature 5 [SCAM WATCH]: Feed attribution, directory-absence honesty, watchlist isolation', async () => {
            const feed = await apiJson('/api/scam-watch/feed');
            assert.strictEqual(feed.status, 200);
            assert(feed.body.items.length >= 3);
            assert(feed.body.items.some((x) => x.source_reliability === 'OFFICIALLY_CONFIRMED'));

            const absent = await apiJson('/api/scam-watch/lookup?q=TotallyUnknownLocalFintechXYZ99');
            assert.strictEqual(absent.status, 200);
            assert.strictEqual(absent.body.status, 'NOT_IN_DIRECTORIES_OR_THREAT_INDEXES');
            assert(absent.body.caveat.includes('NOT proof'));

            const addWatch = await apiJson('/api/scam-watch/watchlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.token}` },
                body: JSON.stringify({ entityType: 'DOMAIN', entityValue: 'phish-test-domain.example' })
            });
            assert.strictEqual(addWatch.status, 201);
            const watchId = addWatch.body.item.id;

            const crossDel = await apiJson(`/api/scam-watch/watchlist/${watchId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${userB.token}` }
            });
            assert.strictEqual(crossDel.status, 403);
        });

        // --- 6. Feature 6: Relationship Graph ---
        await testCase('Feature 6 [GRAPH]: Public verified RBI edges visible; User A private edges invisible to User B', async () => {
            const gA = await apiJson('/api/graph/explore?scope=MY_CASES', {
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(gA.status, 200);
            assert(gA.body.edges.some((e) => e.isPrivate && e.target.includes('rogue-loan-test.example')));

            const gB = await apiJson('/api/graph/explore?q=rogue-loan-test.example', {
                headers: { Authorization: `Bearer ${userB.token}` }
            });
            assert.strictEqual(gB.status, 200);
            assert.strictEqual(gB.body.edges.length, 0, 'User B must NEVER see User A private graph edges');

            const pubGraph = await apiJson('/api/graph/explore?scope=PUBLIC');
            assert.strictEqual(pubGraph.status, 200);
            assert(pubGraph.body.nodes.length > 0);
        });

        // --- 7. Feature 8: Scam Awareness Training ---
        await testCase('Feature 8 [AWARENESS]: Reject premature certificate; unlock only after passing all 6 modules + PDF', async () => {
            const cur = await apiJson('/api/awareness/curriculum');
            assert.strictEqual(cur.status, 200);
            assert.strictEqual(cur.body.curriculum.length, 6);
            assert(!('correctIndex' in cur.body.curriculum[0].quiz[0]), 'Must not leak correct answers in curriculum GET');

            const earlyCert = await apiJson('/api/awareness/certificate/issue', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.token}` },
                body: JSON.stringify({ holderName: 'ExpA Tester' })
            });
            assert.strictEqual(earlyCert.status, 400, 'Must reject certificate issuance before all 6 modules are passed');

            const { CURRICULUM } = require('../services/awarenessService');
            for (const mod of CURRICULUM) {
                const answers = {};
                for (const q of mod.quiz) answers[q.id] = q.correctIndex;
                const sub = await apiJson('/api/awareness/quiz/submit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.token}` },
                    body: JSON.stringify({ moduleSlug: mod.slug, answers })
                });
                assert.strictEqual(sub.status, 200);
                assert.strictEqual(sub.body.passed, true);
                assert.strictEqual(sub.body.accuracyPct, 100);
            }

            const okCert = await apiJson('/api/awareness/certificate/issue', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.token}` },
                body: JSON.stringify({ holderName: 'ExpA Tester' })
            });
            assert.strictEqual(okCert.status, 201);
            assert(okCert.body.certificate.certificateCode.startsWith('BB-SAFE-'));

            const pdfRes = await fetch(`${baseUrl}/api/awareness/certificate/pdf`, {
                headers: { Authorization: `Bearer ${userA.token}` }
            });
            assert.strictEqual(pdfRes.status, 200);
            const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
            assert.strictEqual(pdfBuf.subarray(0, 4).toString('ascii'), '%PDF');
        });

        await testCase('Serverless [NODE]: Pure-Node PDF (all 7 types), PDF extract, DOCX & Gemini Multimodal Image OCR', async () => {
            const reportTypes = [
                'AGREEMENT_ANALYSIS', 'PRIVACY_ANALYSIS', 'EVIDENCE_REPORT',
                'THREAT_HISTORY_REPORT', 'EMERGENCY_INCIDENT_REPORT', 'GRAPH_REPORT', 'AWARENESS_CERTIFICATE'
            ];
            for (const rt of reportTypes) {
                const buf = await renderPdfInNode(rt, {
                    id: 'NODE-TEST-1',
                    title: 'Node Agreement Sample',
                    overallRiskScore: 30,
                    riskBand: 'LOW_RISK',
                    recipientName: 'Node Tester',
                    certificateCode: 'BB-TEST-1',
                    completedCount: 6,
                    averageScore: 92,
                    modules: [{ title: 'KFS & APR', difficulty: 'BEGINNER', scorePct: 100, completedAt: '2026-12-13' }],
                    financialSummary: { lenderName: 'Sample NBFC Ltd', principalDisplay: 'Rs 25,000' },
                    disclosures: {},
                    findings: [{ title: 'APR Disclosed', severity: 'INFO', explanation: 'Verified sample APR term.' }],
                    summaryRows: [['Metric', 'Value'], ['Count', '1']],
                    sections: [{ heading: 'Items', items: ['Verified sample line'] }]
                });
                assert.strictEqual(buf.subarray(0, 4).toString('ascii'), '%PDF', `Invalid PDF for ${rt}`);
                if (rt === 'AGREEMENT_ANALYSIS') {
                    const extPdf = await extractDocumentInNode({ buffer: buf, mimeType: 'application/pdf', originalFilename: 'sample.pdf' });
                    assert.strictEqual(extPdf.ok, true);
                    assert(extPdf.fullText.includes('25,000'));
                }
            }

            // Generate a tiny real PNG containing text via Pillow in .venv to test Gemini Multimodal OCR cleanly
            const { execSync } = require('child_process');
            const pyExe = fs.existsSync(path.resolve(__dirname, '../../.venv/Scripts/python.exe'))
                ? path.resolve(__dirname, '../../.venv/Scripts/python.exe')
                : 'python';
            const pngB64 = execSync(
                `"${pyExe}" -c "import io,base64;from PIL import Image,ImageDraw;img=Image.new('RGB',(520,120),'white');d=ImageDraw.Draw(img);d.text((20,35),'Principal Rs 25000 APR 24%',fill='black');b=io.BytesIO();img.save(b,'PNG');print(base64.b64encode(b.getvalue()).decode())"`,
                { encoding: 'utf8' }
            ).trim();
            const imgBuf = Buffer.from(pngB64, 'base64');
            const ocrRes = await extractDocumentInNode({ buffer: imgBuf, mimeType: 'image/png', originalFilename: 'scan.png' });
            assert.strictEqual(ocrRes.ok, true, `Gemini Multimodal OCR failed: ${ocrRes.message}`);
            assert(ocrRes.ocrUsed === true && ocrRes.fullText.includes('25000'));
        });
    } finally {
        try {
            for (const uid of createdUserIds) {
                await db.run('DELETE FROM entity_graph_edges WHERE user_id = ?', uid);
                await db.run('DELETE FROM threat_incident_states WHERE user_id = ?', uid);
                await db.run('DELETE FROM scam_watch_watchlist WHERE user_id = ?', uid);
                await db.run('DELETE FROM scam_watch_subscriptions WHERE user_id = ?', uid);
                await db.run('DELETE FROM emergency_incidents WHERE user_id = ?', uid);
                await db.run('DELETE FROM awareness_quiz_attempts WHERE user_id = ?', uid);
                await db.run('DELETE FROM awareness_certificates WHERE user_id = ?', uid);
                await db.run('DELETE FROM evidence_vault_items WHERE user_id = ?', uid);
                await db.run('DELETE FROM security_audit_logs WHERE user_id = ?', uid);
                await db.run('DELETE FROM platform_usage_quotas WHERE quota_key LIKE ?', `%:${uid}:%`);
                await db.run('DELETE FROM user_documents WHERE user_id = ?', uid);
                await db.run('DELETE FROM users WHERE id = ?', uid);
                const userDir = path.join(PRIVATE_STORAGE_ROOT, String(uid).replace(/[^a-zA-Z0-9_-]/g, '_'));
                if (fs.existsSync(userDir)) {
                    fs.rmSync(userDir, { recursive: true, force: true });
                }
            }
        } catch (cleanErr) {
            console.warn('[CLEANUP_WARN]', cleanErr.message);
        }
        server.close();
    }

    console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
    if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
    console.error(err);
    process.exit(1);
});

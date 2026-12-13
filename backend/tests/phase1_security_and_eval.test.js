/**
 * BorrowBeacon AI Expansion — Phase 1 Evaluation, OCR, SSRF & Isolation Security Test Suite
 *
 * Tests cleanly on an ephemeral Express port against real services & data/loanguard.db,
 * cleans up ONLY its own test users/analyses/documents afterward, and writes metrics to
 * reports/phase1_evaluation_metrics.json.
 */

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const app = require('../server');
const db = require('../database/database');
const { PRIVATE_STORAGE_ROOT } = require('../services/sharedDocumentService');

const ROOT_DIR = path.resolve(__dirname, '../..');
const PYTHON_EXE = fs.existsSync(path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe'))
    ? path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe')
    : 'python';

function generateSyntheticPdf({ text, scannedImageOnly = false }) {
    const py = `
import io, json, sys, fitz
from PIL import Image, ImageDraw, ImageFont
payload = json.loads(sys.stdin.read())
doc = fitz.open()
if not payload['scanned']:
    page = doc.new_page()
    y = 48
    for line in payload['text'].splitlines():
        page.insert_text((44, y), line, fontsize=11)
        y += 18
else:
    img = Image.new('RGB', (1200, 900), color='white')
    draw = ImageDraw.Draw(img)
    y = 45
    for line in payload['text'].splitlines():
        draw.text((40, y), line, fill='black')
        y += 38
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    page = doc.new_page(width=1200, height=900)
    page.insert_image(page.rect, stream=buf.getvalue())
sys.stdout.buffer.write(doc.tobytes())
`;
    const res = spawnSync(PYTHON_EXE, ['-c', py], {
        input: JSON.stringify({ text, scanned: Boolean(scannedImageOnly) }),
        encoding: null,
        maxBuffer: 20 * 1024 * 1024
    });
    if (res.status !== 0) throw new Error(`Synthetic PDF generation failed: ${res.stderr?.toString()}`);
    return Buffer.from(res.stdout);
}

async function apiReq(port, routePath, { method = 'GET', token = null, json = null, formData = null } = {}) {
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    let body = undefined;
    if (json !== null) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
    } else if (formData !== null) {
        body = formData;
    }
    const res = await fetch(`http://127.0.0.1:${port}${routePath}`, { method, headers, body });
    const ctype = res.headers.get('content-type') || '';
    const buf = Buffer.from(await res.arrayBuffer());
    const data = ctype.includes('application/json') ? JSON.parse(buf.toString('utf8')) : buf;
    return { status: res.status, headers: res.headers, data, rawBuf: buf };
}

(async () => {
    await app.ready;
    const server = http.createServer(app);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;

    let passed = 0;
    let failed = 0;
    const testUserEmails = [`p1_usera_${Date.now()}@test.local`, `p1_userb_${Date.now()}@test.local`];
    const createdUserIds = [];
    const evalMetrics = {
        agreementEval: { total: 0, passed: 0, ocrTested: false, details: [] },
        privacyEval: { total: 0, passed: 0, details: [] },
        securityChecks: { total: 0, passed: 0 }
    };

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
    console.log('BorrowBeacon Phase 1 — Evaluation, OCR, SSRF & Isolation Tests');
    console.log('==================================================================');

    try {
        // Setup isolated User A and User B via real auth routes
        const signupA = await apiReq(port, '/api/auth/signup', {
            method: 'POST',
            json: {
                firstName: 'Eval',
                lastName: 'UserA',
                email: testUserEmails[0],
                mobileNumber: '9800001101',
                age: 26,
                occupation: 'Engineer',
                password: 'StrongTestPassword!99',
                consent: true
            }
        });
        assert.strictEqual(signupA.status, 201, `Signup A failed: ${JSON.stringify(signupA.data)}`);
        const tokenA = signupA.data.token;
        const userIdA = signupA.data.user.id;
        createdUserIds.push(userIdA);

        const signupB = await apiReq(port, '/api/auth/signup', {
            method: 'POST',
            json: {
                firstName: 'Eval',
                lastName: 'UserB',
                email: testUserEmails[1],
                mobileNumber: '9800001102',
                age: 28,
                occupation: 'Analyst',
                password: 'StrongTestPassword!99',
                consent: true
            }
        });
        assert.strictEqual(signupB.status, 201);
        const tokenB = signupB.data.token;
        const userIdB = signupB.data.user.id;
        createdUserIds.push(userIdB);

        console.log('\n--- 1. Agreement Analyzer Evaluation Set (Digital PDF, Scanned OCR PDF, Risk Bands & Citations) ---');
        const agrSet = JSON.parse(
            fs.readFileSync(path.join(ROOT_DIR, 'datasets/ai_expansion/evaluation/agreement_eval_set.json'), 'utf8')
        );

        let savedAgreementId = null;
        let savedDocumentId = null;

        for (const tc of agrSet) {
            evalMetrics.agreementEval.total++;
            await check(`Agreement [${tc.id}]: ${tc.name}`, async () => {
                let res;
                if (tc.format === 'PDF_DIGITAL' || tc.format === 'PDF_SCANNED_OCR') {
                    const pdfBuf = generateSyntheticPdf({ text: tc.text, scannedImageOnly: tc.format === 'PDF_SCANNED_OCR' });
                    const fd = new FormData();
                    fd.append('document', new Blob([pdfBuf], { type: 'application/pdf' }), `${tc.id}.pdf`);
                    fd.append('title', tc.name);
                    res = await apiReq(port, '/api/agreements/analyze', { method: 'POST', token: tokenA, formData: fd });
                } else {
                    res = await apiReq(port, '/api/agreements/analyze', {
                        method: 'POST',
                        token: tokenA,
                        json: { title: tc.name, rawText: tc.text }
                    });
                }

                assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
                const d = res.data;
                assert.strictEqual(d.persisted, true);

                if (tc.id === 'AGR_EVAL_01') {
                    savedAgreementId = d.id;
                    savedDocumentId = d.documentId;
                }

                if (tc.expectedBand === 'MEDIUM_OR_HIGH') {
                    assert.ok(['MEDIUM_RISK', 'HIGH_RISK'].includes(d.riskBand), `Expected MEDIUM/HIGH, got ${d.riskBand}`);
                } else {
                    assert.strictEqual(d.riskBand, tc.expectedBand, `Expected ${tc.expectedBand}, got ${d.riskBand} (score=${d.overallRiskScore})`);
                }

                if (tc.expectedOcrUsed) {
                    assert.strictEqual(d.extractionMeta?.ocrUsed, true, 'Expected offline RapidOCR fallback on scanned image PDF');
                    evalMetrics.agreementEval.ocrTested = true;
                }

                if (Array.isArray(tc.expectedFindingCodes)) {
                    for (const code of tc.expectedFindingCodes) {
                        assert.ok(d.findings.some((f) => f.id === code), `Missing finding ${code}; got ${d.findings.map((x) => x.id).join(',')}`);
                    }
                }

                if (tc.mustVerifyCitation) {
                    const cited = d.findings.filter((f) => f.supportingText || f.pageNumber);
                    assert.ok(cited.length > 0, 'Expected page/text citations on findings');
                }

                evalMetrics.agreementEval.passed++;
                evalMetrics.agreementEval.details.push({ id: tc.id, riskScore: d.overallRiskScore, riskBand: d.riskBand, ocrUsed: d.extractionMeta?.ocrUsed });
            });
        }

        console.log('\n--- 2. Privacy Detective Evaluation Set (Disclosures, Permissions, Contradictions & Citations) ---');
        const prvSet = JSON.parse(
            fs.readFileSync(path.join(ROOT_DIR, 'datasets/ai_expansion/evaluation/privacy_eval_set.json'), 'utf8')
        );

        let savedPrivacyId = null;

        for (const tc of prvSet) {
            evalMetrics.privacyEval.total++;
            await check(`Privacy [${tc.id}]: ${tc.name}`, async () => {
                const res = await apiReq(port, '/api/privacy/analyze', {
                    method: 'POST',
                    token: tokenA,
                    json: {
                        title: tc.name,
                        policyText: tc.text,
                        declaredPermissions: tc.declaredPermissions
                    }
                });
                assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
                const d = res.data;
                if (tc.id === 'PRV_EVAL_01') savedPrivacyId = d.id;

                if (tc.expectedBand === 'MEDIUM_OR_HIGH') {
                    assert.ok(['MEDIUM_RISK', 'HIGH_RISK'].includes(d.riskBand), `Expected MEDIUM/HIGH, got ${d.riskBand}`);
                } else {
                    assert.strictEqual(d.riskBand, tc.expectedBand, `Expected ${tc.expectedBand}, got ${d.riskBand} (score=${d.overallRiskScore})`);
                }

                if (Array.isArray(tc.expectedFindingIds)) {
                    for (const fid of tc.expectedFindingIds) {
                        assert.ok(d.findings.some((f) => f.id === fid), `Missing finding ${fid}; got ${d.findings.map((x) => x.id).join(',')}`);
                    }
                }

                if (Array.isArray(tc.mustNotHaveFindings)) {
                    for (const fid of tc.mustNotHaveFindings) {
                        assert.ok(!d.findings.some((f) => f.id === fid), `False positive ${fid} triggered!`);
                    }
                }

                if (tc.expectPermissionDiscrepancy) {
                    assert.ok(d.permissionsComparison.some((p) => p.discrepancyDetected), 'Expected permission vs policy conflict');
                }

                evalMetrics.privacyEval.passed++;
                evalMetrics.privacyEval.details.push({ id: tc.id, riskScore: d.overallRiskScore, riskBand: d.riskBand });
            });
        }

        console.log('\n--- 3. Security, Upload Validation, SSRF & Cross-User Isolation Checks ---');

        const runSecCheck = async (name, fn) => {
            evalMetrics.securityChecks.total++;
            await check(name, async () => {
                await fn();
                evalMetrics.securityChecks.passed++;
            });
        };

        await runSecCheck('Reject executable PE/MZ disguised as .pdf (magic-byte check)', async () => {
            const fd = new FormData();
            fd.append('document', new Blob([Buffer.from('MZ\x90\x00ThisIsAnExecutableFile')], { type: 'application/pdf' }), 'malware.pdf');
            const res = await apiReq(port, '/api/agreements/analyze', { method: 'POST', token: tokenA, formData: fd });
            assert.strictEqual(res.status, 400);
            assert.strictEqual(res.data.error, 'UNSAFE_FILE_TYPE');
        });

        await runSecCheck('Reject corrupt malformed PDF gracefully (no crash)', async () => {
            const fd = new FormData();
            fd.append('document', new Blob([Buffer.from('%PDF-1.4\ncorrupt-broken-xref-payload')], { type: 'application/pdf' }), 'broken.pdf');
            const res = await apiReq(port, '/api/agreements/analyze', { method: 'POST', token: tokenA, formData: fd });
            assert.ok([400, 422].includes(res.status), `Expected 400/422, got ${res.status}`);
        });

        await runSecCheck('Reject SSRF URLs (localhost, 127.0.0.1, AWS/GCP metadata 169.254.169.254, file://)', async () => {
            for (const badUrl of [
                'http://127.0.0.1:3050/api/health',
                'http://localhost:3000/',
                'http://169.254.169.254/latest/meta-data/',
                'http://10.0.0.1/privacy',
                'file:///etc/passwd'
            ]) {
                const res = await apiReq(port, '/api/privacy/analyze', {
                    method: 'POST',
                    token: tokenA,
                    json: { policyUrl: badUrl }
                });
                assert.strictEqual(res.status, 400, `SSRF URL ${badUrl} was not blocked with 400 (got ${res.status})`);
            }
        });

        await runSecCheck('Block unauthenticated access to saved reports & PDF exports (HTTP 401)', async () => {
            assert.strictEqual((await apiReq(port, '/api/agreements')).status, 401);
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}`)).status, 401);
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}/report.pdf`)).status, 401);
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}/document`)).status, 401);
            assert.strictEqual((await apiReq(port, '/api/privacy')).status, 401);
            assert.strictEqual((await apiReq(port, `/api/privacy/${savedPrivacyId}/report.pdf`)).status, 401);
        });

        await runSecCheck('Block cross-user access (User B reading/downloading/deleting User A private records -> 403)', async () => {
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}`, { token: tokenB })).status, 403);
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}/report.pdf`, { token: tokenB })).status, 403);
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}/document`, { token: tokenB })).status, 403);
            assert.strictEqual((await apiReq(port, `/api/agreements/${savedAgreementId}`, { method: 'DELETE', token: tokenB })).status, 403);
            assert.strictEqual((await apiReq(port, `/api/privacy/${savedPrivacyId}`, { token: tokenB })).status, 403);
            assert.strictEqual((await apiReq(port, `/api/privacy/${savedPrivacyId}/report.pdf`, { token: tokenB })).status, 403);
            assert.strictEqual((await apiReq(port, `/api/privacy/${savedPrivacyId}`, { method: 'DELETE', token: tokenB })).status, 403);
        });

        await runSecCheck('Verify private uploaded files stay outside public/ and User A PDF export + deletion succeed cleanly', async () => {
            const docRow = await db.get('SELECT storage_relpath FROM user_documents WHERE id = ?', savedDocumentId);
            assert.ok(docRow && docRow.storage_relpath, 'Document storage path missing');
            const absPrivatePath = path.join(PRIVATE_STORAGE_ROOT, docRow.storage_relpath);
            assert.ok(fs.existsSync(absPrivatePath), 'Private file must exist in private storage');
            assert.ok(!absPrivatePath.toLowerCase().includes(`${path.sep}public${path.sep}`), 'Never store user files inside public/');

            // Download PDF reports cleanly
            const agrPdf = await apiReq(port, `/api/agreements/${savedAgreementId}/report.pdf`, { token: tokenA });
            assert.strictEqual(agrPdf.status, 200);
            assert.strictEqual(agrPdf.rawBuf.subarray(0, 5).toString('ascii'), '%PDF-');

            const prvPdf = await apiReq(port, `/api/privacy/${savedPrivacyId}/report.pdf`, { token: tokenA });
            assert.strictEqual(prvPdf.status, 200);
            assert.strictEqual(prvPdf.rawBuf.subarray(0, 5).toString('ascii'), '%PDF-');

            // Secure deletion removes private file from disk
            const delRes = await apiReq(port, `/api/agreements/${savedAgreementId}`, { method: 'DELETE', token: tokenA });
            assert.strictEqual(delRes.status, 200);
            assert.strictEqual(fs.existsSync(absPrivatePath), false, 'Physical private file must be deleted cleanly');
        });
    } finally {
        // Clean up ONLY test users/rows created by this Phase 1 test suite
        for (const uid of createdUserIds) {
            const docs = await db.all('SELECT storage_relpath FROM user_documents WHERE user_id = ?', uid).catch(() => []);
            for (const d of docs) {
                const p = path.join(PRIVATE_STORAGE_ROOT, d.storage_relpath);
                if (fs.existsSync(p)) { try { fs.unlinkSync(p); } catch {} }
            }
            const userDir = path.join(PRIVATE_STORAGE_ROOT, String(uid).replace(/[^a-zA-Z0-9_-]/g, '_'));
            if (fs.existsSync(userDir)) { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {} }

            await db.prepare('DELETE FROM user_documents WHERE user_id = ?').run(uid).catch(() => {});
            await db.prepare('DELETE FROM agreement_analyses WHERE user_id = ?').run(uid).catch(() => {});
            await db.prepare('DELETE FROM privacy_analyses WHERE user_id = ?').run(uid).catch(() => {});
            await db.prepare('DELETE FROM security_audit_logs WHERE user_id = ?').run(uid).catch(() => {});
            await db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(uid).catch(() => {});
            await db.prepare('DELETE FROM users WHERE id = ?').run(uid).catch(() => {});
        }
        fs.writeFileSync(path.join(ROOT_DIR, 'reports/phase1_evaluation_metrics.json'), JSON.stringify(evalMetrics, null, 2));
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        await new Promise((r) => server.close(r));
    }

    console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
    if (failed > 0) process.exitCode = 1;
})();

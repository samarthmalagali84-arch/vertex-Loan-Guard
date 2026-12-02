// Test all chat API endpoints
const http = require('http');

function req(method, path, body) {
    return new Promise((resolve, reject) => {
        const postBody = body ? JSON.stringify(body) : null;
        const options = {
            hostname: '127.0.0.1',
            port: 3050,
            path,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(postBody ? { 'Content-Length': Buffer.byteLength(postBody) } : {})
            }
        };
        const r = http.request(options, res => {
            let d = '';
            res.on('data', c => d += c);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(d) }); }
                catch(e) { resolve({ status: res.statusCode, body: d }); }
            });
        });
        r.on('error', reject);
        if (postBody) r.write(postBody);
        r.end();
    });
}

async function runTests() {
    console.log('=== LOANGUARD CHAT API TESTS ===\n');

    // Test 1: Health check
    console.log('1. GET /api/chat/health');
    const health = await req('GET', '/api/chat/health');
    console.log(`   Status: ${health.status}`);
    console.log(`   Response: ${JSON.stringify(health.body)}`);
    console.log(`   ${health.status === 200 ? '✓ PASS' : '✗ FAIL'}\n`);

    // Test 2: Rate limit validation (invalid input)
    console.log('2. POST /api/chat/analyze-app (invalid input)');
    const badInput = await req('POST', '/api/chat/analyze-app', { query: 'a' });
    console.log(`   Status: ${badInput.status}`);
    console.log(`   Response: ${JSON.stringify(badInput.body)}`);
    console.log(`   ${badInput.status === 400 ? '✓ PASS' : '✗ FAIL'}\n`);

    // Test 3: Lender search
    console.log('3. POST /api/chat/lender-search');
    const lenders = await req('POST', '/api/chat/lender-search', { amount: 20000 });
    console.log(`   Status: ${lenders.status}`);
    console.log(`   Found: ${lenders.body.found}, Count: ${lenders.body.count || 0}`);
    console.log(`   ${lenders.status === 200 ? '✓ PASS' : '✗ FAIL'}\n`);

    // Test 4: Scam check
    console.log('4. POST /api/chat/scam-check');
    const scam = await req('POST', '/api/chat/scam-check', {
        description: 'A loan app is threatening to contact my family if I dont pay immediately',
        harassmentReported: true
    });
    console.log(`   Status: ${scam.status}`);
    console.log(`   Immediate steps: ${(scam.body.immediateSteps || []).length}`);
    console.log(`   Reporting options: ${(scam.body.reportingOptions || []).length}`);
    console.log(`   ${scam.status === 200 && scam.body.immediateSteps ? '✓ PASS' : '✗ FAIL'}\n`);

    // Test 5: Student loan help
    console.log('5. POST /api/chat/student-loan-help');
    const student = await req('POST', '/api/chat/student-loan-help', {
        college: 'IIT Bombay', amount: 30000, purpose: 'Education'
    });
    console.log(`   Status: ${student.status}`);
    console.log(`   Status field: ${student.body.status}`);
    console.log(`   ${student.status === 200 ? '✓ PASS' : '✗ FAIL'}\n`);

    // Test 6: Analyze app (real flow — just kick off, don't wait for Gemini)
    console.log('6. POST /api/chat/analyze-app (KreditBee — checking job creation)');
    const analyze = await req('POST', '/api/chat/analyze-app', { query: 'KreditBee' });
    console.log(`   Status: ${analyze.status}`);
    console.log(`   Job ID: ${analyze.body.jobId || 'NONE'}`);
    console.log(`   ${analyze.status === 200 && analyze.body.jobId ? '✓ PASS' : '✗ FAIL'}\n`);

    if (analyze.body.jobId) {
        console.log('6b. GET /api/chat/report/:jobId (poll)');
        await new Promise(r => setTimeout(r, 2000));
        const poll = await req('GET', `/api/chat/report/${analyze.body.jobId}`);
        console.log(`   Status: ${poll.status}`);
        console.log(`   Job Status: ${poll.body.status}`);
        console.log(`   ${poll.status === 200 ? '✓ PASS' : '✗ FAIL'}\n`);
    }

    // Test 7: Invalid job ID
    console.log('7. GET /api/chat/report/invalid-uuid-12345 (security validation)');
    const badJob = await req('GET', '/api/chat/report/invalid-uuid-12345');
    console.log(`   Status: ${badJob.status}`);
    console.log(`   ${badJob.status === 400 ? '✓ PASS' : '✗ FAIL'}\n`);

    console.log('=== ALL TESTS COMPLETE ===');
}

runTests().catch(console.error);

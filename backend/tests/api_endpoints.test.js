const assert = require('assert');
const http = require('http');
const app = require('../server');

function makeRequest(options, postData) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve({
                        status: res.statusCode,
                        headers: res.headers,
                        data: body ? JSON.parse(body) : {}
                    });
                } catch {
                    resolve({
                        status: res.statusCode,
                        headers: res.headers,
                        data: body
                    });
                }
            });
        });

        req.on('error', reject);
        if (postData) {
            req.write(JSON.stringify(postData));
        }
        req.end();
    });
}

async function runApiTests() {
    console.log("==================================================================");
    console.log("⚡ TESTING LIVE BACKEND API ENDPOINTS");
    console.log("==================================================================");

    const server = http.createServer(app);
    await new Promise(resolve => server.listen(3058, resolve));

    try {
        // 1. POST /api/scans with KreditBee
        console.log("  Testing POST /api/scans (Regulated App)...");
        const scanRes = await makeRequest({
            hostname: '127.0.0.1',
            port: 3058,
            path: '/api/scans',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { appName: 'KreditBee' });

        assert.strictEqual(scanRes.status, 200, "Should return 200 OK");
        assert.ok(scanRes.data.scanId, "Should return scanId");
        assert.strictEqual(scanRes.data.verificationStatus, "VERIFIED_REGULATED_ENTITY");
        assert.ok(typeof scanRes.data.riskScore === 'number', "Should return numerical risk score");
        console.log(`    ✓ Status: ${scanRes.status}, Score: ${scanRes.data.riskScore}, Verification: ${scanRes.data.verificationStatus}`);

        const savedScanId = scanRes.data.scanId;

        // 2. GET /api/scans/:id
        console.log(`  Testing GET /api/scans/${savedScanId}...`);
        const getScanRes = await makeRequest({
            hostname: '127.0.0.1',
            port: 3058,
            path: `/api/scans/${savedScanId}`,
            method: 'GET'
        });
        assert.strictEqual(getScanRes.status, 200);
        assert.strictEqual(getScanRes.data.scan.scanId, savedScanId);
        console.log("    ✓ Retrieved scan record successfully from DB");

        // 3. GET /api/scans/history
        console.log("  Testing GET /api/scans/history...");
        const historyRes = await makeRequest({
            hostname: '127.0.0.1',
            port: 3058,
            path: '/api/scans/history?limit=5',
            method: 'GET'
        });
        assert.strictEqual(historyRes.status, 200);
        assert.ok(historyRes.data.scans.length > 0, "History should contain scans");
        console.log(`    ✓ Retrieved history (${historyRes.data.scans.length} records)`);

        // 4. POST /api/loan-analysis
        console.log("  Testing POST /api/loan-analysis...");
        const loanRes = await makeRequest({
            hostname: '127.0.0.1',
            port: 3058,
            path: '/api/loan-analysis',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { rawOfferText: "Loan Amount: Rs 50000, APR: 18%, Tenure: 12 months, Processing fee: Rs 1000" });
        assert.strictEqual(loanRes.status, 200);
        assert.strictEqual(loanRes.data.analysis.extractedTerms.principal, 50000);
        console.log("    ✓ Loan offer terms parsed & evaluated cleanly");

        // 5. GET /api/lenders/search
        console.log("  Testing GET /api/lenders/search...");
        const lenderRes = await makeRequest({
            hostname: '127.0.0.1',
            port: 3058,
            path: '/api/lenders/search?q=Krazybee',
            method: 'GET'
        });
        assert.strictEqual(lenderRes.status, 200);
        assert.ok(lenderRes.data.data.length > 0, "Should find lender records");
        console.log(`    ✓ Retrieved lender search results (${lenderRes.data.data.length} matches)`);

        console.log("==================================================================");
        console.log("ALL API ENDPOINT INTEGRATION TESTS PASSED ✓");
        console.log("==================================================================");
    } finally {
        server.close();
    }
}

if (require.main === module) {
    runApiTests().catch(err => {
        console.error(err);
        process.exit(1);
    });
}

const http = require('http');

function postScan(payload) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify(payload);
        const req = http.request({
            hostname: '127.0.0.1',
            port: 3050,
            path: '/api/scans',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body)
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch {
                    resolve({ raw: data, status: res.statusCode });
                }
            });
        });
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

async function run() {
    console.log('Testing live API on http://127.0.0.1:3050/api/scans...\n');

    const cases = [
        { name: 'KreditBee URL', body: { websiteUrl: 'https://www.kreditbee.in/' } },
        { name: 'KreditBee Name', body: { appName: 'KreditBee' } },
        { name: 'Navi Name', body: { appName: 'navi' } },
        { name: 'Predatory Name', body: { appName: 'Speed Rupee Fast Cash 7-Days' } }
    ];

    for (const c of cases) {
        console.log(`=== ${c.name} ===`);
        const res = await postScan(c.body);
        const cd = res.companyAndLenderDetails || {};
        console.log({
            appName: res.appName,
            brandName: cd.brandName,
            legalLenderName: cd.legalLenderName,
            ownerLsp: cd.ownerLsp,
            rbiStatus: cd.rbiStatus,
            appIdentityStatus: cd.appIdentityStatus,
            entityType: cd.entityType,
            riskScore: res.riskScore,
            riskBand: res.riskBand,
            recommendation: res.recommendation,
            appLogo: cd.appLogo ? (cd.appLogo.startsWith('data:') ? 'DATA_SVG' : cd.appLogo.substring(0, 50) + '...') : 'NONE'
        });
        console.log('');
    }
}

run().catch(console.error);

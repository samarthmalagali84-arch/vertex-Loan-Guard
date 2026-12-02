const http = require('http');

function post(query, forceRefresh) {
    return new Promise((resolve, reject) => {
        const req = http.request('http://localhost:3050/api/research', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, res => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => resolve(JSON.parse(data)));
        });
        req.on('error', reject);
        req.write(JSON.stringify({ query, forceRefresh: !!forceRefresh }));
        req.end();
    });
}

function poll(jobId) {
    return new Promise((resolve, reject) => {
        http.get(`http://localhost:3050/api/research/${jobId}`, res => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => resolve(JSON.parse(data)));
        }).on('error', reject);
    });
}

async function waitForJob(jobId, maxWait = 90000) {
    const start = Date.now();
    while (Date.now() - start < maxWait) {
        const job = await poll(jobId);
        if (job.status === 'completed' || job.status === 'failed') return job;
        await new Promise(r => setTimeout(r, 2000));
    }
    return { status: 'TIMEOUT' };
}

function printResult(label, job) {
    console.log(`\n=== ${label} ===`);
    console.log('STATUS:', job.status);
    if (job.error) console.log('ERROR:', job.error);
    
    if (job.result) {
        const r = job.result;
        console.log('App Name:', r.app?.name);
        console.log('App Package:', r.app?.package);
        console.log('Developer:', r.developer?.name);
        console.log('Developer Website:', r.developer?.website);
        console.log('Developer Email:', r.developer?.email);
        console.log('Rating:', r.customerExperience?.rating);
        console.log('Review Count:', r.customerExperience?.reviewCount);
        console.log('Lenders:', (r.lenders || []).map(l => l.name).join(', ') || 'None found');
        console.log('Regulatory:', r.regulatory?.status);
        console.log('Verdict:', r.userVerdict?.verdict, '|', r.userVerdict?.severity);
        console.log('Sources:', (r.sources || []).length);
        console.log('Evidence Count:', r._evidenceCount);
        console.log('Research Status:', r._researchStatus);
        console.log('Cache:', r.cacheStatus?.status);
        
        const fields = [r.app?.name, r.app?.package, r.developer?.name];
        const populated = fields.filter(f => f && f !== 'NOT_AVAILABLE').length;
        console.log(`Core fields: ${populated}/${fields.length} populated`);
    }
    
    console.log('Progress:');
    (job.progress || []).forEach(p => console.log(`  ${p.step}`));
}

async function main() {
    // Test with exact Play Store URL
    console.log('Submitting exact Play Store URL...');
    const init = await post('https://play.google.com/store/apps/details?id=com.balancehero.truebalance', true);
    console.log('Job:', init.jobId);
    const job = await waitForJob(init.jobId);
    printResult('TRUE BALANCE (Exact URL)', job);
}

main().catch(console.error);

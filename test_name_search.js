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

async function main() {
    console.log('Submitting App Name: "True Balance"...');
    const init = await post('True Balance', true);
    console.log('Job:', init.jobId);
    const job = await waitForJob(init.jobId);
    console.log('\nSTATUS:', job.status);
    console.log('Progress:');
    (job.progress || []).forEach(p => console.log(`  ${p.step}`));
}

main().catch(console.error);

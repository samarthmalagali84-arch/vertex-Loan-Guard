// trace_chat.js — Full end-to-end trace of "kreditbee" through the chat pipeline
const http = require('http');

function httpReq(method, path, body) {
    return new Promise((resolve, reject) => {
        const postBody = body ? JSON.stringify(body) : null;
        const req = http.request({
            hostname: '127.0.0.1',
            port: 3050,
            path,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(postBody ? { 'Content-Length': Buffer.byteLength(postBody) } : {})
            }
        }, res => {
            let d = '';
            res.on('data', c => d += c);
            res.on('end', () => {
                let parsed;
                try { parsed = JSON.parse(d); } catch(e) { parsed = d; }
                resolve({ status: res.statusCode, headers: res.headers, body: parsed, raw: d });
            });
        });
        req.on('error', reject);
        if (postBody) req.write(postBody);
        req.end();
    });
}

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function trace() {
    console.log('\n========================================');
    console.log('[CHAT TRACE] Input: "kreditbee"');
    console.log('========================================\n');

    // STEP 1: POST /api/chat/analyze-app
    console.log('[STEP 1] POST /api/chat/analyze-app');
    console.log('  Request body:', JSON.stringify({ query: 'kreditbee' }));
    const step1 = await httpReq('POST', '/api/chat/analyze-app', { query: 'kreditbee' });
    console.log('  HTTP Status:', step1.status);
    console.log('  Response:', JSON.stringify(step1.body, null, 2));
    
    if (step1.status !== 200 || !step1.body.jobId) {
        console.log('\n[TRACE RESULT] FAILED at Step 1 — analyze-app did not return jobId');
        return;
    }
    
    const jobId = step1.body.jobId;
    console.log('\n  ✓ jobId received:', jobId);

    // STEP 2: Poll GET /api/chat/report/:jobId until done
    console.log('\n[STEP 2] Polling GET /api/chat/report/' + jobId);
    let pollCount = 0;
    let finalPoll = null;
    
    while (pollCount < 60) {
        await sleep(2000);
        pollCount++;
        const poll = await httpReq('GET', `/api/chat/report/${jobId}`);
        console.log(`  Poll #${pollCount} — Status: ${poll.status} — job.status: ${poll.body.status}`);
        
        if (poll.body.status === 'queued' || poll.body.status === 'researching') {
            const lastProgress = (poll.body.progress || []).slice(-1)[0];
            if (lastProgress) console.log(`    Progress: ${lastProgress}`);
            continue;
        }
        
        // Not in-progress — record and break
        finalPoll = poll;
        break;
    }

    if (!finalPoll) {
        console.log('\n[TRACE RESULT] TIMEOUT — job never completed in 80 seconds');
        return;
    }

    console.log('\n[STEP 2 FINAL POLL]');
    console.log('  HTTP Status:', finalPoll.status);
    console.log('  job.status:', finalPoll.body.status);
    console.log('  job.error:', finalPoll.body.error);
    console.log('  job.report present:', !!finalPoll.body.report);
    console.log('  job.rawResult present:', !!finalPoll.body.rawResult);
    console.log('  Full response keys:', Object.keys(finalPoll.body));
    
    // STEP 3: Also directly query /api/research/:jobId to see raw job state
    console.log('\n[STEP 3] Direct poll of /api/research/' + jobId + ' (raw job state)');
    const rawJob = await httpReq('GET', `/api/research/${jobId}`);
    console.log('  HTTP Status:', rawJob.status);
    console.log('  job.status:', rawJob.body.status);
    console.log('  job.error:', rawJob.body.error);
    console.log('  job.result present:', !!rawJob.body.result);
    if (rawJob.body.result) {
        console.log('  job.result keys:', Object.keys(rawJob.body.result));
        console.log('  app.name:', rawJob.body.result.app?.name);
        console.log('  app.package:', rawJob.body.result.app?.package);
        console.log('  cacheStatus:', rawJob.body.result.cacheStatus?.status);
        console.log('  _researchStatus:', rawJob.body.result._researchStatus);
        console.log('  userVerdict:', rawJob.body.result.userVerdict?.verdict);
    }
    if (rawJob.body.progress && rawJob.body.progress.length > 0) {
        console.log('  Progress steps:');
        rawJob.body.progress.forEach(p => console.log('    -', p.step));
    }

    // STEP 4: Simulate the frontend logic
    console.log('\n[STEP 4] Simulating frontend condition check on /api/chat/report response:');
    const d = finalPoll.body;
    if (d.status === 'queued' || d.status === 'researching') {
        console.log('  → Would show: "Research in progress"');
    } else if (d.status === 'failed') {
        console.log('  → Would show: showResearchError():', d.error || d.message);
    } else if (d.status === 'completed' && d.report) {
        console.log('  → Would show: renderReport() ✓');
    } else {
        console.log('  → Would show: "Unexpected response from research engine."');
        console.log('  DIAGNOSIS: status =', d.status, '| report present =', !!d.report);
    }

    console.log('\n========================================');
    console.log('[TRACE COMPLETE]');
    console.log('========================================');
}

trace().catch(err => {
    console.error('[TRACE FATAL ERROR]', err.message);
    console.error(err.stack);
});

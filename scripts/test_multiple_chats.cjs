const http = require('http');

const API_KEY = "VERTEX-ANYTHINGLLM-MASTER-KEY-2026-SECURE";
const WORKSPACE_SLUG = "vertex_financial_safety_knowledge-26480206";

function chat(message) {
    return new Promise((resolve, reject) => {
        // Fresh sessionId per question or null so it doesn't pile up multi-turn 10k token history
        const payload = JSON.stringify({ message, mode: 'chat' });
        const req = http.request({
            hostname: '127.0.0.1',
            port: 3001,
            path: `/api/v1/workspace/${WORKSPACE_SLUG}/chat`,
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(data) });
                } catch {
                    resolve({ status: res.statusCode, raw: data });
                }
            });
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

async function test() {
    const questions = [
        "Is KreditBee RBI registered?",
        "Can loan apps access my contacts under RBI rules?",
        "Recovery agents are threatening me at 11 PM. Is this legal?",
        "ನಕಲಿ ಲೋನ್ ಆಪ್ ಎಂದರೇನು?",
        "फर्जी लोन ऐप क्या होता है?"
    ];

    for (let i = 0; i < questions.length; i++) {
        console.log(`\nQuery ${i + 1}: ${questions[i]}`);
        const start = Date.now();
        const res = await chat(questions[i]);
        const dur = ((Date.now() - start) / 1000).toFixed(1);
        console.log(`Status: ${res.status}, Time: ${dur}s, Sources: ${res.body?.sources?.length}, Error: ${res.body?.error}`);
        console.log(`Preview: ${res.body?.textResponse?.substring(0, 100)}...`);
    }
}

test().catch(console.error);

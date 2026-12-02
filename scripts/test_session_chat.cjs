const http = require('http');

const API_KEY = "VERTEX-ANYTHINGLLM-MASTER-KEY-2026-SECURE";
const WORKSPACE_SLUG = "vertex_financial_safety_knowledge-26480206";

function chat(message, sessionId) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({ message, mode: 'chat', sessionId });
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
    const sId = "test_session_" + Date.now();
    console.log("Chat 1: KreditBee...");
    const r1 = await chat("Is KreditBee RBI registered?", sId);
    console.log("Chat 1 status:", r1.status, "Error:", r1.body?.error, "Preview:", r1.body?.textResponse?.substring(0, 100));

    console.log("\nChat 2: Harassment...");
    const r2 = await chat("Recovery agents are threatening me. What to do?", sId);
    console.log("Chat 2 status:", r2.status, "Error:", r2.body?.error, "Preview:", r2.body?.textResponse?.substring(0, 100));
}

test().catch(console.error);

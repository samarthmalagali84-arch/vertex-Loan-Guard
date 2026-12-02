const http = require('http');

const API_KEY = "VERTEX-ANYTHINGLLM-MASTER-KEY-2026-SECURE";
const WORKSPACE_SLUG = "vertex_financial_safety_knowledge-26480206";

async function makeRequest(path, method = 'GET', body = null) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : null;
        const req = http.request({
            hostname: '127.0.0.1',
            port: 3001,
            path: path,
            method: method,
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json',
                ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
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
        if (payload) req.write(payload);
        req.end();
    });
}

async function run() {
    console.log("1. Checking workspaces list...");
    const wsRes = await makeRequest('/api/v1/workspaces');
    console.log("Workspaces status:", wsRes.status);
    console.log("Workspaces count:", wsRes.body?.workspaces?.length);
    if (wsRes.body?.workspaces) {
        wsRes.body.workspaces.forEach(w => console.log(` - [${w.id}] ${w.name} (slug: ${w.slug})`));
    }

    console.log("\n2. Testing live chat with workspace...");
    const chatRes = await makeRequest(`/api/v1/workspace/${WORKSPACE_SLUG}/chat`, 'POST', {
        message: "Can digital lending apps in India access borrower contacts and call logs under RBI regulations?",
        mode: "chat"
    });
    console.log("Chat status:", chatRes.status);
    console.log("Chat response:", JSON.stringify(chatRes.body, null, 2));
}

run().catch(console.error);

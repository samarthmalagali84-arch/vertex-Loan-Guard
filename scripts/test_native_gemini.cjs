const https = require('https');

const API_KEY = "AQ.Ab8RN6JZQeYAuckv3hiab8f5_VzdIl7QR2f_n0bsakA8FO6u4Q";

function callNativeGemini(model, text) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({
            contents: [{ parts: [{ text }] }]
        });

        const req = https.request({
            hostname: 'generativelanguage.googleapis.com',
            path: `/v1beta/models/${model}:generateContent?key=${API_KEY}`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload)
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(data) });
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
    const bigPrompt = "You are VERTEX AI assistant.\n\nContext:\n" + "RBI Digital Lending Directions 2022: Lenders and DLAs cannot access mobile contacts, SMS, call logs, media files under any circumstances.\n".repeat(50) + "\n\nUser Question: Can loan apps access my contacts?";

    console.log("Testing native Google Generative AI REST endpoint with 5,000+ chars...");
    for (const m of ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-2.0-flash', 'gemini-1.5-flash']) {
        const start = Date.now();
        const res = await callNativeGemini(m, bigPrompt);
        const dur = ((Date.now() - start)/1000).toFixed(2);
        console.log(`Model: ${m} -> Status: ${res.status} (${dur}s)`);
        if (res.status === 200) {
            console.log("  Success! Reply:", res.data?.candidates?.[0]?.content?.parts?.[0]?.text?.substring(0, 80));
        } else {
            console.log("  Failed:", res.data?.error?.message || res.status);
        }
    }
}

test().catch(console.error);

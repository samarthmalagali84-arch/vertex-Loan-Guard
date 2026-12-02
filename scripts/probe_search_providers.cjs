const https = require('https');
const http = require('http');

async function testFetch(url, headers = {}) {
    return new Promise((resolve) => {
        const parsed = new URL(url);
        const client = parsed.protocol === 'https:' ? https : http;
        const req = client.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                ...headers
            },
            timeout: 8000
        }, (res) => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => resolve({ status: res.statusCode, data }));
        });
        req.on('error', e => resolve({ status: 'ERROR', error: e.message }));
        req.on('timeout', () => { req.destroy(); resolve({ status: 'TIMEOUT' }); });
    });
}

(async () => {
    console.log('Testing DuckDuckGo HTML search...');
    const ddgRes = await testFetch('https://html.duckduckgo.com/html/?q=python+asyncio+event+loop+documentation');
    console.log('DuckDuckGo HTML Status:', ddgRes.status, 'Data Length:', ddgRes.data ? ddgRes.data.length : 0);

    const hasResults = ddgRes.data && ddgRes.data.includes('result__snippet');
    console.log('DuckDuckGo has results snippet:', hasResults);

    console.log('\nTesting SearXNG public JSON API...');
    const searxRes = await testFetch('https://searx.be/search?q=cybersecurity+2026&format=json');
    console.log('SearXNG Status:', searxRes.status, 'Data Length:', searxRes.data ? searxRes.data.length : 0);
    if (searxRes.status === 200) {
        try {
            const j = JSON.parse(searxRes.data);
            console.log('SearXNG results count:', j.results ? j.results.length : 0);
        } catch(e) {
            console.log('SearXNG parse error:', e.message);
        }
    }

    console.log('\nTesting DuckDuckGo Lite search...');
    const ddgLiteRes = await testFetch('https://lite.duckduckgo.com/lite/?q=reserve+bank+of+india+digital+lending');
    console.log('DuckDuckGo Lite Status:', ddgLiteRes.status, 'Data Length:', ddgLiteRes.data ? ddgLiteRes.data.length : 0);
    const hasLiteResults = ddgLiteRes.data && ddgLiteRes.data.includes('result-link');
    console.log('DuckDuckGo Lite has results:', hasLiteResults);
})();

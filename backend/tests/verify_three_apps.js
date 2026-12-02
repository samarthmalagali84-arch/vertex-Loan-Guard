const http = require('http');
const express = require('express');
const cors = require('cors');

const db = require('../database/database');
const seedRbiDla = require('../database/seed_rbi_dla');
const analyzeRoutes = require('../routes/analyzeRoutes');
const trustRoutes = require('../routes/trustRoutes');
const lenderRoutes = require('../routes/lenderRoutes');
const reportRoutes = require('../routes/reportRoutes');

const app = express();
app.use(cors());
app.use(express.json());

seedRbiDla(db);
app.use('/api/analyze', analyzeRoutes);
app.use('/api/trust', trustRoutes);
app.use('/api/lenders', lenderRoutes);
app.use('/api/reports', reportRoutes);

function postAnalyze(server, payload) {
    return new Promise((resolve, reject) => {
        const port = server.address().port;
        const options = {
            hostname: '127.0.0.1',
            port: port,
            path: '/api/analyze',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        };
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve(JSON.parse(data)));
        });
        req.on('error', reject);
        req.write(JSON.stringify(payload));
        req.end();
    });
}

async function run() {
    const server = http.createServer(app);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

    try {
        console.log("=== 1. LISTED APP (com.gemsahay.perfios / 121 Finance) ===");
        const res1 = await postAnalyze(server, {
            packageName: 'com.gemsahay.perfios',
            appName: 'GeMSahay',
            forceRefresh: true
        });
        console.log(JSON.stringify(res1, null, 2));

        console.log("\n=== 2. AMBIGUOUS MATCH (Claimed NBFC association unverified) ===");
        const res2 = await postAnalyze(server, {
            packageName: 'com.unverified.thirdparty.agent',
            appName: 'Speedy Rupee Partner',
            claimedLender: 'Krazybee Services Private Limited',
            forceRefresh: true
        });
        console.log(JSON.stringify(res2, null, 2));

        console.log("\n=== 3. UNKNOWN APP (Completely unindexed / no store data) ===");
        const res3 = await postAnalyze(server, {
            packageName: 'com.unknown.randomapp.xyz',
            appName: 'Random Unregistered Cash',
            forceRefresh: true
        });
        console.log(JSON.stringify(res3, null, 2));

    } finally {
        server.close();
    }
}

run().catch(console.error);

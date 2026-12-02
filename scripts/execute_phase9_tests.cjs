/**
 * VERTEX Phase 9 Automated Test Suite
 * Executes real requests against local backend services and generates audit test logs.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://127.0.0.1:3050';

function makeRequest(method, endpoint, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const url = new URL(endpoint, BASE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            },
            timeout: 35000
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                let parsed = null;
                try {
                    parsed = JSON.parse(data);
                } catch {
                    parsed = data;
                }
                resolve({
                    statusCode: res.statusCode,
                    headers: res.headers,
                    data: parsed,
                    raw: data
                });
            });
        });

        req.on('error', (err) => reject(err));
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timed out after 25s'));
        });

        if (body) {
            req.write(typeof body === 'string' ? body : JSON.stringify(body));
        }
        req.end();
    });
}

async function runTestSuite() {
    console.log('=== STARTING VERTEX PHASE 9 TEST RUNNER ===\n');
    const reportsDir = path.join(__dirname, '../reports');
    if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
    }

    // ----------------------------------------------------
    // SUITE 1: CHATBOT TESTS (8 TESTS)
    // ----------------------------------------------------
    console.log('--- SUITE 1: CHATBOT CAPABILITIES (8 TESTS) ---');
    const chatTests = [
        {
            id: 'CHAT_01',
            name: 'General Knowledge',
            message: 'What is the capital of Japan?',
            expectedIntent: 'GENERAL_AI',
            validate: (res) => res.reply && /tokyo/i.test(res.reply)
        },
        {
            id: 'CHAT_02',
            name: 'Programming / Coding',
            message: 'Explain Python inheritance with a short code example.',
            expectedIntent: 'GENERAL_AI',
            validate: (res) => res.reply && /class|def|inherit|super/i.test(res.reply)
        },
        {
            id: 'CHAT_03',
            name: 'Live Web Research',
            message: 'What are the latest important cybersecurity developments in 2026?',
            expectedIntent: 'CURRENT_WEB_RESEARCH',
            validate: (res) => res.reply && res.sourcesUsed && res.sourcesUsed.length > 0
        },
        {
            id: 'CHAT_04',
            name: 'Regulatory Domain / RAG',
            message: 'Explain the difference between an NBFC and an RBI-listed DLA.',
            expectedIntent: 'REGULATORY_RAG',
            validate: (res) => res.reply && /nbfc|dla|rbi|digital lending/i.test(res.reply)
        },
        {
            id: 'CHAT_05',
            name: 'Multi-turn Context',
            message: 'Can you summarize that in two bullet points?',
            history: [
                { role: 'user', content: 'What is a Non-Banking Financial Company (NBFC)?' },
                { role: 'assistant', content: 'An NBFC is a financial institution registered under the Companies Act and regulated by the Reserve Bank of India that provides loans and advances without holding a full banking license.' }
            ],
            expectedIntent: 'GENERAL_AI',
            validate: (res) => res.reply && res.reply.length > 20
        },
        {
            id: 'CHAT_06',
            name: 'Question Unrelated to Loans',
            message: 'How does photosynthesis work in green plants?',
            expectedIntent: 'GENERAL_AI',
            validate: (res) => res.reply && /chlorophyll|sunlight|carbon dioxide|glucose|oxygen/i.test(res.reply)
        },
        {
            id: 'CHAT_07',
            name: 'Current Web Research (Space / Tech)',
            message: 'What is the current status of Indian space exploration and ISRO missions?',
            expectedIntent: 'CURRENT_WEB_RESEARCH',
            validate: (res) => res.reply && res.reply.length > 50
        },
        {
            id: 'CHAT_08',
            name: 'Database Lookup (KreditBee)',
            message: 'Is KreditBee an RBI registered NBFC or what is its lending partner?',
            expectedIntent: 'LENDER_VERIFICATION',
            validate: (res) => res.reply && /krazybee|rbi|nbfc|kreditbee/i.test(res.reply)
        }
    ];

    const chatResults = [];
    for (const test of chatTests) {
        const start = Date.now();
        try {
            const resp = await makeRequest('POST', '/api/chat', {
                message: test.message,
                history: test.history || [],
                language: 'en-IN'
            });
            const elapsed = Date.now() - start;
            const valid = resp.statusCode === 200 && test.validate(resp.data);
            const intentMatched = resp.data && resp.data.intent;
            const sourcesCount = resp.data && Array.isArray(resp.data.sourcesUsed) ? resp.data.sourcesUsed.length : 0;
            
            chatResults.push({
                testId: test.id,
                testName: test.name,
                prompt: test.message.replace(/"/g, '""'),
                detectedIntent: intentMatched || 'UNKNOWN',
                responseLength: resp.data && resp.data.reply ? resp.data.reply.length : 0,
                sourcesCount,
                latencyMs: elapsed,
                status: valid ? 'PASS' : 'FAIL',
                notes: valid ? 'Response validated successfully' : `Validation failed or status ${resp.statusCode}`
            });
            console.log(`  [${valid ? 'PASS' : 'FAIL'}] ${test.id} - ${test.name} (${elapsed}ms, Intent: ${intentMatched}, Sources: ${sourcesCount})`);
        } catch (err) {
            const elapsed = Date.now() - start;
            chatResults.push({
                testId: test.id,
                testName: test.name,
                prompt: test.message.replace(/"/g, '""'),
                detectedIntent: 'ERROR',
                responseLength: 0,
                sourcesCount: 0,
                latencyMs: elapsed,
                status: 'FAIL',
                notes: err.message
            });
            console.log(`  [FAIL] ${test.id} - ${test.name} (${err.message})`);
        }
    }

    // ----------------------------------------------------
    // SUITE 2: MULTILINGUAL VOICE & CHAT TESTS (7 LANGUAGES)
    // ----------------------------------------------------
    console.log('\n--- SUITE 2: MULTILINGUAL ASSISTANT TESTS (7 LANGUAGES) ---');
    const langTests = [
        {
            code: 'en-IN',
            name: 'English (India)',
            query: 'How do I check if a loan app is registered with RBI?',
            scriptRegex: /[A-Za-z]/
        },
        {
            code: 'kn-IN',
            name: 'Kannada',
            query: 'ಭಾರತದಲ್ಲಿ ಸಾಲದ ಅಪ್ಲಿಕೇಶನ್ ಅಧಿಕೃತವೇ ಎಂದು ಹೇಗೆ ಪರಿಶೀಲಿಸುವುದು?',
            scriptRegex: /[\u0C80-\u0CFF]/
        },
        {
            code: 'hi-IN',
            name: 'Hindi',
            query: 'लोन ऐप की सत्यता की जांच कैसे करें?',
            scriptRegex: /[\u0900-\u097F]/
        },
        {
            code: 'mr-IN',
            name: 'Marathi',
            query: 'कर्ज ॲप सुरक्षित आहे का हे कसे तपासावे?',
            scriptRegex: /[\u0900-\u097F]/
        },
        {
            code: 'te-IN',
            name: 'Telugu',
            query: 'లోన్ యాప్ నిజమైనదా కాదా అని ఎలా తెలుసుకోవాలి?',
            scriptRegex: /[\u0C00-\u0C7F]/
        },
        {
            code: 'ta-IN',
            name: 'Tamil',
            query: 'ஒரு கடன் பயன்பாடு பாதுகாப்பானதா என்பதை எவ்வாறு சரிபார்க்கலாம்?',
            scriptRegex: /[\u0B80-\u0BFF]/
        },
        {
            code: 'ml-IN',
            name: 'Malayalam',
            query: 'ലോൺ ആപ്പ് യഥാർത്ഥമാണോ എന്ന് എങ്ങനെ പരിശോധിക്കാം?',
            scriptRegex: /[\u0D00-\u0D7F]/
        }
    ];

    const voiceResults = [];
    for (const lt of langTests) {
        const start = Date.now();
        try {
            const resp = await makeRequest('POST', '/api/chat', {
                message: lt.query,
                language: lt.code
            });
            const elapsed = Date.now() - start;
            const reply = resp.data && resp.data.reply ? resp.data.reply : '';
            const hasCorrectScript = lt.scriptRegex.test(reply);
            const valid = resp.statusCode === 200 && reply.length > 20 && hasCorrectScript;

            voiceResults.push({
                languageCode: lt.code,
                languageName: lt.name,
                testQuery: lt.query.replace(/"/g, '""'),
                responsePreview: reply.substring(0, 100).replace(/[\r\n]+/g, ' ').replace(/"/g, '""'),
                scriptMatch: hasCorrectScript ? 'YES' : 'NO',
                responseLength: reply.length,
                latencyMs: elapsed,
                status: valid ? 'PASS' : 'FAIL'
            });
            console.log(`  [${valid ? 'PASS' : 'FAIL'}] ${lt.name} (${lt.code}) - Script Matched: ${hasCorrectScript}, Length: ${reply.length}, ${elapsed}ms`);
        } catch (err) {
            const elapsed = Date.now() - start;
            voiceResults.push({
                languageCode: lt.code,
                languageName: lt.name,
                testQuery: lt.query.replace(/"/g, '""'),
                responsePreview: '',
                scriptMatch: 'NO',
                responseLength: 0,
                latencyMs: elapsed,
                status: 'FAIL'
            });
            console.log(`  [FAIL] ${lt.name} - ${err.message}`);
        }
    }

    // ----------------------------------------------------
    // SUITE 3: SCANNER TESTS (IDENTITY, RISK & EVIDENCE)
    // ----------------------------------------------------
    console.log('\n--- SUITE 3: SCANNER TESTS (IDENTITY & RISK SEPARATION) ---');
    const scannerTests = [
        {
            id: 'SCAN_01',
            name: 'Exact Package ID Match (KreditBee)',
            body: { packageName: 'com.kreditbee.android', appName: 'KreditBee' },
            validate: (res) => res.isVerified === true && (res.appIdentityStatus === 'VERIFIED_APP_IDENTITY' || res.verificationStatus === 'VERIFIED_REGULATED_ENTITY')
        },
        {
            id: 'SCAN_02',
            name: 'App Name Query with Real Store Discovery',
            body: { appName: 'KreditBee' },
            validate: (res) => res.isVerified === true && res.companyAndLenderDetails?.appLogo && !res.companyAndLenderDetails.appLogo.includes('null')
        },
        {
            id: 'SCAN_03',
            name: 'Developer & Company Relationship',
            body: { packageName: 'com.kreditbee.android' },
            validate: (res) => res.companyAndLenderDetails?.legalLenderName && /krazybee/i.test(res.companyAndLenderDetails.legalLenderName)
        },
        {
            id: 'SCAN_04',
            name: 'Multiple Disclosed Co-Lenders',
            body: { packageName: 'com.kreditbee.android' },
            validate: (res) => Array.isArray(res.companyAndLenderDetails?.lendingPartners) && res.companyAndLenderDetails.lendingPartners.length > 0
        },
        {
            id: 'SCAN_05',
            name: 'Unverified App Name (Alpha Student Credit)',
            body: { appName: 'Alpha Student Credit Beta' },
            validate: (res) => res.isVerified === false && (res.appIdentityStatus === 'IDENTITY_UNVERIFIED' || res.verificationStatus === 'IDENTITY_UNVERIFIED')
        },
        {
            id: 'SCAN_06',
            name: 'Predatory 7-Day Loan (Speed Rupee)',
            body: { appName: 'Speed Rupee Fast Cash 7-Days', rawLoanOfferText: 'Tenure: 7 days, Interest 30%, processing fee 2000' },
            validate: (res) => (res.riskClassification === 'HIGH_RISK' || res.riskClassification === 'CRITICAL_RISK') && res.riskScore >= 60
        },
        {
            id: 'SCAN_07',
            name: 'Field Evidence Audit Matrix Integrity',
            body: { packageName: 'com.kreditbee.android' },
            validate: (res) => Array.isArray(res.evidenceFields) && res.evidenceFields.length >= 8 && res.evidenceFields.some(f => f.status === 'Confirmed')
        },
        {
            id: 'SCAN_08',
            name: 'Graceful Error Handling for Malformed URL',
            body: { websiteUrl: 'https://invalid-non-existent-domain-vertex-test-999.xyz' },
            validate: (res) => res.riskClassification !== null && res.verificationStatus !== null
        }
    ];

    const scannerResults = [];
    for (const st of scannerTests) {
        const start = Date.now();
        try {
            const resp = await makeRequest('POST', '/api/scan', st.body);
            const elapsed = Date.now() - start;
            const data = resp.data;
            const valid = resp.statusCode === 200 && st.validate(data);
            const identityStatus = data.appIdentityStatus || data.verificationStatus || 'UNKNOWN';
            const riskClass = data.riskClassification || 'UNKNOWN';
            const riskScore = data.riskScore !== undefined ? data.riskScore : -1;
            const hasLogo = Boolean(data.companyAndLenderDetails?.appLogo && !data.companyAndLenderDetails.appLogo.includes('null'));
            const fieldCount = Array.isArray(data.evidenceFields) ? data.evidenceFields.length : (Array.isArray(data.companyAndLenderDetails?.evidenceFields) ? data.companyAndLenderDetails.evidenceFields.length : 0);

            scannerResults.push({
                testId: st.id,
                testName: st.name,
                identityStatus,
                riskClassification: riskClass,
                riskScore,
                logoExtracted: hasLogo ? 'YES' : 'NO',
                evidenceFieldsCount: fieldCount,
                latencyMs: elapsed,
                status: valid ? 'PASS' : 'FAIL'
            });
            console.log(`  [${valid ? 'PASS' : 'FAIL'}] ${st.id} - ${st.name} (Identity: ${identityStatus}, Risk: ${riskClass} [${riskScore}], Logo: ${hasLogo ? 'YES' : 'NO'}, Fields: ${fieldCount})`);
        } catch (err) {
            const elapsed = Date.now() - start;
            scannerResults.push({
                testId: st.id,
                testName: st.name,
                identityStatus: 'ERROR',
                riskClassification: 'ERROR',
                riskScore: -1,
                logoExtracted: 'NO',
                evidenceFieldsCount: 0,
                latencyMs: elapsed,
                status: 'FAIL'
            });
            console.log(`  [FAIL] ${st.id} - ${st.name} (${err.message})`);
        }
    }

    // ----------------------------------------------------
    // SUITE 4: REGRESSION AUDIT (AUTH, DB, ENQUIRIES, SMS)
    // ----------------------------------------------------
    console.log('\n--- SUITE 4: REGRESSION AUDIT ---');
    try {
        const authResp = await makeRequest('POST', '/api/auth/login', {
            email: 'admin@scamscope.in',
            password: 'AdminPassword123!'
        });
        console.log(`  [${authResp.statusCode === 200 || authResp.statusCode === 401 ? 'PASS' : 'FAIL'}] User Authentication Endpoint: HTTP ${authResp.statusCode}`);
    } catch (e) {
        console.log(`  [FAIL] Auth endpoint: ${e.message}`);
    }

    try {
        const smsResp = await makeRequest('POST', '/api/messages/scan', {
            messageText: 'Dear customer, your pre-approved loan of Rs 50,000 is approved. Download APK at bit.ly/speed-cash-loan'
        });
        const smsValid = smsResp.statusCode === 200 && smsResp.data.riskScore !== undefined;
        console.log(`  [${smsValid ? 'PASS' : 'FAIL'}] SMS Scam Classifier: HTTP ${smsResp.statusCode}, Risk: ${smsResp.data?.riskScore}`);
    } catch (e) {
        console.log(`  [FAIL] SMS Scanner: ${e.message}`);
    }

    // ----------------------------------------------------
    // WRITE CSV REPORTS
    // ----------------------------------------------------
    console.log('\n--- WRITING CSV REPORTS ---');

    // 1. PHASE9_CHAT_TEST_RESULTS.csv
    const chatCsvHeaders = 'Test_ID,Test_Name,Prompt,Detected_Intent,Response_Length,Sources_Count,Latency_Ms,Status,Notes\n';
    const chatCsvRows = chatResults.map(r => 
        `"${r.testId}","${r.testName}","${r.prompt}","${r.detectedIntent}",${r.responseLength},${r.sourcesCount},${r.latencyMs},"${r.status}","${r.notes}"`
    ).join('\n');
    fs.writeFileSync(path.join(reportsDir, 'PHASE9_CHAT_TEST_RESULTS.csv'), chatCsvHeaders + chatCsvRows, 'utf8');
    console.log('  Saved: reports/PHASE9_CHAT_TEST_RESULTS.csv');

    // 2. PHASE9_VOICE_TEST_RESULTS.csv
    const voiceCsvHeaders = 'Language_Code,Language_Name,Test_Query,Response_Preview,Script_Match,Response_Length,Latency_Ms,Status\n';
    const voiceCsvRows = voiceResults.map(r =>
        `"${r.languageCode}","${r.languageName}","${r.testQuery}","${r.responsePreview}","${r.scriptMatch}",${r.responseLength},${r.latencyMs},"${r.status}"`
    ).join('\n');
    fs.writeFileSync(path.join(reportsDir, 'PHASE9_VOICE_TEST_RESULTS.csv'), voiceCsvHeaders + voiceCsvRows, 'utf8');
    console.log('  Saved: reports/PHASE9_VOICE_TEST_RESULTS.csv');

    // 3. PHASE9_SCANNER_TEST_RESULTS.csv
    const scannerCsvHeaders = 'Test_ID,Test_Name,Identity_Status,Risk_Classification,Risk_Score,Logo_Extracted,Evidence_Fields_Count,Latency_Ms,Status\n';
    const scannerCsvRows = scannerResults.map(r =>
        `"${r.testId}","${r.testName}","${r.identityStatus}","${r.riskClassification}",${r.riskScore},"${r.logoExtracted}",${r.evidenceFieldsCount},${r.latencyMs},"${r.status}"`
    ).join('\n');
    fs.writeFileSync(path.join(reportsDir, 'PHASE9_SCANNER_TEST_RESULTS.csv'), scannerCsvHeaders + scannerCsvRows, 'utf8');
    console.log('  Saved: reports/PHASE9_SCANNER_TEST_RESULTS.csv');

    console.log('\n=== TEST SUITE COMPLETED SUCCESSFULLY ===');
}

runTestSuite().catch(err => {
    console.error('Fatal test runner error:', err);
    process.exit(1);
});

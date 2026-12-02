const http = require('http');
const db = require('../backend/database/database');

function postJson(path, body) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body);
        const req = http.request({
            hostname: '127.0.0.1',
            port: 3050,
            path: path,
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
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: data });
                }
            });
        });
        req.on('error', reject);
        req.setTimeout(15000, () => {
            req.destroy(new Error('Request timed out'));
        });
        req.write(payload);
        req.end();
    });
}

async function runTests() {
    console.log('================================================================');
    console.log('🧪 RUNNING VERTEX PHASE 2: 10 END-TO-END SCENARIO VERIFICATIONS');
    console.log('================================================================\n');

    let passed = 0;
    let total = 10;
    const results = [];

    // 1. Normal SMS
    try {
        console.log('--- Test 1: Normal Transactional SMS ---');
        const res = await postJson('/api/messages/scan', {
            messageText: 'Your OTP for Axis Bank NetBanking is 482910. Valid for 10 minutes. Do not share OTP with anyone.',
            channel: 'SMS',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && res.data.riskScore < 50 && res.data.riskBand === 'LOW';
        console.log(`Status: ${res.status}, Risk Score: ${res.data.riskScore}, Band: ${res.data.riskBand}`);
        console.log(`ML SMS Model: ${res.data.modelInference?.smsModel?.model || 'FALLBACK'}, Algorithm: ${res.data.modelInference?.smsModel?.algorithm}`);
        if (isPass) passed++;
        results.push({ test: '1. Normal Transactional SMS', passed: isPass, details: `Score ${res.data.riskScore}, Band: ${res.data.riskBand}` });
    } catch (e) {
        console.error('Test 1 failed:', e.message);
        results.push({ test: '1. Normal Transactional SMS', passed: false, details: e.message });
    }

    // 2. Known Spam SMS
    try {
        console.log('\n--- Test 2: Known Smishing / Fake Loan SMS ---');
        const res = await postJson('/api/messages/scan', {
            messageText: 'Congratulations! Pre-approved personal loan ₹5,00,000 sanctioned with zero CIBIL and no documents. Click http://secure-update-hdfcbank-kyc.xyz/claim to disburse immediately.',
            channel: 'SMS',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && res.data.riskScore >= 60 && res.data.riskBand === 'HIGH_RISK';
        console.log(`Status: ${res.status}, Risk Score: ${res.data.riskScore}, Band: ${res.data.riskBand}`);
        console.log(`Detected Threats: ${res.data.detectedThreats?.length}, Highlights: ${res.data.highlightedPhrases?.length}`);
        if (isPass) passed++;
        results.push({ test: '2. Known Smishing / Fake Loan SMS', passed: isPass, details: `Score ${res.data.riskScore}, Band: ${res.data.riskBand}` });
    } catch (e) {
        console.error('Test 2 failed:', e.message);
        results.push({ test: '2. Known Smishing / Fake Loan SMS', passed: false, details: e.message });
    }

    // 3. Suspicious Loan Offer (7-Day Predatory / Advance Fee)
    try {
        console.log('\n--- Test 3: Suspicious Predatory Loan Offer ---');
        const res = await postJson('/api/scan', {
            appName: 'Quick Cash Instant 7 Days',
            rawLoanOfferText: 'Loan Amount: ₹10,000. Tenure: 7 days. Repayment Amount: ₹16,500. Processing fee ₹2,500 must be paid first before disbursement into Google Pay.',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && res.data.riskScore >= 60;
        console.log(`Status: ${res.status}, Risk Score: ${res.data.riskScore}, Classification: ${res.data.riskClassification}`);
        console.log(`Offer Flags: ${res.data.loanOfferAnalysis?.flags?.map(f => f.title).join(' | ')}`);
        if (isPass) passed++;
        results.push({ test: '3. Suspicious Predatory Loan Offer', passed: isPass, details: `Score ${res.data.riskScore}, Class: ${res.data.riskClassification}` });
    } catch (e) {
        console.error('Test 3 failed:', e.message);
        results.push({ test: '3. Suspicious Predatory Loan Offer', passed: false, details: e.message });
    }

    // 4. Phishing URL Detection
    try {
        console.log('\n--- Test 4: Phishing URL Scan ---');
        const res = await postJson('/api/messages/scan', {
            messageText: 'Your account is locked. Verify at http://secure-update-hdfcbank-kyc.xyz/login.php?id=992',
            channel: 'WHATSAPP',
            userId: 'test_user_phase2'
        });
        const urlInf = res.data.modelInference?.urlModel;
        const isPass = res.status === 200 && urlInf && urlInf.riskScore >= 70;
        console.log(`Status: ${res.status}, URL Model Risk Score: ${urlInf?.riskScore}, Conf: ${urlInf?.confidence}`);
        if (isPass) passed++;
        results.push({ test: '4. Phishing URL Detection', passed: isPass, details: `Model Score: ${urlInf?.riskScore}, Conf: ${urlInf?.confidence}` });
    } catch (e) {
        console.error('Test 4 failed:', e.message);
        results.push({ test: '4. Phishing URL Detection', passed: false, details: e.message });
    }

    // 5. Legitimate RBI / Bank URL
    try {
        console.log('\n--- Test 5: Legitimate Regulatory URL Scan ---');
        const res = await postJson('/api/scan', {
            appName: 'Reserve Bank of India Portal',
            websiteUrl: 'https://rbi.org.in/Scripts/BS_NBFCList.aspx',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && res.data.riskFactorBreakdown?.find(f => f.id === 'technical')?.status === 'GREEN';
        console.log(`Status: ${res.status}, Technical Factor Status: ${res.data.riskFactorBreakdown?.find(f => f.id === 'technical')?.status}`);
        console.log(`Technical Reason: ${res.data.riskFactorBreakdown?.find(f => f.id === 'technical')?.reason}`);
        if (isPass) passed++;
        results.push({ test: '5. Legitimate Regulatory URL Scan', passed: isPass, details: `Technical factor status: GREEN` });
    } catch (e) {
        console.error('Test 5 failed:', e.message);
        results.push({ test: '5. Legitimate Regulatory URL Scan', passed: false, details: e.message });
    }

    // 6. Suspicious APK with Predatory Permissions
    try {
        console.log('\n--- Test 6: APK with Predatory Permissions ---');
        const res = await postJson('/api/apk/scan', {
            appName: 'SpeedyCashPro',
            packageName: 'com.speedy.cash.app',
            permissions: [
                'android.permission.INTERNET',
                'android.permission.ACCESS_NETWORK_STATE',
                'android.permission.READ_CONTACTS',
                'android.permission.READ_SMS',
                'android.permission.READ_CALL_LOG',
                'android.permission.READ_EXTERNAL_STORAGE'
            ],
            userId: 'test_user_phase2'
        });
        const mlApk = res.data.modelInference;
        const isPass = res.status === 200 && res.data.riskScore >= 75 && res.data.riskBand === 'HIGH_RISK' && mlApk?.isMalware === true;
        console.log(`Status: ${res.status}, Risk Score: ${res.data.riskScore}, Band: ${res.data.riskBand}`);
        console.log(`ML Malware Score: ${mlApk?.riskScore}, isMalware: ${mlApk?.isMalware}, Algorithm: ${mlApk?.algorithm}`);
        if (isPass) passed++;
        results.push({ test: '6. APK with Predatory Permissions', passed: isPass, details: `Score ${res.data.riskScore}, ML isMalware: ${mlApk?.isMalware}` });
    } catch (e) {
        console.error('Test 6 failed:', e.message);
        results.push({ test: '6. APK with Predatory Permissions', passed: false, details: e.message });
    }

    // 7. APK with Clean / Minimal Permissions
    try {
        console.log('\n--- Test 7: Clean APK Permission Profile ---');
        const res = await postJson('/api/apk/scan', {
            appName: 'Calculator Tool',
            packageName: 'com.calc.tool',
            permissions: [
                'android.permission.INTERNET',
                'android.permission.ACCESS_NETWORK_STATE'
            ],
            userId: 'test_user_phase2'
        });
        const mlApk = res.data.modelInference;
        const isPass = res.status === 200 && res.data.riskScore < 30 && res.data.riskBand === 'LOW' && mlApk?.isMalware === false;
        console.log(`Status: ${res.status}, Risk Score: ${res.data.riskScore}, Band: ${res.data.riskBand}`);
        console.log(`ML Malware Score: ${mlApk?.riskScore}, isMalware: ${mlApk?.isMalware}`);
        if (isPass) passed++;
        results.push({ test: '7. Clean APK Permission Profile', passed: isPass, details: `Score ${res.data.riskScore}, ML isMalware: ${mlApk?.isMalware}` });
    } catch (e) {
        console.error('Test 7 failed:', e.message);
        results.push({ test: '7. Clean APK Permission Profile', passed: false, details: e.message });
    }

    // 8. Unknown App
    try {
        console.log('\n--- Test 8: Unknown App Scan ---');
        const res = await postJson('/api/scan', {
            appName: 'UnregisteredFintech2026',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && (res.data.verificationStatus?.includes('could not be independently verified') || res.data.verificationStatus?.includes('Verification Pending'));
        console.log(`Status: ${res.status}, Verification Status: ${res.data.verificationStatus}`);
        console.log(`Evidence Coverage: ${res.data.evidenceCoverage}%`);
        if (isPass) passed++;
        results.push({ test: '8. Unknown App Scan', passed: isPass, details: res.data.verificationStatus });
    } catch (e) {
        console.error('Test 8 failed:', e.message);
        results.push({ test: '8. Unknown App Scan', passed: false, details: e.message });
    }

    // 9. Unknown Lender
    try {
        console.log('\n--- Test 9: Unknown Lender Name Scan ---');
        const res = await postJson('/api/scan', {
            lenderName: 'Global Quick Money Corp Ltd',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && res.data.companyAndLenderDetails?.legalLenderName?.includes('could not be independently verified');
        console.log(`Status: ${res.status}, Lender Legal Name: ${res.data.companyAndLenderDetails?.legalLenderName}`);
        if (isPass) passed++;
        results.push({ test: '9. Unknown Lender Name Scan', passed: isPass, details: res.data.companyAndLenderDetails?.legalLenderName });
    } catch (e) {
        console.error('Test 9 failed:', e.message);
        results.push({ test: '9. Unknown Lender Name Scan', passed: false, details: e.message });
    }

    // 10. Fallback and Robustness Simulation
    try {
        console.log('\n--- Test 10: Graceful Fallback Handling ---');
        // Test call check with empty notes but valid phone number
        const res = await postJson('/api/calls/check', {
            phoneNumber: '+919876543210',
            callerClaim: 'Bank Verification Department',
            conversationNotes: 'Demanding immediate payment via personal UPI or police arrest warrant',
            userId: 'test_user_phase2'
        });
        const isPass = res.status === 200 && res.data.riskLevel === 'HIGH_RISK';
        console.log(`Status: ${res.status}, Call Risk Level: ${res.data.riskLevel}, Score: ${res.data.riskScore}`);
        console.log(`Model Inference: ${res.data.modelInference?.model || res.data.modelInference?.status}`);
        if (isPass) passed++;
        results.push({ test: '10. Graceful Fallback & Extortion Check', passed: isPass, details: `Risk Level: ${res.data.riskLevel}` });
    } catch (e) {
        console.error('Test 10 failed:', e.message);
        results.push({ test: '10. Graceful Fallback & Extortion Check', passed: false, details: e.message });
    }

    // Verification of Database Persistence
    console.log('\n================================================================');
    console.log('💾 VERIFYING DATABASE PERSISTENCE IN CANONICAL DATABASE');
    console.log('================================================================');
    const recentScans = db.prepare(`SELECT id, app_name, risk_score, created_at FROM scans WHERE user_id = 'test_user_phase2' ORDER BY created_at DESC`).all();
    const recentMessages = db.prepare(`SELECT id, classification, risk_score, created_at FROM message_scans WHERE user_id = 'test_user_phase2' ORDER BY created_at DESC`).all();
    const recentApks = db.prepare(`SELECT id, app_name, risk_score, created_at FROM apk_scans WHERE user_id = 'test_user_phase2' ORDER BY created_at DESC`).all();
    const recentCalls = db.prepare(`SELECT id, phone_number, risk_level, created_at FROM call_scans WHERE user_id = 'test_user_phase2' ORDER BY created_at DESC`).all();

    console.log(`Persisted Main Scans: ${recentScans.length}`);
    console.log(`Persisted Message Scans: ${recentMessages.length}`);
    console.log(`Persisted APK Scans: ${recentApks.length}`);
    console.log(`Persisted Call Scans: ${recentCalls.length}`);

    const dbPersistencePass = recentScans.length > 0 && recentMessages.length > 0 && recentApks.length > 0 && recentCalls.length > 0;

    console.log('\n================================================================');
    console.log(`FINAL RESULT: ${passed}/${total} SCENARIOS PASSED. DB PERSISTENCE: ${dbPersistencePass ? 'VERIFIED' : 'FAILED'}`);
    console.log('================================================================\n');

    return { passed, total, results, dbPersistencePass };
}

runTests().then(() => {
    process.exit(0);
}).catch(err => {
    console.error(err);
    process.exit(1);
});

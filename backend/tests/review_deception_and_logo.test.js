/**
 * BorrowBeacon — Regression Suite for App Logo Proxy, Verified DLA App Identity,
 * and Good-Rating Scam Detection (KYC Data-Harvesting & High-Cost Traps)
 */

const assert = require('assert');
const http = require('http');
const app = require('../server');
const db = require('../database/database');
const { analyzeLoanOffer } = require('../services/loanOfferAnalyser');
const { analyzeStoreDeception } = require('../services/reviewDeceptionAnalyzer');
const { assessLoanApplication } = require('../services/lenderVerificationEngine');

async function httpGet(server, path) {
    return new Promise((resolve, reject) => {
        const port = server.address().port;
        http.get(`http://127.0.0.1:${port}${path}`, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
                resolve({
                    status: res.statusCode,
                    headers: res.headers,
                    body: Buffer.concat(chunks)
                });
            });
        }).on('error', reject);
    });
}

(async () => {
    await db.initialize();
    let passed = 0;
    let failed = 0;

    async function check(name, fn) {
        try {
            await fn();
            console.log(`  [PASS] ${name}`);
            passed++;
        } catch (err) {
            console.error(`  [FAIL] ${name}: ${err.message}`);
            failed++;
        }
    }

    console.log('==================================================================');
    console.log('BorrowBeacon — Deception Detection & Logo/Identity Verification Tests');
    console.log('==================================================================');

    await check('1. Detects Good-Rating (4.5★) KYC Data-Harvesting Rejection Trap', async () => {
        const res = analyzeStoreDeception({
            playData: {
                score: 4.5,
                histogram: { '1': 2800, '2': 200, '3': 300, '4': 400, '5': 6300 }
            },
            playReviews: [
                { score: 1, text: 'Took all my Aadhaar card, PAN card, selfie and bank details then after 2 days said not verified and no loan given. Now getting daily spam calls.' },
                { score: 1, text: 'Fake app just collecting documents and personal data, after taking all details it shows rejected.' },
                { score: 5, text: 'Good UI fast' }
            ],
            isVerifiedLender: false
        });
        assert.strictEqual(res.kycDataHarvestFlag, true);
        assert.strictEqual(res.ratingSkewAlert, true);
        assert.strictEqual(res.severeDeception, true);
        assert.ok(res.deceptionScoreBoost >= 28);
    });

    await check('2. Detects Good-Rating (4.3★) High-Cost / Hidden Deduction Predatory Trap', async () => {
        const res = analyzeStoreDeception({
            playData: {
                score: 4.3,
                histogram: { '1': 2500, '2': 500, '3': 400, '4': 900, '5': 5700 }
            },
            playReviews: [
                { score: 1, text: 'They approved 10000 loan but credited only 6100 out of 10000 after deducting huge processing charges. Repayment is double interest.' },
                { score: 1, text: 'Charging very high interest and hidden fees plus daily penalty if 1 day late.' }
            ],
            isVerifiedLender: true
        });
        assert.strictEqual(res.highCostPredatoryFlag, true);
        assert.strictEqual(res.severeDeception, true);
        assert.ok(res.deceptionScoreBoost >= 28);
    });

    await check('3. Detects Fake 5-Star Bot Padding Masking Unhappy Detailed Customers', async () => {
        const res = analyzeStoreDeception({
            playData: { score: 4.5, histogram: { '1': 160000, '2': 20000, '3': 30000, '4': 70000, '5': 720000 } },
            playReviews: [
                ...Array.from({ length: 18 }, () => ({ score: 5, text: 'good' })),
                { score: 1, text: 'They keep increasing EMI every day and harassing with 100 calls a day before due date.' },
                { score: 1, text: 'Charging 14,000 in interest for just two months, please do not use this app.' },
                { score: 1, text: 'All the reviews are paid guys, they collect personal details and reject without reason.' },
                { score: 1, text: 'Approved my loan 10 days ago but amount has not been credited to bank account yet.' },
                { score: 2, text: 'Very bad customer service and hidden fee charges, no reply from support team at all.' },
                { score: 1, text: 'Worst fraud loan app, fake approval shown while showing due date without money.' }
            ],
            isVerifiedLender: true
        });
        assert.strictEqual(res.unhappyOrPaddedReviewsFlag, true);
        assert.strictEqual(res.severeDeception, true);
        assert.ok(res.deceptionScoreBoost >= 26);
    });

    await check('4. Clean Regulated Lender (KreditBee profile) has ZERO false deception flags', async () => {
        const descAnalysis = analyzeLoanOffer('Online personal loans from ₹6,000 to ₹10,00,000. Interest rates - 12% to 27.5% p.a. Tenures - 6 to 60 months. APR range - up to 49.99%.');
        const res = analyzeStoreDeception({
            playData: {
                score: 4.6,
                histogram: { '1': 147910, '2': 16086, '3': 22161, '4': 78865, '5': 1664271 }
            },
            playReviews: [
                { score: 5, text: 'Helpful app quick disbursal' },
                { score: 5, text: 'Very smooth loan process' },
                { score: 4, text: 'Good customer support' }
            ],
            playDescAnalysis: descAnalysis,
            isVerifiedLender: true
        });
        assert.strictEqual(res.kycDataHarvestFlag, false);
        assert.strictEqual(res.highCostPredatoryFlag, false);
        assert.strictEqual(res.ratingSkewAlert, false);
        assert.strictEqual(res.deceptionScoreBoost, 0);
    });

    await check('5. KreditBee & TrueBalance live scans resolve real logos, VERIFIED_APP_IDENTITY & GREEN score', async () => {
        for (const name of ['KreditBee', 'truebalance']) {
            const scan = await assessLoanApplication({ appName: name, userId: 'test-runner' });
            assert.ok(scan.appLogo && scan.appLogo.startsWith('https://'), `${name}: Expected https appLogo, got ${scan.appLogo}`);
            assert.strictEqual(scan.companyAndLenderDetails.officialPackageMatched, true, `${name}: expected officialPackageMatched`);
            assert.strictEqual(scan.companyAndLenderDetails.appIdentityStatus, 'VERIFIED_APP_IDENTITY');
            assert.strictEqual(scan.riskBand, 'GREEN', `${name}: expected GREEN, got ${scan.riskBand} (${scan.riskScore})`);
            assert.ok(scan.riskScore <= 25, `${name}: Expected riskScore <= 25, got ${scan.riskScore}`);
        }
    });

    await check('6. Slice & FatakPay live scans resolve official Play Store package IDs & real app logos', async () => {
        const sliceScan = await assessLoanApplication({ appName: 'slice', userId: 'test-runner' });
        assert.strictEqual(sliceScan.packageName, 'indwin.c3.shareapp');
        assert.ok(sliceScan.appLogo && sliceScan.appLogo.startsWith('https://'), `Slice appLogo missing: ${sliceScan.appLogo}`);
        assert.strictEqual(sliceScan.companyAndLenderDetails.officialPackageMatched, true);
        assert.strictEqual(sliceScan.riskBand, 'GREEN', `Slice expected GREEN, got ${sliceScan.riskBand} (${sliceScan.riskScore})`);

        const fatakScan = await assessLoanApplication({ appName: 'fatakpay', userId: 'test-runner' });
        assert.strictEqual(fatakScan.packageName, 'com.fatakpay');
        assert.ok(fatakScan.appLogo && fatakScan.appLogo.startsWith('https://'), `FatakPay appLogo missing: ${fatakScan.appLogo}`);
        assert.strictEqual(fatakScan.companyAndLenderDetails.officialPackageMatched, true);
        assert.notStrictEqual(fatakScan.riskBand, 'GREEN', `FatakPay unhappy reviews should prevent GREEN Safe Popup, got ${fatakScan.riskBand} (${fatakScan.riskScore})`);
    });

    await check('7. RapidRupee & PayRupik are NOT classified GREEN (Safe Popup blocked)', async () => {
        for (const name of ['RapidRupee', 'PayRupik']) {
            const scan = await assessLoanApplication({ appName: name, userId: 'test-runner' });
            assert.notStrictEqual(scan.riskBand, 'GREEN', `${name} must NOT be GREEN (${scan.riskScore})`);
            assert.ok(scan.riskScore >= 40, `${name} expected score >= 40, got ${scan.riskScore}`);
        }
    });

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    await check('8. App Icon Proxy (/api/scans/app-icon) serves allowlisted icon and rejects untrusted hosts', async () => {
        const sampleIcon = 'https://play-lh.googleusercontent.com/yTQEiD4niS2Ls-cuA8CsU8ijX8KY-Sn1hyfCtbxt57qt1xLMZMZO6t6l-jHyQyhKnJGy0Z1teMQxc2Q54z2y_s0';
        const okRes = await httpGet(server, `/api/scans/app-icon?url=${encodeURIComponent(sampleIcon)}`);
        assert.strictEqual(okRes.status, 200);
        assert.ok((okRes.headers['content-type'] || '').startsWith('image/'));
        assert.ok(okRes.body.length > 500);

        const blockedRes = await httpGet(server, `/api/scans/app-icon?url=${encodeURIComponent('https://evil.example.com/icon.png')}`);
        assert.strictEqual(blockedRes.status, 403);
    });

    await new Promise((resolve) => server.close(resolve));
    http.globalAgent.destroy();
    console.log(`\nRESULT: ${passed} passed, ${failed} failed.`);
    process.exitCode = failed === 0 ? 0 : 1;
})();

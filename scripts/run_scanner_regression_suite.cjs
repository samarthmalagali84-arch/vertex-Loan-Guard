/**
 * VERTEX — Scanner Accuracy & Identity Regression Test Suite
 * 
 * Tests 14 distinct test scenarios:
 * 1. https://www.kreditbee.in/ (Official website URL)
 * 2. https://kreditbee.in/ (Official domain without www)
 * 3. KreditBee (Official brand name)
 * 4. com.kreditbee.android (Official package identifier)
 * 5. https://play.google.com/store/apps/details?id=com.kreditbee.android (Play Store URL)
 * 6. Navi (com.naviapp)
 * 7. PhonePe (com.phonepe.app)
 * 8. Paytm (net.one97.paytm)
 * 9. Impersonation App (Cloned KreditBee with unauthorized package)
 * 10. Unknown app (Random Safe Consulting)
 * 11. Invalid URL (not-a-valid-url)
 * 12. Unreachable website (https://unreachable-domain-xyz123987.com)
 * 13. Mock APK with valid identity
 * 14. Mock APK with conflicting identity
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { assessLoanApplication } = require('../backend/services/lenderVerificationEngine');

function buildMockApkBuffer(certData) {
    const fileName = 'META-INF/CERT.RSA';
    const fnBuf = Buffer.from(fileName);
    const localHeader = Buffer.alloc(30 + fnBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(10, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(0, 14);
    localHeader.writeUInt32LE(certData.length, 18);
    localHeader.writeUInt32LE(certData.length, 22);
    localHeader.writeUInt16LE(fnBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    fnBuf.copy(localHeader, 30);

    const filePayload = Buffer.concat([localHeader, certData]);
    const cdOffset = filePayload.length;

    const cdHeader = Buffer.alloc(46 + fnBuf.length);
    cdHeader.writeUInt32LE(0x02014b50, 0);
    cdHeader.writeUInt16LE(10, 4);
    cdHeader.writeUInt16LE(10, 6);
    cdHeader.writeUInt16LE(0, 8);
    cdHeader.writeUInt16LE(0, 10);
    cdHeader.writeUInt16LE(0, 12);
    cdHeader.writeUInt16LE(0, 14);
    cdHeader.writeUInt32LE(0, 16);
    cdHeader.writeUInt32LE(certData.length, 20);
    cdHeader.writeUInt32LE(certData.length, 24);
    cdHeader.writeUInt16LE(fnBuf.length, 28);
    cdHeader.writeUInt16LE(0, 30);
    cdHeader.writeUInt16LE(0, 32);
    cdHeader.writeUInt16LE(0, 34);
    cdHeader.writeUInt16LE(0, 36);
    cdHeader.writeUInt32LE(0, 38);
    cdHeader.writeUInt32LE(0, 42);
    fnBuf.copy(cdHeader, 46);

    const cdPayload = Buffer.concat([filePayload, cdHeader]);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(1, 8);
    eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(cdHeader.length, 12);
    eocd.writeUInt32LE(cdOffset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([cdPayload, eocd]);
}

async function runRegressionSuite() {
    console.log('===============================================================');
    console.log('   VERTEX SCANNER ACCURACY & IDENTITY REGRESSION TEST SUITE    ');
    console.log('===============================================================\n');

    const mockCertData = Buffer.from('MOCK_ANDROID_SIGNING_CERTIFICATE_METADATA_OCTETS');
    const mockApkBuffer = buildMockApkBuffer(mockCertData);

    const testScenarios = [
        {
            id: 'SCENARIO-01',
            name: 'KreditBee Official URL (with www)',
            params: { websiteUrl: 'https://www.kreditbee.in/' },
            inputType: 'URL',
            inputValue: 'https://www.kreditbee.in/',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return (res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' || res.companyAndLenderDetails.rbiStatus === 'VERIFIED_LENDER_ONLY') &&
                    res.riskBand === 'GREEN' &&
                    res.riskScore <= 45;
            }
        },
        {
            id: 'SCENARIO-02',
            name: 'KreditBee Official URL (apex domain)',
            params: { websiteUrl: 'https://kreditbee.in/' },
            inputType: 'URL',
            inputValue: 'https://kreditbee.in/',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return (res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' || res.companyAndLenderDetails.rbiStatus === 'VERIFIED_LENDER_ONLY') &&
                    res.riskBand === 'GREEN' &&
                    res.riskScore <= 45;
            }
        },
        {
            id: 'SCENARIO-03',
            name: 'KreditBee Brand Name Lookup',
            params: { appName: 'KreditBee' },
            inputType: 'NAME',
            inputValue: 'KreditBee',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.riskBand === 'GREEN' &&
                    (res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' || res.companyAndLenderDetails.rbiStatus === 'VERIFIED_LENDER_ONLY');
            }
        },
        {
            id: 'SCENARIO-04',
            name: 'KreditBee Package ID Lookup',
            params: { packageName: 'com.kreditbee.android' },
            inputType: 'PACKAGE',
            inputValue: 'com.kreditbee.android',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' &&
                    res.riskBand === 'GREEN';
            }
        },
        {
            id: 'SCENARIO-05',
            name: 'KreditBee Google Play Store URL',
            params: { playStoreUrl: 'https://play.google.com/store/apps/details?id=com.kreditbee.android' },
            inputType: 'URL',
            inputValue: 'https://play.google.com/store/apps/details?id=com.kreditbee.android',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' &&
                    res.riskBand === 'GREEN';
            }
        },
        {
            id: 'SCENARIO-06',
            name: 'Navi NBFC Official App',
            params: { packageName: 'com.naviapp' },
            inputType: 'PACKAGE',
            inputValue: 'com.naviapp',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' &&
                    res.riskBand === 'GREEN';
            }
        },
        {
            id: 'SCENARIO-07',
            name: 'PhonePe Financial Services App',
            params: { packageName: 'com.phonepe.app' },
            inputType: 'PACKAGE',
            inputValue: 'com.phonepe.app',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' &&
                    res.riskBand === 'GREEN';
            }
        },
        {
            id: 'SCENARIO-08',
            name: 'Paytm Payment & Lending Platform',
            params: { packageName: 'net.one97.paytm' },
            inputType: 'PACKAGE',
            inputValue: 'net.one97.paytm',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' &&
                    res.riskBand === 'GREEN';
            }
        },
        {
            id: 'SCENARIO-09',
            name: 'Impersonation App (Cloned KreditBee)',
            params: { appName: 'KreditBee Fast Instant Cash', packageName: 'com.scam.kreditbee.clone' },
            inputType: 'NAME_AND_PACKAGE',
            inputValue: 'KreditBee Fast Instant Cash (com.scam.kreditbee.clone)',
            expectedStatus: 'POSSIBLE_IMPERSONATION',
            expectedRiskBand: 'AMBER',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'POSSIBLE_IMPERSONATION' &&
                    (res.riskBand === 'AMBER' || res.riskBand === 'RED');
            }
        },
        {
            id: 'SCENARIO-10',
            name: 'Unknown Benign Business Application',
            params: { appName: 'Random Safe Consulting App' },
            inputType: 'NAME',
            inputValue: 'Random Safe Consulting App',
            expectedStatus: 'IDENTITY_UNVERIFIED',
            expectedRiskBand: 'GREY',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'IDENTITY_UNVERIFIED' &&
                    res.riskBand === 'GREY';
            }
        },
        {
            id: 'SCENARIO-11',
            name: 'Invalid Syntactic Query / URL',
            params: { appName: 'not-a-valid-url' },
            inputType: 'MALFORMED',
            inputValue: 'not-a-valid-url',
            expectedStatus: 'IDENTITY_UNVERIFIED',
            expectedRiskBand: 'GREY',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'IDENTITY_UNVERIFIED';
            }
        },
        {
            id: 'SCENARIO-12',
            name: 'Unreachable External Domain',
            params: { websiteUrl: 'https://unreachable-domain-xyz123987.com' },
            inputType: 'URL',
            inputValue: 'https://unreachable-domain-xyz123987.com',
            expectedStatus: 'IDENTITY_UNVERIFIED',
            expectedRiskBand: 'GREY',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'IDENTITY_UNVERIFIED';
            }
        },
        {
            id: 'SCENARIO-13',
            name: 'Mock APK with Valid Identity & Metadata',
            params: {
                appName: 'KreditBee',
                packageName: 'com.kreditbee.android',
                apkBuffer: mockApkBuffer
            },
            inputType: 'APK',
            inputValue: 'com.kreditbee.android (with in-memory APK binary)',
            expectedStatus: 'VERIFIED_APP_IDENTITY',
            expectedRiskBand: 'GREEN',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'VERIFIED_APP_IDENTITY' &&
                    res.riskBand === 'GREEN';
            }
        },
        {
            id: 'SCENARIO-14',
            name: 'Mock APK with Conflicting / Impersonating Identity',
            params: {
                appName: 'KreditBee Official Instant Loan',
                packageName: 'com.rogue.kreditbee.payload',
                apkBuffer: mockApkBuffer
            },
            inputType: 'APK',
            inputValue: 'com.rogue.kreditbee.payload (with impersonation signature)',
            expectedStatus: 'POSSIBLE_IMPERSONATION',
            expectedRiskBand: 'AMBER',
            validate(res) {
                return res.companyAndLenderDetails.rbiStatus === 'POSSIBLE_IMPERSONATION' &&
                    (res.riskBand === 'AMBER' || res.riskBand === 'RED');
            }
        }
    ];

    const results = [];
    let passCount = 0;
    let failCount = 0;

    for (const sc of testScenarios) {
        process.stdout.write(`Executing ${sc.id}: ${sc.name}... `);
        try {
            const start = Date.now();
            const res = await assessLoanApplication(sc.params);
            const duration = Date.now() - start;

            const isPassed = sc.validate(res);
            if (isPassed) {
                passCount++;
                console.log(`PASS (${duration}ms) [Score: ${res.riskScore}, Band: ${res.riskBand}, Status: ${res.companyAndLenderDetails.rbiStatus}]`);
            } else {
                failCount++;
                console.log(`FAIL (${duration}ms) [Score: ${res.riskScore}, Band: ${res.riskBand}, Status: ${res.companyAndLenderDetails.rbiStatus}]`);
            }

            const details = res.companyAndLenderDetails || {};
            const partners = details.lendingPartners || [];
            const hasLogo = Boolean(res.appLogo && !res.appLogo.includes('svg'));

            results.push({
                testId: sc.id,
                name: sc.name,
                inputType: sc.inputType,
                inputValue: sc.inputValue,
                expectedStatus: sc.expectedStatus,
                actualStatus: details.rbiStatus || 'UNKNOWN',
                expectedRiskBand: sc.expectedRiskBand,
                actualRiskBand: res.riskBand,
                riskScore: res.riskScore,
                resolvedBrand: details.brandName || res.appName || 'N/A',
                resolvedLender: details.legalLenderName || 'N/A',
                coLendersCount: partners.length,
                logoFound: hasLogo ? 'YES' : 'NEUTRAL_FALLBACK',
                passFail: isPassed ? 'PASS' : 'FAIL',
                notes: `Execution completed in ${duration}ms. Factor1=${res.factorBreakdown?.[0]?.score ?? 0}`
            });
        } catch (err) {
            failCount++;
            console.log(`ERROR (${err.message})`);
            results.push({
                testId: sc.id,
                name: sc.name,
                inputType: sc.inputType,
                inputValue: sc.inputValue,
                expectedStatus: sc.expectedStatus,
                actualStatus: 'ERROR',
                expectedRiskBand: sc.expectedRiskBand,
                actualRiskBand: 'ERROR',
                riskScore: 'N/A',
                resolvedBrand: 'ERROR',
                resolvedLender: 'ERROR',
                coLendersCount: 0,
                logoFound: 'NO',
                passFail: 'FAIL',
                notes: `Execution crashed: ${err.message}`
            });
        }
    }

    console.log('\n---------------------------------------------------------------');
    console.log(`Summary: Total: ${testScenarios.length} | Passed: ${passCount} | Failed: ${failCount}`);
    console.log('---------------------------------------------------------------\n');

    // Generate CSV
    const csvHeader = [
        'Test_ID',
        'Scenario_Name',
        'Input_Type',
        'Input_Value',
        'Expected_Status',
        'Actual_Status',
        'Expected_Risk_Band',
        'Actual_Risk_Band',
        'Risk_Score',
        'Resolved_Brand',
        'Resolved_Lender',
        'Co_Lenders_Count',
        'Logo_Found',
        'Pass_Fail',
        'Notes'
    ].join(',');

    const csvRows = results.map(r => [
        `"${r.testId}"`,
        `"${r.name.replace(/"/g, '""')}"`,
        `"${r.inputType}"`,
        `"${r.inputValue.replace(/"/g, '""')}"`,
        `"${r.expectedStatus}"`,
        `"${r.actualStatus}"`,
        `"${r.expectedRiskBand}"`,
        `"${r.actualRiskBand}"`,
        r.riskScore,
        `"${r.resolvedBrand.replace(/"/g, '""')}"`,
        `"${r.resolvedLender.replace(/"/g, '""')}"`,
        r.coLendersCount,
        `"${r.logoFound}"`,
        `"${r.passFail}"`,
        `"${r.notes.replace(/"/g, '""')}"`
    ].join(','));

    const csvContent = [csvHeader, ...csvRows].join('\n');
    const csvPath = path.join(__dirname, '../reports/SCANNER_REGRESSION_TESTS.csv');
    fs.writeFileSync(csvPath, csvContent, 'utf8');
    console.log(`[CSV EXPORTED] Written ${results.length} rows to ${csvPath}`);
}

runRegressionSuite().catch(err => {
    console.error('Fatal regression suite error:', err);
    process.exit(1);
});

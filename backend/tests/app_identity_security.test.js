/**
 * VERTEX — Module 1 App Identity Security Regression Tests
 * 
 * Verifies:
 * 1. Correct official package -> VERIFIED_APP_IDENTITY
 * 2. Fake package with genuine app name -> POSSIBLE_IMPERSONATION
 * 3. Genuine lender with unknown app -> VERIFIED_LENDER_ONLY
 * 4. Unknown lender -> IDENTITY_UNVERIFIED
 * 5. Conflicting developer information -> CONFLICTING_EVIDENCE
 * 6. Missing certificate -> Treated as unknown, not malicious
 */

const db = require('../database/database');
const { matchIdentity } = require('../services/appIdentityMatcher');
const { findAuthoritativeLender } = require('../services/lenderVerificationEngine');
const fs = require('fs');

console.log("============================================================");
console.log("RUNNING MODULE 1: APP IDENTITY SECURITY TESTS");
console.log("============================================================");

const testResults = [];

function recordTest(id, name, expectedStatus, actualStatus, pass, details) {
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${id}: ${name}`);
    console.log(`  Expected: ${expectedStatus} | Actual: ${actualStatus}`);
    if (details) console.log(`  Details: ${details}`);
    testResults.push({
        test_id: id,
        test_name: name,
        expected_status: expectedStatus,
        actual_status: actualStatus,
        result: pass ? 'PASS' : 'FAIL',
        details: String(details || '').replace(/,/g, ';')
    });
}

(async () => {
await db.initialize();

// TEST 1: Correct official package
const t1 = await matchIdentity({
    name: 'KreditBee',
    package: 'com.kreditbee.android',
    developer: 'Finnovation Tech Solutions Pvt Ltd'
});
recordTest(
    'TEST_APP_IDENTITY_01',
    'Correct official package and developer',
    'VERIFIED_APP_IDENTITY',
    t1.appIdentityStatus,
    t1.appIdentityStatus === 'VERIFIED_APP_IDENTITY' && t1.exactPackageMatch === true,
    `Package: ${t1.officialPackage}, Developer verified: ${t1.developerVerified}`
);

// TEST 2: Fake package with genuine app name (Impersonation Attack)
const t2 = await matchIdentity({
    name: 'KreditBee',
    package: 'com.kreditbee.scam_instant_loan'
});
recordTest(
    'TEST_APP_IDENTITY_02',
    'Fake package with genuine app name (Impersonation)',
    'POSSIBLE_IMPERSONATION',
    t2.appIdentityStatus,
    t2.appIdentityStatus === 'POSSIBLE_IMPERSONATION' && t2.nameResemblanceMatch === true,
    `Detected spoof: official=${t2.officialPackage}, claimed=com.kreditbee.scam_instant_loan`
);

// TEST 3: Genuine lender with unknown / no app package
const t3 = await matchIdentity({
    name: 'Krazybee Services Private Limited'
});
recordTest(
    'TEST_APP_IDENTITY_03',
    'Genuine regulated lender with unlisted/unsupplied app',
    'VERIFIED_LENDER_ONLY',
    t3.appIdentityStatus,
    t3.appIdentityStatus === 'VERIFIED_LENDER_ONLY' && t3.lenderRegulatoryStatus === 'VERIFIED_REGULATED_NBFC',
    `Lender: ${t3.verifiedLenderName}, Regulatory status: ${t3.lenderRegulatoryStatus}`
);

// TEST 4: Unknown lender and unknown app
const t4 = await matchIdentity({
    name: 'InstantQuickCash7Day999',
    package: 'com.instant.fastcash999'
});
recordTest(
    'TEST_APP_IDENTITY_04',
    'Unknown lender and unknown app package',
    'IDENTITY_UNVERIFIED',
    t4.appIdentityStatus,
    t4.appIdentityStatus === 'IDENTITY_UNVERIFIED' && t4.lenderRegulatoryStatus === 'UNVERIFIED_OR_UNLISTED_LENDER',
    'Correctly marked unverified without automatically declaring fraudulent'
);

// TEST 5: Conflicting developer information on official package
const t5 = await matchIdentity({
    name: 'KreditBee',
    package: 'com.kreditbee.android',
    developer: 'Shady Unknown Syndicates Offshore Ltd'
});
recordTest(
    'TEST_APP_IDENTITY_05',
    'Conflicting developer info on official package',
    'CONFLICTING_EVIDENCE',
    t5.appIdentityStatus,
    t5.appIdentityStatus === 'CONFLICTING_EVIDENCE',
    `Mismatches: ${t5.mismatches.join(' | ')}`
);

// TEST 6: Missing certificate treated as unknown (not malicious)
const t6 = await matchIdentity({
    name: 'KreditBee',
    package: 'com.kreditbee.android'
    // certFingerprint omitted
});
recordTest(
    'TEST_APP_IDENTITY_06',
    'Missing certificate treated as unknown (not malicious)',
    'UNKNOWN_NOT_PROVIDED',
    t6.certificateStatus,
    t6.certificateStatus === 'UNKNOWN_NOT_PROVIDED' && t6.appIdentityStatus === 'VERIFIED_APP_IDENTITY',
    `Certificate status: ${t6.certificateStatus}, Limitations: ${t6.limitations.join(' | ')}`
);

// TEST 7: findAuthoritativeLender integration test on impersonation
const t7 = await findAuthoritativeLender('KreditBee', 'com.fake.kreditbee');
recordTest(
    'TEST_APP_IDENTITY_07',
    'findAuthoritativeLender blocks impersonating package',
    'POSSIBLE_IMPERSONATION',
    t7.verificationStatus,
    t7.isVerified === false && t7.verificationStatus === 'POSSIBLE_IMPERSONATION',
    `Warning: ${t7.warning}`
);

// Save results to CSV deliverable reports/app_identity_security_tests.csv
const csvPath = 'reports/app_identity_security_tests.csv';
const headers = 'test_id,test_name,expected_status,actual_status,result,details\n';
const rows = testResults.map(r => `${r.test_id},${r.test_name},${r.expected_status},${r.actual_status},${r.result},"${r.details}"`).join('\n');
fs.writeFileSync(csvPath, headers + rows, 'utf8');
console.log(`\nSuccessfully wrote ${testResults.length} test cases to ${csvPath}`);

const allPassed = testResults.every(r => r.result === 'PASS');
console.log(`\nMODULE 1 RESULT: ${allPassed ? 'ALL 7 TESTS PASSED!' : 'SOME TESTS FAILED'}`);
await db.close();
process.exit(allPassed ? 0 : 1);
})();

/**
 * VERTEX — Module 2 Threat Intelligence Integration Tests
 * 
 * Tests real Findroid SQLite DB queries and RBI Sachet JSON alert queries.
 * Outputs:
 * - reports/findroid_integration_tests.csv
 * - reports/sachet_integration_tests.csv
 */

const db = require('../database/database');
const { queryFindroidIntelligence, querySachetAlerts, evaluateThreatIntelligence } = require('../services/threatIntelService');
const { assessLoanApplication } = require('../services/lenderVerificationEngine');
const fs = require('fs');

console.log("============================================================");
console.log("RUNNING MODULE 2: THREAT INTELLIGENCE INTEGRATION TESTS");
console.log("============================================================");

const findroidTests = [];
const sachetTests = [];

// --- FINDROID TESTS ---
console.log("\n--- Testing Findroid Intelligence ---");

// Test F1: Known Findroid SHA-256 Hash Match (O(1))
const knownSha = 'a6ed100ae42e4fdabfd1b4c992762152bc4a11cc8e521b647b444c75bb7a9782';
const f1 = queryFindroidIntelligence({ sha256: knownSha });
const f1Pass = f1.exactMatch === true && f1.hashMatch === true && f1.verificationStatus === 'CONFIRMED_PREDATORY_IOC';
console.log(`[${f1Pass ? 'PASS' : 'FAIL'}] TEST_FINDROID_01: Exact SHA-256 Hash Match`);
console.log(`  Family: ${f1.malwareFamily}, RecordId: ${f1.recordId}`);
findroidTests.push({
    test_id: 'TEST_FINDROID_01',
    query_param: `sha256=${knownSha.substring(0, 16)}...`,
    expected_status: 'CONFIRMED_PREDATORY_IOC',
    actual_status: f1.verificationStatus,
    hash_matched: f1.hashMatch,
    package_matched: f1.packageMatch,
    result: f1Pass ? 'PASS' : 'FAIL',
    evidence: f1.evidence.join('; ')
});

// Test F2: Known Findroid Package Name Match (without hash)
const knownPkg = 'com.parcellize.unmatrimonial';
const f2 = queryFindroidIntelligence({ packageName: knownPkg });
const f2Pass = f2.exactMatch === false && f2.packageMatch === true && f2.verificationStatus === 'KNOWN_THREAT_PACKAGE_MATCH';
console.log(`[${f2Pass ? 'PASS' : 'FAIL'}] TEST_FINDROID_02: Package Match Only (No Hash)`);
console.log(`  Status: ${f2.verificationStatus}, Limitations: ${f2.limitations[0]}`);
findroidTests.push({
    test_id: 'TEST_FINDROID_02',
    query_param: `package=${knownPkg}`,
    expected_status: 'KNOWN_THREAT_PACKAGE_MATCH',
    actual_status: f2.verificationStatus,
    hash_matched: f2.hashMatch,
    package_matched: f2.packageMatch,
    result: f2Pass ? 'PASS' : 'FAIL',
    evidence: f2.evidence.join('; ')
});

// Test F3: Clean Official Package (Negative Control)
const cleanPkg = 'com.kreditbee.android';
const f3 = queryFindroidIntelligence({ packageName: cleanPkg, sha256: '0000000000000000000000000000000000000000000000000000000000000000' });
const f3Pass = f3.exactMatch === false && f3.packageMatch === false && f3.verificationStatus === 'NO_KNOWN_THREAT_IOC';
console.log(`[${f3Pass ? 'PASS' : 'FAIL'}] TEST_FINDROID_03: Clean App Negative Control`);
findroidTests.push({
    test_id: 'TEST_FINDROID_03',
    query_param: `package=${cleanPkg}`,
    expected_status: 'NO_KNOWN_THREAT_IOC',
    actual_status: f3.verificationStatus,
    hash_matched: f3.hashMatch,
    package_matched: f3.packageMatch,
    result: f3Pass ? 'PASS' : 'FAIL',
    evidence: 'None; Negative control confirmed clean'
});

// Test F4: Title-Only Similarity Lead
const f4 = queryFindroidIntelligence({ appName: 'Android Protect' });
const f4Pass = f4.nameLeadMatch === true && f4.verificationStatus === 'LEAD_REQUIRING_VERIFICATION';
console.log(`[${f4Pass ? 'PASS' : 'FAIL'}] TEST_FINDROID_04: Title-only similarity lead`);
findroidTests.push({
    test_id: 'TEST_FINDROID_04',
    query_param: 'appName=Android Protect',
    expected_status: 'LEAD_REQUIRING_VERIFICATION',
    actual_status: f4.verificationStatus,
    hash_matched: f4.hashMatch,
    package_matched: f4.packageMatch,
    result: f4Pass ? 'PASS' : 'FAIL',
    evidence: f4.evidence.join('; ')
});

// Write findroid_integration_tests.csv
const fCsvPath = 'reports/findroid_integration_tests.csv';
const fHeaders = 'test_id,query_param,expected_status,actual_status,hash_matched,package_matched,result,evidence\n';
const fRows = findroidTests.map(r => `${r.test_id},${r.query_param},${r.expected_status},${r.actual_status},${r.hash_matched},${r.package_matched},${r.result},"${r.evidence.replace(/"/g, '""')}"`).join('\n');
fs.writeFileSync(fCsvPath, fHeaders + fRows, 'utf8');
console.log(`Saved ${findroidTests.length} tests to ${fCsvPath}`);

// --- RBI SACHET TESTS ---
console.log("\n--- Testing RBI Sachet Alerts ---");

// Test S1: Flagged Sachet Package Match
const sachetPkg = 'com.wonder.loan.cash';
const s1 = querySachetAlerts({ packageName: sachetPkg });
const s1Pass = s1.exactMatch === true && s1.packageMatch === true && s1.verificationStatus === 'CONFIRMED_UNAUTHORIZED_SACHET_ALERT';
console.log(`[${s1Pass ? 'PASS' : 'FAIL'}] TEST_SACHET_01: Flagged Sachet Package Match`);
console.log(`  Evidence: ${s1.evidence[0]}`);
sachetTests.push({
    test_id: 'TEST_SACHET_01',
    query_param: `package=${sachetPkg}`,
    expected_status: 'CONFIRMED_UNAUTHORIZED_SACHET_ALERT',
    actual_status: s1.verificationStatus,
    exact_match: s1.exactMatch,
    package_matched: s1.packageMatch,
    result: s1Pass ? 'PASS' : 'FAIL',
    evidence: s1.evidence.join('; ')
});

// Test S2: Flagged Sachet Title Lead (No package)
const s2 = querySachetAlerts({ appName: 'Wonder Loan' });
const s2Pass = s2.nameLeadMatch === true && s2.verificationStatus === 'SACHET_NAME_LEAD_REQUIRING_CONFIRMATION';
console.log(`[${s2Pass ? 'PASS' : 'FAIL'}] TEST_SACHET_02: Flagged Sachet Title Lead (No package)`);
sachetTests.push({
    test_id: 'TEST_SACHET_02',
    query_param: 'appName=Wonder Loan',
    expected_status: 'SACHET_NAME_LEAD_REQUIRING_CONFIRMATION',
    actual_status: s2.verificationStatus,
    exact_match: s2.exactMatch,
    package_matched: s2.packageMatch,
    result: s2Pass ? 'PASS' : 'FAIL',
    evidence: s2.evidence.join('; ')
});

// Test S3: Clean Package (Negative Control)
const s3 = querySachetAlerts({ packageName: 'com.kreditbee.android' });
const s3Pass = s3.exactMatch === false && s3.verificationStatus === 'NO_SACHET_ALERTS';
console.log(`[${s3Pass ? 'PASS' : 'FAIL'}] TEST_SACHET_03: Clean App Sachet Negative Control`);
sachetTests.push({
    test_id: 'TEST_SACHET_03',
    query_param: 'package=com.kreditbee.android',
    expected_status: 'NO_SACHET_ALERTS',
    actual_status: s3.verificationStatus,
    exact_match: s3.exactMatch,
    package_matched: s3.packageMatch,
    result: s3Pass ? 'PASS' : 'FAIL',
    evidence: 'Negative control confirmed zero regulatory alerts'
});

// Test S4: Full Loan Assessment with Sachet Alert integration
async function testFullAssessment() {
    await db.initialize();
    const assessRes = await assessLoanApplication({
        appName: 'Wonder Loan',
        packageName: 'com.wonder.loan.cash'
    });
    const hasSachet = assessRes.threatIntelligence && assessRes.threatIntelligence.sachet && assessRes.threatIntelligence.sachet.exactMatch === true;
    const isElevatedRisk = assessRes.riskScore >= 60; // 60+ is HIGH RISK in VERTEX 6-factor model
    const s4Pass = hasSachet && isElevatedRisk;
    console.log(`[${s4Pass ? 'PASS' : 'FAIL'}] TEST_SACHET_04: assessLoanApplication Integration with Sachet Alert`);
    console.log(`  Risk Score: ${assessRes.riskScore}, Status: ${assessRes.threatIntelligence?.sachet?.verificationStatus}`);
    sachetTests.push({
        test_id: 'TEST_SACHET_04',
        query_param: 'assessLoanApplication(Wonder Loan, com.wonder.loan.cash)',
        expected_status: 'CONFIRMED_UNAUTHORIZED_SACHET_ALERT',
        actual_status: assessRes.threatIntelligence?.sachet?.verificationStatus || 'NONE',
        exact_match: hasSachet,
        package_matched: true,
        result: s4Pass ? 'PASS' : 'FAIL',
        evidence: `Risk Score: ${assessRes.riskScore}; Factor 1: ${assessRes.riskFactorBreakdown[0].reason}`
    });

    // Write sachet_integration_tests.csv
    const sCsvPath = 'reports/sachet_integration_tests.csv';
    const sHeaders = 'test_id,query_param,expected_status,actual_status,exact_match,package_matched,result,evidence\n';
    const sRows = sachetTests.map(r => `${r.test_id},${r.query_param},${r.expected_status},${r.actual_status},${r.exact_match},${r.package_matched},${r.result},"${r.evidence.replace(/"/g, '""')}"`).join('\n');
    fs.writeFileSync(sCsvPath, sHeaders + sRows, 'utf8');
    console.log(`Saved ${sachetTests.length} tests to ${sCsvPath}`);

    const allFindroidPass = findroidTests.every(t => t.result === 'PASS');
    const allSachetPass = sachetTests.every(t => t.result === 'PASS');
    console.log(`\nMODULE 2 RESULT: ${allFindroidPass && allSachetPass ? 'ALL 8 TESTS PASSED!' : 'SOME TESTS FAILED'}`);
    process.exit(allFindroidPass && allSachetPass ? 0 : 1);
}

testFullAssessment();

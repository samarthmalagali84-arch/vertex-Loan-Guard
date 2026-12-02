const { assessLoanApplication, findAuthoritativeLender, extractPackageFromUrl, extractDomain } = require('../backend/services/lenderVerificationEngine');

const testCases = [
    { label: 'Case 1: Full URL with www', input: { websiteUrl: 'https://www.kreditbee.in/' } },
    { label: 'Case 2: Root URL', input: { websiteUrl: 'https://kreditbee.in/' } },
    { label: 'Case 3: Brand Name string', input: { appName: 'KreditBee' } },
    { label: 'Case 4: Package ID string', input: { packageName: 'com.kreditbee.android' } },
    { label: 'Case 5: Play Store URL', input: { playStoreUrl: 'https://play.google.com/store/apps/details?id=com.kreditbee.android' } }
];

async function runDiagnosis() {
    console.log('===============================================================');
    console.log('       KREDITBEE 5-INPUT PIPELINE ROOT CAUSE TRACE             ');
    console.log('===============================================================\n');

    for (const tc of testCases) {
        console.log(`\n---------------------------------------------------------------`);
        console.log(`>>> TESTING: ${tc.label}`);
        console.log(`    Input Payload:`, JSON.stringify(tc.input));

        try {
            const res = await assessLoanApplication(tc.input);

            console.log(`    OUTPUT SUMMARY:`);
            console.log(`      Resolved App Name:`, res.appName);
            console.log(`      Resolved Package:`, res.packageName);
            console.log(`      Risk Score:`, res.riskScore, `(${res.riskBand} - ${res.riskClassification})`);
            console.log(`      Verification Status:`, res.verificationStatus);
            console.log(`      App Identity Status:`, res.appIdentityStatus);
            console.log(`      Lender Regulatory:`, res.lenderRegulatoryStatus);
            console.log(`      App Logo:`, res.appLogo ? (res.appLogo.startsWith('data:') ? 'SVG/DataURI (' + res.appLogo.slice(0, 30) + '...)' : res.appLogo) : 'null');
            console.log(`      Legal Lender:`, res.companyAndLenderDetails?.legalLenderName);
            console.log(`      Owner/LSP:`, res.companyAndLenderDetails?.ownerLsp);
            console.log(`      Co-Lenders:`, res.companyAndLenderDetails?.lendingPartners);

            console.log(`    RISK FACTOR BREAKDOWN:`);
            if (Array.isArray(res.riskFactorBreakdown)) {
                res.riskFactorBreakdown.forEach(rf => {
                    console.log(`      - [${rf.status}] ${rf.category}: +${rf.points} pts | Reason: ${rf.reason}`);
                });
            }

            console.log(`    IDENTITY MISMATCHES & LIMITATIONS:`);
            console.log(`      Mismatches:`, res.identityMismatches);
            console.log(`      Reasons:`, res.identityReasons);
            console.log(`      Limitations:`, res.identityLimitations);
        } catch (err) {
            console.error(`    FAILED WITH ERROR:`, err);
        }
    }
}

runDiagnosis().catch(e => console.error(e));

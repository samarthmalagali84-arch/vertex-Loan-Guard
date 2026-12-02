const { assessLoanApplication } = require('../backend/services/lenderVerificationEngine');

async function test() {
    console.log('--- TEST 1: https://www.kreditbee.in/ ---');
    const r1 = await assessLoanApplication({ websiteUrl: 'https://www.kreditbee.in/' });
    console.log('Result 1:', {
        appName: r1.appName,
        brandName: r1.companyAndLenderDetails.brandName,
        legalLenderName: r1.companyAndLenderDetails.legalLenderName,
        ownerLsp: r1.companyAndLenderDetails.ownerLsp,
        coLendersCount: (r1.companyAndLenderDetails.lendingPartners || []).length,
        riskScore: r1.riskScore,
        riskBand: r1.riskBand,
        rbiStatus: r1.companyAndLenderDetails.rbiStatus,
        identityStatus: r1.companyAndLenderDetails.identityStatus,
        hasLogo: Boolean(r1.appLogo && !r1.appLogo.includes('svg'))
    });

    console.log('\n--- TEST 2: com.kreditbee.android ---');
    const r2 = await assessLoanApplication({ packageName: 'com.kreditbee.android' });
    console.log('Result 2:', {
        appName: r2.appName,
        riskScore: r2.riskScore,
        riskBand: r2.riskBand,
        rbiStatus: r2.companyAndLenderDetails.rbiStatus
    });

    console.log('\n--- TEST 3: Impersonation App (Fake KreditBee with malicious package) ---');
    const r3 = await assessLoanApplication({ appName: 'KreditBee Instant Loan', packageName: 'com.scam.kreditbee.fake' });
    console.log('Result 3:', {
        appName: r3.appName,
        riskScore: r3.riskScore,
        riskBand: r3.riskBand,
        rbiStatus: r3.companyAndLenderDetails.rbiStatus,
        identityStatus: r3.companyAndLenderDetails.identityStatus
    });

    console.log('\n--- TEST 4: Known Scam Name (Speed Rupee Fast Cash) ---');
    const r4 = await assessLoanApplication({ appName: 'Speed Rupee Fast Cash 7 Days' });
    console.log('Result 4:', {
        appName: r4.appName,
        riskScore: r4.riskScore,
        riskBand: r4.riskBand,
        rbiStatus: r4.companyAndLenderDetails.rbiStatus
    });

    console.log('\n--- TEST 5: Unknown Benign Name ---');
    const r5 = await assessLoanApplication({ appName: 'Random Safe Consulting' });
    console.log('Result 5:', {
        appName: r5.appName,
        riskScore: r5.riskScore,
        riskBand: r5.riskBand,
        rbiStatus: r5.companyAndLenderDetails.rbiStatus,
        recommendation: r5.recommendation
    });
}

test().catch(err => {
    console.error('Test error:', err);
});

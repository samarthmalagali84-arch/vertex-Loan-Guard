const { assessLoanApplication } = require('../backend/services/lenderVerificationEngine');

async function verifyAll() {
    console.log('===============================================================');
    console.log('   VERTEX FINAL ACCEPTANCE & AUDIT VALIDATION SUITE           ');
    console.log('===============================================================\n');

    const cases = [
        { name: '1. KreditBee Official URL (www)', params: { websiteUrl: 'https://www.kreditbee.in/' } },
        { name: '2. KreditBee Official URL (apex)', params: { websiteUrl: 'https://kreditbee.in/' } },
        { name: '3. KreditBee Brand Name Query', params: { appName: 'KreditBee' } },
        { name: '4. KreditBee Official Package', params: { packageName: 'com.kreditbee.android' } },
        { name: '5. KreditBee Google Play URL', params: { playStoreUrl: 'https://play.google.com/store/apps/details?id=com.kreditbee.android' } },
        { name: '6. Navi Brand Name Query', params: { appName: 'navi' } },
        { name: '7. Navi Official Package', params: { packageName: 'com.naviapp' } },
        { name: '8. PhonePe Brand Name Query', params: { appName: 'PhonePe' } },
        { name: '9. PhonePe Official Package', params: { packageName: 'com.phonepe.app' } },
        { name: '10. Paytm Brand Name Query', params: { appName: 'Paytm' } },
        { name: '11. Paytm Official Package', params: { packageName: 'net.one97.paytm' } },
        { name: '12. Unknown Legitimate Website', params: { websiteUrl: 'https://www.infosys.com' } },
        { name: '13. Invalid Syntactic Query / URL', params: { appName: 'not-a-valid-url' } },
        { name: '14. Suspected Impersonation App', params: { appName: 'KreditBee Fast Cash', packageName: 'com.scam.kreditbee.fake' } },
        { name: '15. Conflicting Developer App', params: { packageName: 'com.kreditbee.android', developerName: 'Rogue Scam Publisher LLC' } }
    ];

    for (const c of cases) {
        const start = Date.now();
        const res = await assessLoanApplication(c.params);
        const duration = Date.now() - start;
        const cd = res.companyAndLenderDetails || {};

        console.log(`[TEST] ${c.name}`);
        console.log(`  - App Name:        ${res.appName}`);
        console.log(`  - Legal Lender:    ${cd.legalLenderName}`);
        console.log(`  - Operator / LSP:  ${cd.ownerLsp || cd.developer || 'Direct'}`);
        console.log(`  - Identity Status: ${cd.appIdentityStatus}`);
        console.log(`  - Regulatory Type: ${cd.entityType}`);
        console.log(`  - Risk Score:      ${res.riskScore}/100`);
        console.log(`  - Risk Band:       ${res.riskBand}`);
        console.log(`  - Recommendation:  ${res.recommendation}`);
        console.log(`  - Logo:            ${cd.appLogo && cd.appLogo.startsWith('http') ? 'Official Play Store CDN URL' : 'Neutral Fallback'}`);
        console.log(`  - Duration:        ${duration}ms\n`);
    }
}

verifyAll().catch(console.error);

const googleSafeBrowsingProvider = require('./googleSafeBrowsingProvider');
const virusTotalProvider = require('./virusTotalProvider');
const abuseIPDBProvider = require('./abuseIPDBProvider');
const webOfTrustProvider = require('./webOfTrustProvider');

const providers = [
    googleSafeBrowsingProvider,
    virusTotalProvider,
    abuseIPDBProvider,
    webOfTrustProvider
];

async function collectExternalEvidence(targetUrl, targetIp) {
    const promises = [];
    
    for (const provider of providers) {
        if (targetUrl && provider.supports(targetUrl)) {
            promises.push(provider.check(targetUrl));
        } else if (targetIp && provider.supports(targetIp)) {
            promises.push(provider.check(targetIp));
        } else {
            // Check if it supports anything else or just skip
            promises.push(Promise.resolve({
                provider: provider.getName(),
                status: 'NOT_SUPPORTED',
                target: targetUrl || targetIp || 'unknown',
                findings: [],
                sourceUrls: []
            }));
        }
    }
    
    const results = await Promise.allSettled(promises);
    return results.map(r => r.status === 'fulfilled' ? r.value : {
        provider: 'Unknown',
        status: 'ERROR',
        error: r.reason?.message,
        findings: [],
        sourceUrls: []
    });
}

module.exports = { collectExternalEvidence };

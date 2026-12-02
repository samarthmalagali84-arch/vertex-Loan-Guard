function normalizeExternalEvidence(providerResults) {
    const normalized = [];
    
    for (const result of providerResults) {
        if (!result.findings || result.findings.length === 0) continue;
        
        for (const finding of result.findings) {
            normalized.push({
                category: "TECHNICAL_SECURITY",
                provider: result.provider,
                status: result.status,
                finding: finding.value,
                severity: determineSeverity(finding.value, result.provider),
                target: result.target,
                sourceUrl: result.sourceUrls.length > 0 ? result.sourceUrls[0] : null,
                checkedAt: result.checkedAt,
                confidence: "THIRD_PARTY_SIGNAL",
                notes: finding.evidence || "Third-party security signal; not independent proof of fraud."
            });
        }
    }
    return normalized;
}

function determineSeverity(findingValue, provider) {
    const val = findingValue.toLowerCase();
    if (val.includes('malicious') || val.includes('threat detected')) return 'HIGH';
    if (val.includes('suspicious')) return 'MEDIUM';
    if (val.includes('low trust')) return 'MEDIUM';
    if (val.includes('abuse')) return 'HIGH';
    return 'INFO';
}

module.exports = { normalizeExternalEvidence };

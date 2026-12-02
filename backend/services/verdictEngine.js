const { matchIdentity } = require('./appIdentityMatcher');

function calculateVerdict(aiReport, evidencePack) {
    let severity = 'LOW';
    let verdict = 'INSUFFICIENT_EVIDENCE';
    let headline = 'Unable to determine safety level';
    let summary = 'There is not enough verifiable evidence to produce a safety verdict.';
    let reasons = [];
    let recommendedActions = [];
    
    // Convert AI report structure to app format for matcher
    const scannedApp = {
        name: aiReport.app?.name,
        package: aiReport.app?.package,
        developer: aiReport.developer?.name
    };

    const identityMatch = matchIdentity(scannedApp);

    let fraudSignalsCount = 0;
    let highRiskSignalsCount = 0;
    let externalRiskCount = 0;
    
    // Check external technical signals
    if (aiReport.technicalSecuritySignals) {
        for (const [provider, result] of Object.entries(aiReport.technicalSecuritySignals)) {
            if (result.status === 'AVAILABLE') {
                const f = (result.finding || '').toLowerCase();
                if (f.includes('malicious') || f.includes('abuse') || f.includes('threat')) {
                    fraudSignalsCount++;
                    externalRiskCount++;
                    reasons.push(`${provider} reported: ${result.finding}`);
                } else if (f.includes('suspicious') || f.includes('low trust')) {
                    highRiskSignalsCount++;
                    reasons.push(`${provider} flagged as suspicious: ${result.finding}`);
                }
            }
        }
    }

    // Check AI risk signals
    if (aiReport.riskSignals && Array.isArray(aiReport.riskSignals)) {
        for (const signal of aiReport.riskSignals) {
            const sigLevel = (signal.severity || signal.riskLevel || '').toUpperCase();
            if (sigLevel === 'CRITICAL' || sigLevel === 'HIGH') {
                highRiskSignalsCount++;
                reasons.push(`High risk signal: ${signal.signal}`);
            }
        }
    }

    // Check regulatory status
    const regulatoryStatus = (aiReport.regulatory?.status || '').toUpperCase();
    if (regulatoryStatus.includes('NOT_AVAILABLE') || regulatoryStatus === 'UNKNOWN') {
        highRiskSignalsCount++;
        reasons.push('Regulatory/lender relationship could not be verified from official sources.');
    } else if (regulatoryStatus.includes('UNVERIFIED') || regulatoryStatus.includes('FAKE')) {
        fraudSignalsCount++;
        reasons.push(`Regulatory status anomaly: ${aiReport.regulatory.status}`);
    }

    // Determine Base Verdict
    if (identityMatch.matchStatus === 'IDENTITY_MISMATCH') {
        verdict = 'IDENTITY_MISMATCH';
        severity = 'HIGH';
        headline = '⚠️ This does not appear to be the official application';
        summary = identityMatch.reasons[0];
        reasons = identityMatch.reasons; // prioritize this
        recommendedActions = [
            'Do not enter PAN, Aadhaar, bank credentials, OTPs, UPI PINs, or make payments until the application\'s identity is independently verified.',
            '[OPEN VERIFIED OFFICIAL APP]',
            '[VIEW IDENTITY COMPARISON]',
            '[REPORT SUSPICIOUS APP]'
        ];
    } else if (fraudSignalsCount >= 2 || (fraudSignalsCount >= 1 && highRiskSignalsCount >= 2)) {
        verdict = 'STRONG_FRAUD_INDICATORS';
        severity = 'CRITICAL';
        headline = '🚨 DO NOT PROCEED: STRONG FRAUD INDICATORS DETECTED';
        summary = 'Multiple independent and credible signals indicate this application is deceptive, fraudulent, or highly dangerous.';
        recommendedActions = [
            '[DO NOT PAY]',
            '[DO NOT SHARE SENSITIVE DATA]',
            '[VIEW EVIDENCE]',
            '[REPORT SUSPICIOUS APP]'
        ];
    } else if (fraudSignalsCount === 1 || highRiskSignalsCount >= 2) {
        verdict = 'HIGH_RISK';
        severity = 'HIGH';
        headline = '🚨 HIGH RISK — DO NOT PROCEED WITHOUT VERIFICATION';
        summary = 'ScamScope detected significant risk factors or inconsistencies that require your attention.';
        recommendedActions = [
            '[DO NOT PAY YET]',
            '[VERIFY LENDER]',
            '[VIEW MISSING INFORMATION]',
            '[VIEW EVIDENCE]'
        ];
    } else if (identityMatch.matchStatus === 'EXACT_MATCH') {
        verdict = 'LOWER_OBSERVED_RISK';
        severity = 'LOW';
        headline = '🟢 LOWER OBSERVED RISK: OFFICIAL APP IDENTITY MATCHED';
        summary = 'This application\'s package, developer and official sources match the verified application identity. (Lower observed risk is not a guarantee of legitimacy; always verify loan terms).';
        reasons = identityMatch.reasons.concat(reasons);
        if (regulatoryStatus && !regulatoryStatus.includes('NOT_AVAILABLE')) {
            reasons.push('Association with regulated lending entities verified.');
        }
        recommendedActions = [
            '[VIEW VERIFIED LENDER]',
            '[VIEW LOAN TERMS]',
            '[VIEW PRIVACY]',
            '[VIEW REVIEWS]',
            '[VIEW SOURCES]'
        ];
    } else if (highRiskSignalsCount === 1) {
        verdict = 'CAUTION';
        severity = 'MEDIUM';
        headline = '🟡 CAUTION: VERIFICATION REQUIRED';
        summary = 'Some important information could not be independently verified or a minor risk signal was detected.';
        recommendedActions = [
            '[VIEW MISSING INFORMATION]',
            '[VERIFY LENDER]',
            '[VIEW SOURCES]'
        ];
    } else if (aiReport.app?.package || aiReport.developer?.name) {
        verdict = 'LOW_CONCERN';
        severity = 'LOW';
        headline = '✓ No major technical threats detected';
        summary = 'Standard safety checks did not reveal obvious technical threats, but always exercise caution with financial apps.';
        reasons.push('No malicious signatures detected in technical scans.');
        recommendedActions = [
            '[VIEW LOAN TERMS]',
            '[VIEW REVIEWS]'
        ];
    }

    // Calculate evidence completeness
    let evidenceFields = 0;
    let totalFields = 9; // Core identity, Developer, Package, Official source, Lender, RBI association, Reviews, Privacy, Contact
    
    if (aiReport.app?.name && !aiReport.app.name.includes('NOT_AVAILABLE')) evidenceFields++;
    if (aiReport.developer?.name && !aiReport.developer.name.includes('NOT_AVAILABLE')) evidenceFields++;
    if (aiReport.app?.package && !aiReport.app.package.includes('NOT_AVAILABLE')) evidenceFields++;
    if (aiReport.developer?.website && !aiReport.developer.website.includes('NOT_AVAILABLE')) evidenceFields++;
    if (aiReport.lenders && aiReport.lenders.length > 0) evidenceFields++;
    if (aiReport.regulatory?.status && !aiReport.regulatory.status.includes('NOT_AVAILABLE')) evidenceFields++;
    if (aiReport.customerExperience?.reviews && aiReport.customerExperience.reviews.length > 0) evidenceFields++;
    if (aiReport.privacy && aiReport.privacy.dataCollection) evidenceFields++;
    if (aiReport.developer?.email || aiReport.developer?.phone) evidenceFields++;

    const completeness = Math.round((evidenceFields / totalFields) * 100);

    return {
        verdict,
        severity,
        headline,
        summary,
        reasons: reasons.slice(0, 5), // top 5
        recommendedActions,
        confidence: evidenceFields > 5 ? 'HIGH' : 'LOW',
        evidenceCount: evidenceFields,
        evidenceCompleteness: `${completeness}%`
    };
}

module.exports = { calculateVerdict };

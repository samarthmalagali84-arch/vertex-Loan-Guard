const BaseProvider = require('./BaseProvider');

class WebOfTrustProvider extends BaseProvider {
    constructor() {
        super();
        this.name = 'Web of Trust';
        this.timeout = 4000;
    }

    isConfigured() {
        return !!process.env.WOT_API_KEY;
    }

    supports(input) {
        return input && typeof input === 'string' && input.startsWith('http');
    }

    async performCheck(input, normalizedTarget, signal) {
        const apiKey = process.env.WOT_API_KEY;
        const host = new URL(input).hostname;
        const apiUrl = `https://scorecard.api.mywot.com/v3/targets?t=${host}`;
        
        const res = await fetch(apiUrl, {
            headers: { 'x-api-key': apiKey },
            signal
        });

        if (res.status === 429) {
            return { provider: this.name, status: 'RATE_LIMITED', target: input, findings: [], sourceUrls: [] };
        }
        
        if (!res.ok) {
            throw new Error(`WOT API error: ${res.status}`);
        }

        const data = await res.json();
        const findings = [];
        
        if (data && data.length > 0 && data[0].target) {
            const safety = data[0].target.safety;
            if (safety && safety.reputation < 50) {
                findings.push({
                    type: "REPUTATION_SIGNAL",
                    value: `Low Trust Score: ${safety.reputation}`,
                    evidence: `Confidence: ${safety.confidence}`
                });
            }
        }

        return {
            provider: this.name,
            status: 'AVAILABLE',
            target: input,
            findings,
            sourceUrls: [`https://www.mywot.com/scorecard/${host}`],
            rawReference: null,
            error: null
        };
    }
}

module.exports = new WebOfTrustProvider();

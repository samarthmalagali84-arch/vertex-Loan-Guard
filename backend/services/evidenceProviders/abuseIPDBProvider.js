const BaseProvider = require('./BaseProvider');

class AbuseIPDBProvider extends BaseProvider {
    constructor() {
        super();
        this.name = 'AbuseIPDB';
        this.timeout = 4000;
    }

    isConfigured() {
        return !!process.env.ABUSEIPDB_API_KEY;
    }

    supports(input) {
        // Only support IP addresses
        const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
        return input && typeof input === 'string' && ipRegex.test(input);
    }

    async performCheck(input, normalizedTarget, signal) {
        const apiKey = process.env.ABUSEIPDB_API_KEY;
        const apiUrl = `https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(input)}`;
        
        const res = await fetch(apiUrl, {
            headers: { 'Key': apiKey, 'Accept': 'application/json' },
            signal
        });

        if (res.status === 429) {
            return { provider: this.name, status: 'RATE_LIMITED', target: input, findings: [], sourceUrls: [] };
        }
        
        if (!res.ok) {
            throw new Error(`AbuseIPDB API error: ${res.status}`);
        }

        const data = await res.json();
        const findings = [];
        const score = data.data?.abuseConfidenceScore || 0;
        const reports = data.data?.totalReports || 0;

        if (score > 20) {
            findings.push({
                type: "IP_REPUTATION",
                value: `Abuse confidence score: ${score}%`,
                evidence: `${reports} reports`
            });
        }

        return {
            provider: this.name,
            status: 'AVAILABLE',
            target: input,
            findings,
            sourceUrls: [`https://www.abuseipdb.com/check/${input}`],
            rawReference: null,
            error: null
        };
    }
}

module.exports = new AbuseIPDBProvider();

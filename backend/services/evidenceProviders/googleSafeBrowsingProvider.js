const BaseProvider = require('./BaseProvider');

class GoogleSafeBrowsingProvider extends BaseProvider {
    constructor() {
        super();
        this.name = 'Google Safe Browsing';
        this.timeout = 4000;
    }

    isConfigured() {
        return !!process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    }

    supports(input) {
        return input && typeof input === 'string' && input.startsWith('http');
    }

    async performCheck(input, normalizedTarget, signal) {
        const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
        const apiUrl = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`;
        
        const payload = {
            client: { clientId: "scamscope", clientVersion: "1.0.0" },
            threatInfo: {
                threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
                platformTypes: ["ANY_PLATFORM"],
                threatEntryTypes: ["URL"],
                threatEntries: [{ url: input }]
            }
        };

        const res = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal
        });

        if (res.status === 429) {
            return { provider: this.name, status: 'RATE_LIMITED', target: input, findings: [], sourceUrls: [] };
        }
        
        if (!res.ok) {
            throw new Error(`Google Safe Browsing API error: ${res.status}`);
        }

        const data = await res.json();
        const findings = [];

        if (data.matches && data.matches.length > 0) {
            findings.push({
                type: "URL_REPUTATION",
                value: `Threat detected: ${data.matches[0].threatType}`,
                evidence: "Google Safe Browsing API flagged this URL."
            });
        }

        return {
            provider: this.name,
            status: 'AVAILABLE',
            target: input,
            findings,
            sourceUrls: [],
            rawReference: null,
            error: null
        };
    }
}

module.exports = new GoogleSafeBrowsingProvider();

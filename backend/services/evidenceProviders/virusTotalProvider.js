const BaseProvider = require('./BaseProvider');
const crypto = require('crypto');

class VirusTotalProvider extends BaseProvider {
    constructor() {
        super();
        this.name = 'VirusTotal';
        this.timeout = 5000;
    }

    isConfigured() {
        return !!process.env.VIRUSTOTAL_API_KEY;
    }

    supports(input) {
        return input && typeof input === 'string' && input.startsWith('http');
    }

    async performCheck(input, normalizedTarget, signal) {
        const apiKey = process.env.VIRUSTOTAL_API_KEY;
        // VT v3 URL identifier is Base64url without padding
        const urlId = Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
        
        const apiUrl = `https://www.virustotal.com/api/v3/urls/${urlId}`;
        
        const res = await fetch(apiUrl, {
            headers: { 'x-apikey': apiKey },
            signal
        });

        if (res.status === 429 || res.status === 401) {
            return { provider: this.name, status: 'RATE_LIMITED', target: input, findings: [], sourceUrls: [] };
        }
        
        if (res.status === 404) {
             return {
                provider: this.name,
                status: 'AVAILABLE',
                target: input,
                findings: [],
                sourceUrls: [],
                rawReference: null,
                error: null
            };
        }

        if (!res.ok) {
            throw new Error(`VirusTotal API error: ${res.status}`);
        }

        const data = await res.json();
        const findings = [];
        const stats = data.data?.attributes?.last_analysis_stats || {};
        const permalink = `https://www.virustotal.com/gui/url/${urlId}`;

        if (stats.malicious > 0 || stats.suspicious > 0) {
            findings.push({
                type: "SECURITY_SIGNAL",
                value: `SUSPICIOUS: ${stats.malicious} malicious, ${stats.suspicious} suspicious detections`,
                evidence: "Security vendors reported detections"
            });
        }

        return {
            provider: this.name,
            status: 'AVAILABLE',
            target: input,
            findings,
            sourceUrls: [permalink],
            rawReference: data.data?.id,
            error: null
        };
    }
}

module.exports = new VirusTotalProvider();

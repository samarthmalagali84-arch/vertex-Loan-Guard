const crypto = require('crypto');
const db = require('../../database/database');

class BaseProvider {
    constructor() {
        this.name = 'BaseProvider';
        this.timeout = 4000;
        this.ttlSeconds = 86400; // 24 hours
    }

    getName() { return this.name; }
    isConfigured() { return false; }
    supports(input) { return false; }
    getTimeout() { return this.timeout; }
    getCacheTTL() { return this.ttlSeconds; }

    normalizeTarget(target) {
        if (!target) return target;
        try {
            if (target.startsWith('http')) {
                const url = new URL(target);
                return url.origin + url.pathname;
            }
        } catch(e) {}
        return target.toLowerCase().trim();
    }

    checkCircuitBreaker() {
        const row = db.prepare('SELECT * FROM provider_usage WHERE provider = ?').get(this.name);
        if (row && row.count_429 > 0) {
            const last429 = new Date(row.last_429_at);
            const now = new Date();
            if (now - last429 < 15 * 60 * 1000) { // 15 mins cooldown
                return true; // Circuit breaker open (blocked)
            } else {
                db.prepare('UPDATE provider_usage SET count_429 = 0 WHERE provider = ?').run(this.name);
            }
        }
        return false;
    }

    record429() {
        db.prepare('INSERT OR IGNORE INTO provider_usage (provider) VALUES (?)').run(this.name);
        db.prepare('UPDATE provider_usage SET count_429 = count_429 + 1, last_429_at = ? WHERE provider = ?').run(new Date().toISOString(), this.name);
    }

    async getCache(normalizedTarget) {
        const stmt = db.prepare('SELECT * FROM external_evidence_cache WHERE provider = ? AND target = ? ORDER BY created_at DESC LIMIT 1');
        const row = stmt.get(this.name, normalizedTarget);
        if (row) {
            if (new Date() < new Date(row.expires_at)) {
                return JSON.parse(row.result_json);
            }
        }
        return null;
    }

    async setCache(normalizedTarget, result) {
        const now = new Date();
        const expires = new Date(now.getTime() + this.getCacheTTL() * 1000);
        
        db.prepare(`
            INSERT OR REPLACE INTO external_evidence_cache (
                id, provider, target, target_type, result_json, status, checked_at, expires_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            crypto.randomUUID(),
            this.name,
            normalizedTarget,
            'url_or_domain',
            JSON.stringify(result),
            result.status,
            result.checkedAt,
            expires.toISOString(),
            now.toISOString(),
            now.toISOString()
        );
    }

    async check(input) {
        const startTime = Date.now();
        const defaultResponse = {
            provider: this.name,
            status: 'ERROR',
            checkedAt: new Date().toISOString(),
            target: input,
            findings: [],
            sourceUrls: [],
            rawReference: null,
            error: null,
            latencyMs: 0
        };

        if (!this.isConfigured()) {
            defaultResponse.status = 'NOT_CONFIGURED';
            return defaultResponse;
        }

        if (!this.supports(input)) {
            defaultResponse.status = 'NOT_SUPPORTED';
            return defaultResponse;
        }

        if (this.checkCircuitBreaker()) {
            defaultResponse.status = 'RATE_LIMITED';
            defaultResponse.error = 'Circuit breaker active due to recent 429s.';
            return defaultResponse;
        }

        const normalizedTarget = this.normalizeTarget(input);
        const cached = await this.getCache(normalizedTarget);
        if (cached) {
            cached.latencyMs = Date.now() - startTime;
            cached.status = cached.status === 'RATE_LIMITED' ? 'AVAILABLE' : cached.status; // Prevent cached rate limits blocking info if we retry
            return cached;
        }

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.getTimeout());
            
            const result = await this.performCheck(input, normalizedTarget, controller.signal);
            clearTimeout(timeoutId);
            
            result.checkedAt = new Date().toISOString();
            result.latencyMs = Date.now() - startTime;
            
            if (result.status !== 'RATE_LIMITED' && result.status !== 'ERROR') {
                await this.setCache(normalizedTarget, result);
            } else if (result.status === 'RATE_LIMITED') {
                this.record429();
            }
            
            return result;
        } catch (error) {
            defaultResponse.status = error.name === 'AbortError' ? 'SOURCE_UNAVAILABLE' : 'ERROR';
            defaultResponse.error = error.message;
            defaultResponse.latencyMs = Date.now() - startTime;
            return defaultResponse;
        }
    }

    // To be overridden
    async performCheck(input, normalizedTarget, signal) {
        throw new Error('Not implemented');
    }
}

module.exports = BaseProvider;

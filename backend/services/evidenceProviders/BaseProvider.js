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
        } catch (e) { }
        return target.toLowerCase().trim();
    }

    async checkCircuitBreaker() {
        const row = await db.get('SELECT * FROM provider_usage WHERE provider = ?', this.name);
        if (row && row.count_429 > 0) {
            const last429 = new Date(row.last_429_at);
            const now = new Date();
            if (now - last429 < 15 * 60 * 1000) {
                return true;
            } else {
                await db.run('UPDATE provider_usage SET count_429 = 0 WHERE provider = ?', this.name);
            }
        }
        return false;
    }

    async record429() {
        await db.run('INSERT INTO provider_usage (provider) VALUES (?) ON CONFLICT (provider) DO NOTHING', this.name);
        await db.run('UPDATE provider_usage SET count_429 = count_429 + 1, last_429_at = ? WHERE provider = ?', new Date().toISOString(), this.name);
    }

    async getCache(normalizedTarget) {
        const row = await db.get(
            'SELECT * FROM external_evidence_cache WHERE provider = ? AND target = ? ORDER BY created_at DESC LIMIT 1',
            this.name,
            normalizedTarget
        );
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

        await db.run(`
            INSERT INTO external_evidence_cache (
                id, provider, target, target_type, result_json, status, checked_at, expires_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
                result_json = EXCLUDED.result_json,
                status = EXCLUDED.status,
                checked_at = EXCLUDED.checked_at,
                expires_at = EXCLUDED.expires_at,
                updated_at = EXCLUDED.updated_at
        `,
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

        if (await this.checkCircuitBreaker()) {
            defaultResponse.status = 'RATE_LIMITED';
            defaultResponse.error = 'Circuit breaker active due to recent 429s.';
            return defaultResponse;
        }

        const normalizedTarget = this.normalizeTarget(input);
        const cached = await this.getCache(normalizedTarget);
        if (cached) {
            cached.latencyMs = Date.now() - startTime;
            cached.status = cached.status === 'RATE_LIMITED' ? 'AVAILABLE' : cached.status;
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
                await this.record429();
            }

            return result;
        } catch (error) {
            defaultResponse.status = error.name === 'AbortError' ? 'SOURCE_UNAVAILABLE' : 'ERROR';
            defaultResponse.error = error.message;
            defaultResponse.latencyMs = Date.now() - startTime;
            return defaultResponse;
        }
    }

    async performCheck(input, normalizedTarget, signal) {
        throw new Error('Not implemented');
    }
}

module.exports = BaseProvider;

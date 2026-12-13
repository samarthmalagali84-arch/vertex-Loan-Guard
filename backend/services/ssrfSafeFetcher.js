/**
 * BorrowBeacon AI Expansion — SSRF-Safe External URL Fetcher & Policy Extractor
 *
 * Strictly enforces:
 *  - http/https only (no file://, ftp://, javascript:, data:, credentials)
 *  - Pre-flight DNS lookup rejecting loopback, private IPv4/IPv6, link-local / cloud metadata (169.254.169.254), CGNAT, multicast
 *  - Manual redirect inspection up to 3 hops verifying EVERY redirect target against the same IP/hostname rules
 *  - Size limit (3 MB) and strict timeout (12s)
 */

const dns = require('dns').promises;
const net = require('net');
const cheerio = globalThis.__BORROWBEACON_NODE_PACKAGES__?.cheerio || require('cheerio');

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 12000;

class SsrfValidationError extends Error {
    constructor(message, code = 'SSRF_BLOCKED', statusCode = 400) {
        super(message);
        this.name = 'SsrfValidationError';
        this.code = code;
        this.statusCode = statusCode;
    }
}

function isPrivateOrBlockedIpv4(ip) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10/8, 127/8 loopback
    if (a === 169 && b === 254) return true; // Link-local & AWS/GCP/Azure metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64/10
    if (a >= 224) return true; // Multicast & reserved
    if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
    return false;
}

function isPrivateOrBlockedIp(ip) {
    if (!ip) return true;
    let cleanIp = String(ip).trim().toLowerCase();
    if (cleanIp.includes('%')) cleanIp = cleanIp.split('%')[0];
    if (cleanIp.startsWith('::ffff:')) {
        cleanIp = cleanIp.slice(7);
    }
    const ver = net.isIP(cleanIp);
    if (ver === 4) return isPrivateOrBlockedIpv4(cleanIp);
    if (ver === 6) {
        if (cleanIp === '::1' || cleanIp === '::') return true;
        if (cleanIp.startsWith('fc') || cleanIp.startsWith('fd')) return true; // Unique local fc00::/7
        if (cleanIp.startsWith('fe8') || cleanIp.startsWith('fe9') || cleanIp.startsWith('fea') || cleanIp.startsWith('feb')) return true; // Link-local fe80::/10
        if (cleanIp.startsWith('ff')) return true; // Multicast
        return false;
    }
    return true;
}

async function validateAndResolvePublicUrl(rawUrl) {
    let parsed;
    try {
        parsed = new URL(String(rawUrl || '').trim());
    } catch {
        throw new SsrfValidationError('Invalid URL format. Please enter a full https:// or http:// URL.', 'INVALID_URL');
    }

    if (!['https:', 'http:'].includes(parsed.protocol)) {
        throw new SsrfValidationError(`Unsupported URL scheme (${parsed.protocol}). Only https:// and http:// URLs are permitted.`, 'UNSUPPORTED_SCHEME');
    }
    if (parsed.username || parsed.password) {
        throw new SsrfValidationError('URLs containing embedded credentials are not allowed.', 'SSRF_BLOCKED');
    }

    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
        throw new SsrfValidationError('Localhost and internal network hostnames are blocked for security.', 'SSRF_BLOCKED');
    }
    if (parsed.port && !['80', '443', ''].includes(parsed.port)) {
        throw new SsrfValidationError(`Custom port (${parsed.port}) is blocked for external URL fetching.`, 'SSRF_BLOCKED');
    }

    if (net.isIP(host)) {
        if (isPrivateOrBlockedIp(host)) {
            throw new SsrfValidationError('Private, loopback, or metadata IP addresses are blocked.', 'SSRF_BLOCKED');
        }
        return parsed;
    }

    let records;
    try {
        records = await dns.lookup(host, { all: true });
    } catch {
        throw new SsrfValidationError(`Domain could not be resolved: ${host}`, 'DNS_RESOLUTION_FAILED', 422);
    }
    if (!records || records.length === 0) {
        throw new SsrfValidationError(`No public IP addresses found for ${host}`, 'DNS_RESOLUTION_FAILED', 422);
    }
    for (const rec of records) {
        if (isPrivateOrBlockedIp(rec.address)) {
            throw new SsrfValidationError(`Blocked target: ${host} resolves to non-public IP range.`, 'SSRF_BLOCKED');
        }
    }
    return parsed;
}

function extractReadableTextFromHtml(html) {
    const $ = cheerio.load(html);
    const title = $('title').first().text().replace(/\s+/g, ' ').trim();
    $('script, style, noscript, svg, iframe, template, nav, footer').remove();

    const sections = [];
    let currentHeading = title || 'Privacy Policy';
    let currentLines = [];

    $('h1, h2, h3, h4, p, li').each((_, el) => {
        const tag = (el.tagName || '').toLowerCase();
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        if (!text || text.length < 3) return;
        if (/^h[1-4]$/.test(tag)) {
            if (currentLines.length > 0) {
                sections.push({ heading: currentHeading, text: currentLines.join('\n') });
                currentLines = [];
            }
            currentHeading = text;
        } else {
            currentLines.push(text);
        }
    });
    if (currentLines.length > 0) {
        sections.push({ heading: currentHeading, text: currentLines.join('\n') });
    }

    const fullText = sections
        .map((s) => `## ${s.heading}\n${s.text}`)
        .join('\n\n')
        .trim();

    return {
        title: title || 'Fetched Policy Document',
        sections,
        fullText: fullText || $('body').text().replace(/\s+/g, ' ').trim()
    };
}

async function fetchPublicPolicyUrl(rawUrl) {
    let currentUrl = (await validateAndResolvePublicUrl(rawUrl)).toString();

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
        let resp;
        try {
            resp = await fetch(currentUrl, {
                method: 'GET',
                redirect: 'manual',
                signal: controller.signal,
                headers: {
                    'User-Agent': 'BorrowBeacon-PrivacyDetective/1.0 (+https://borrowbeacon.app)',
                    'Accept': 'text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.5'
                }
            });
        } catch (err) {
            clearTimeout(timer);
            throw new SsrfValidationError(
                err?.name === 'AbortError'
                    ? 'Fetching the privacy policy URL timed out.'
                    : `Unable to fetch URL: ${err.message}`,
                'FETCH_FAILED',
                502
            );
        } finally {
            clearTimeout(timer);
        }

        if ([301, 302, 303, 307, 308].includes(resp.status)) {
            const loc = resp.headers.get('location');
            if (!loc) {
                throw new SsrfValidationError('Redirect response missing Location header.', 'INVALID_REDIRECT', 502);
            }
            const nextParsed = new URL(loc, currentUrl);
            await validateAndResolvePublicUrl(nextParsed.toString());
            currentUrl = nextParsed.toString();
            continue;
        }

        if (!resp.ok) {
            throw new SsrfValidationError(
                `Target URL returned HTTP ${resp.status}. You can paste the privacy policy text or upload its PDF directly instead.`,
                'UPSTREAM_HTTP_ERROR',
                422
            );
        }

        const contentType = String(resp.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('application/pdf')) {
            throw new SsrfValidationError(
                'This URL points directly to a PDF file. Download it and upload the PDF using the document upload control.',
                'PDF_URL_UPLOAD_REQUIRED',
                422
            );
        }

        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length > MAX_BYTES) {
            throw new SsrfValidationError('External page exceeded 3 MB maximum size.', 'CONTENT_TOO_LARGE', 413);
        }

        const rawText = buf.toString('utf8');
        if (contentType.includes('text/plain') || (!contentType.includes('html') && !/<html|<body|<p/i.test(rawText.slice(0, 500)))) {
            return {
                finalUrl: currentUrl,
                title: currentUrl,
                sections: [{ heading: 'Policy Text', text: rawText.trim() }],
                fullText: rawText.trim()
            };
        }

        const parsed = extractReadableTextFromHtml(rawText);
        if (!parsed.fullText || parsed.fullText.length < 40) {
            throw new SsrfValidationError(
                'Page returned very little readable text (it may require JavaScript rendering or block automated access). Please paste the privacy policy text directly.',
                'EMPTY_FETCHED_CONTENT',
                422
            );
        }

        return {
            finalUrl: currentUrl,
            ...parsed
        };
    }

    throw new SsrfValidationError('Too many redirects while fetching privacy policy URL.', 'TOO_MANY_REDIRECTS', 422);
}

module.exports = {
    SsrfValidationError,
    isPrivateOrBlockedIp,
    validateAndResolvePublicUrl,
    fetchPublicPolicyUrl
};

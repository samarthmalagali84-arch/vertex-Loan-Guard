const express = require('express');
const router = express.Router();
const db = require('../database/database');
const { assessLoanApplication } = require('../services/lenderVerificationEngine');
const { optionalAuth } = require('../middleware/auth');

/**
 * POST /api/scan & POST /api/scans
 * Analyzes a loan application, company, website, package, or offer.
 */
router.post('/', optionalAuth, async (req, res) => {
    try {
        const {
            appName,
            query,
            lenderName,
            websiteUrl,
            playStoreUrl,
            packageName,
            url,
            rawLoanOfferText,
            offerDetails,
            userId
        } = req.body || {};

        const resolvedAppOrQuery = appName || (typeof query === 'string' && !/^https?:\/\//i.test(query) ? query : '');
        const resolvedQueryUrl = !url && !websiteUrl && !playStoreUrl && typeof query === 'string' && /^https?:\/\//i.test(query) ? query : null;

        const effectiveUserId = req.user ? req.user.id : (userId || 'guest-user');
        const effectiveUrl = websiteUrl || playStoreUrl || url || resolvedQueryUrl;
        const effectiveOffer = rawLoanOfferText || (typeof offerDetails === 'string' ? offerDetails : (offerDetails && typeof offerDetails === 'object' && Object.keys(offerDetails).length > 0 ? JSON.stringify(offerDetails) : ''));

        if (!resolvedAppOrQuery && !lenderName && !packageName && !effectiveUrl && !effectiveOffer) {
            return res.status(400).json({
                error: 'INPUT_REQUIRED',
                message: 'Please provide at least a loan app name, company name, website/Play Store URL, or loan offer details.'
            });
        }

        const scanResult = await assessLoanApplication({
            appName: resolvedAppOrQuery || (lenderName ? lenderName : ''),
            lenderName,
            websiteUrl: effectiveUrl && !effectiveUrl.includes('play.google.com') ? effectiveUrl : null,
            playStoreUrl: effectiveUrl && effectiveUrl.includes('play.google.com') ? effectiveUrl : null,
            packageName,
            rawLoanOfferText: effectiveOffer,
            userId: effectiveUserId
        });

        // Provide both comprehensive flat schema AND backwards-compatible nested schema
        return res.json({
            success: true,
            ...scanResult,

            // Backwards compatibility layer for legacy components
            appProfile: {
                name: scanResult.appName,
                package: scanResult.packageName || 'Not provided',
                developer: scanResult.companyAndLenderDetails?.developer || scanResult.companyAndLenderDetails?.ownerLsp || 'Unspecified',
                developerWebsite: scanResult.companyAndLenderDetails?.officialWebsite || 'Not available',
                developerEmail: scanResult.companyAndLenderDetails?.developerEmail || 'Not available',
                category: 'Finance',
                platform: 'Android / Web'
            },
            trustSnapshot: {
                regulatory: scanResult.verificationStatus,
                lender: scanResult.companyAndLenderDetails?.legalLenderName,
                lenderType: scanResult.companyAndLenderDetails?.entityType,
                finalScore: scanResult.riskScore,
                overallRiskCategory: scanResult.riskClassification,
                riskSignals: scanResult.riskFactorBreakdown.map(f => ({
                    signal: f.category,
                    status: f.status,
                    reason: f.reason,
                    source: 'VERTEX Risk Engine'
                })),
                explanation: scanResult.recommendationDetails?.summary,
                recommendations: scanResult.recommendationDetails?.nextSteps || []
            }
        });
    } catch (err) {
        console.error("[SCAN ROUTE ERROR]:", err);
        return res.status(500).json({
            error: 'SCAN_FAILED',
            message: err.message || 'An unexpected error occurred while assessing the application.'
        });
    }
});

/**
 * GET /api/scans/history
 * Retrieve recent scan records
 */
router.get('/history', async (req, res) => {
    try {
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
        const rows = await db.prepare(`
            SELECT id, user_id, app_name, package_name, input_query, input_type,
                   risk_score, risk_band, risk_classification, verification_status,
                   evidence_coverage, recommendation, scan_timestamp, created_at
            FROM scans
            ORDER BY created_at DESC
            LIMIT ?
        `).all(limit);

        res.json({
            success: true,
            count: rows.length,
            scans: rows
        });
    } catch (err) {
        res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

/**
 * GET /api/scans/app-icon
 * Same-origin proxy for allowlisted Play Store / App Store icon CDNs so strict browser privacy shields do not break verified app icons.
 */
const ALLOWED_ICON_HOSTS = new Set([
    'play-lh.googleusercontent.com',
    'lh3.googleusercontent.com',
    'lh4.googleusercontent.com',
    'lh5.googleusercontent.com',
    'lh6.googleusercontent.com',
    'is1-ssl.mzstatic.com',
    'is2-ssl.mzstatic.com',
    'is3-ssl.mzstatic.com',
    'is4-ssl.mzstatic.com',
    'is5-ssl.mzstatic.com'
]);

router.get('/app-icon', async (req, res) => {
    try {
        const rawUrl = String(req.query.url || '').trim();
        if (!rawUrl) {
            return res.status(400).json({ error: 'ICON_URL_REQUIRED' });
        }
        let parsed;
        try {
            parsed = new URL(rawUrl);
        } catch {
            return res.status(400).json({ error: 'INVALID_ICON_URL' });
        }
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !ALLOWED_ICON_HOSTS.has(parsed.hostname.toLowerCase())) {
            return res.status(403).json({ error: 'DISALLOWED_ICON_HOST' });
        }

        const fetchIconWithRetry = async () => {
            for (let attempt = 0; attempt < 2; attempt++) {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 9000);
                try {
                    const upstream = await fetch(parsed.toString(), {
                        signal: controller.signal,
                        headers: {
                            'Accept': 'image/avif,image/webp,image/png,image/*,*/*;q=0.8',
                            'User-Agent': 'Mozilla/5.0'
                        }
                    });
                    if (upstream.ok || attempt === 1) {
                        return upstream;
                    }
                } catch (fetchErr) {
                    if (attempt === 1) throw fetchErr;
                } finally {
                    clearTimeout(timer);
                }
            }
            return null;
        };

        const upstream = await fetchIconWithRetry();
        if (!upstream || !upstream.ok) {
            return res.status(404).json({ error: 'ICON_FETCH_FAILED', status: upstream?.status || 504 });
        }
        const contentType = upstream.headers.get('content-type') || '';
        if (!contentType.toLowerCase().startsWith('image/')) {
            return res.status(415).json({ error: 'INVALID_ICON_MIME' });
        }
        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length === 0 || buf.length > 2 * 1024 * 1024) {
            return res.status(413).json({ error: 'ICON_SIZE_EXCEEDED' });
        }
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(buf);
    } catch {
        return res.status(404).json({ error: 'ICON_UNAVAILABLE' });
    }
});

/**
 * GET /api/scans/:id
 * Retrieve a specific scan by ID
 */
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const row = await db.prepare('SELECT * FROM scans WHERE id = ?').get(id);

        if (!row) {
            return res.status(404).json({ error: 'NOT_FOUND', message: 'Scan record not found.' });
        }

        const scan = {
            scanId: row.id,
            userId: row.user_id,
            appName: row.app_name,
            packageName: row.package_name,
            inputQuery: row.input_query,
            inputType: row.input_type,
            companyAndLenderDetails: JSON.parse(row.company_and_lender_details || '{}'),
            riskScore: row.risk_score,
            riskBand: row.risk_band,
            riskClassification: row.risk_classification,
            riskFactorBreakdown: JSON.parse(row.risk_factor_breakdown || '[]'),
            verificationStatus: row.verification_status,
            evidenceCoverage: row.evidence_coverage,
            evidenceSources: JSON.parse(row.evidence_and_source_urls || '[]'),
            loanOfferAnalysis: JSON.parse(row.loan_offer_analysis || '{}'),
            recommendation: row.recommendation,
            recommendationDetails: JSON.parse(row.recommendation_details || '{}'),
            scanTimestamp: row.scan_timestamp,
            createdAt: row.created_at
        };

        res.json({
            success: true,
            scan
        });
    } catch (err) {
        res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

module.exports = router;

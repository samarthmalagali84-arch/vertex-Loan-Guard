const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');

// Rate limiting map
const reportRateLimits = new Map();
const REPORT_WINDOW_MS = 60 * 1000;
const MAX_REPORTS_PER_WINDOW = 3;

function isRateLimited(ip) {
    const now = Date.now();
    const entry = reportRateLimits.get(ip) || { count: 0, resetAt: now + REPORT_WINDOW_MS };
    if (now > entry.resetAt) {
        entry.count = 1;
        entry.resetAt = now + REPORT_WINDOW_MS;
    } else {
        entry.count += 1;
    }
    reportRateLimits.set(ip, entry);
    return entry.count > MAX_REPORTS_PER_WINDOW;
}

/**
 * POST /api/reports
 * Submit suspicious loan application report.
 */
router.post('/', async (req, res) => {
    const clientIp = req.ip || req.connection.remoteAddress || '127.0.0.1';
    if (isRateLimited(clientIp)) {
        return res.status(429).json({
            error: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many reports submitted from this network. Please wait a minute before submitting again.'
        });
    }

    const {
        appName, app_name,
        packageName, package_name,
        storeUrl, store_url, website,
        developer, lender,
        reason, concernType, concern_type,
        amountInvolved, amount_involved,
        harassment, is_harassment,
        description, evidenceText, evidence_text
    } = req.body;

    const rawAppName = appName || app_name;
    const rawConcern = reason || concernType || concern_type;

    if (!rawAppName || String(rawAppName).trim().length < 2) {
        return res.status(400).json({ error: 'INVALID_INPUT', message: 'Application name is required (minimum 2 characters).' });
    }

    if (!rawConcern || String(rawConcern).trim().length < 2) {
        return res.status(400).json({ error: 'INVALID_INPUT', message: 'Reason / concern type is required.' });
    }

    // Sanitize fields
    const cleanAppName = String(rawAppName).trim().slice(0, 150);
    const cleanConcern = String(rawConcern).trim().slice(0, 100);
    const cleanPkg = (packageName || package_name || '').trim().slice(0, 150) || null;
    const cleanUrl = (storeUrl || store_url || website || '').trim().slice(0, 500) || null;
    const cleanDev = (developer || '').trim().slice(0, 150);
    const cleanLender = (lender || '').trim().slice(0, 150);
    const cleanDesc = (description || '').trim().slice(0, 2000);
    const cleanEvidence = (evidenceText || evidence_text || '').trim().slice(0, 1000);

    const amountNum = Math.max(0, parseFloat(amountInvolved || amount_involved) || 0);
    const harassmentFlag = (harassment === 1 || harassment === '1' || harassment === true || is_harassment === 1 || is_harassment === true) ? 1 : 0;

    const reportId = 'LG-REP-' + new Date().getFullYear() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const now = new Date().toISOString();
    const ipHash = crypto.createHash('sha256').update(clientIp + 'SCAMSCOPE_SALT').digest('hex').substring(0, 16);

    try {
        // Check for duplicate recent submission of same app + concern from same IP hash
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        const existingRecent = await db.prepare(`
            SELECT id FROM user_reports
            WHERE app_name = ? AND concern_type = ? AND ip_hash = ?
              AND created_at > ?
            LIMIT 1
        `).get(cleanAppName, cleanConcern, ipHash, fiveMinutesAgo);

        if (existingRecent) {
            return res.status(409).json({
                error: 'DUPLICATE_REPORT',
                message: 'A report for this application was already submitted recently from your session.',
                reportId: existingRecent.id
            });
        }

        // Insert into user_reports
        await db.prepare(`
            INSERT INTO user_reports (
                id, app_name, package_name, store_url,
                concern_type, amount_involved, is_harassment,
                description, evidence_text, status,
                report_date, ip_hash, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED_PENDING_REVIEW', ?, ?, ?)
        `).run(
            reportId, cleanAppName, cleanPkg, cleanUrl,
            cleanConcern, amountNum, harassmentFlag,
            cleanDesc, cleanEvidence, now, ipHash, now
        );

        // Also insert into scam_reports for backward compatibility with legacy endpoints/tests
        await db.prepare(`
            INSERT INTO scam_reports (
                id, app_name, developer, website, lender, reason,
                amount_involved, report_date, harassment, description
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            reportId, cleanAppName, cleanDev, cleanUrl || '', cleanLender,
            cleanConcern, amountNum, now, harassmentFlag, cleanDesc
        );

        res.status(201).json({
            success: true,
            reportId,
            status: 'UNVERIFIED_PENDING_REVIEW',
            message: 'Report logged securely into the community accountability queue. All submissions remain unverified until reviewed.',
            submittedAt: now
        });
    } catch (err) {
        res.status(500).json({ error: 'DATABASE_ERROR', message: 'Database error while saving report: ' + err.message });
    }
});

/**
 * GET /api/reports/:id
 * Retrieve sanitized report status without disclosing private reporter info.
 */
router.get('/:id', async (req, res) => {
    try {
        const id = String(req.params.id || '').trim();
        const report = await db.prepare(`
            SELECT id, app_name, package_name, concern_type, amount_involved, is_harassment, status, report_date
            FROM user_reports
            WHERE id = ?
        `).get(id);

        if (report) {
            return res.json({
                reportId: report.id,
                appName: report.app_name,
                packageName: report.package_name,
                concernType: report.concern_type,
                amountInvolved: report.amount_involved,
                harassmentReported: Boolean(report.is_harassment),
                status: report.status,
                reportDate: report.report_date,
                notice: 'Community reports represent allegations and are classified as unverified until corroborating regulatory evidence is established.'
            });
        }

        // Legacy fallback
        const legacyReport = await db.prepare("SELECT * FROM scam_reports WHERE id = ?").get(id);
        if (legacyReport) {
            return res.json({
                reportId: legacyReport.id,
                appName: legacyReport.app_name,
                reason: legacyReport.reason,
                status: 'UNVERIFIED_RECORD',
                reportDate: legacyReport.report_date
            });
        }

        res.status(404).json({ error: 'NOT_FOUND', message: 'Report ID not found in database.' });
    } catch (err) {
        res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

module.exports = router;

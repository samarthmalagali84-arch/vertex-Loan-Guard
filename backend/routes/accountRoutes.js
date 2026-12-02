const express = require('express');
const router = express.Router();
const db = require('../database/database');

/**
 * GET /api/account/summary
 * Aggregates all user activity across modules.
 */
router.get('/summary', async (req, res) => {
    try {
        const userId = req.query.userId || 'guest-user';

        const totalScans = (await db.prepare("SELECT count(*) as count FROM scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalMessageScans = (await db.prepare("SELECT count(*) as count FROM message_scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalApkScans = (await db.prepare("SELECT count(*) as count FROM apk_scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalCallChecks = (await db.prepare("SELECT count(*) as count FROM call_scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalReports = (await db.prepare("SELECT count(*) as count FROM user_reports WHERE user_id = ?").get(userId))?.count || 0;
        const totalApplications = (await db.prepare("SELECT count(*) as count FROM loan_applications WHERE user_id = ?").get(userId))?.count || 0;

        const recentScans = await db.prepare("SELECT id, app_name, risk_score, risk_band, verification_status, created_at FROM scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(userId);
        const recentMessages = await db.prepare("SELECT id, channel, classification, risk_score, risk_band, created_at FROM message_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(userId);
        const recentApks = await db.prepare("SELECT id, app_name, package_name, risk_score, risk_band, created_at FROM apk_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(userId);
        const recentReports = await db.prepare("SELECT id, category, target_name, official_portal, status, created_at FROM user_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(userId);
        const recentApplications = await db.prepare("SELECT application_id, loan_type, applicant_name, requested_amount, status, created_at FROM loan_applications WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(userId);

        res.json({
            userId,
            stats: {
                totalScans,
                totalMessageScans,
                totalApkScans,
                totalCallChecks,
                totalReports,
                totalApplications,
                totalActivities: totalScans + totalMessageScans + totalApkScans + totalCallChecks + totalReports + totalApplications
            },
            recentActivity: {
                scans: recentScans,
                messages: recentMessages,
                apks: recentApks,
                reports: recentReports,
                applications: recentApplications
            },
            privacyNotice: 'VERTEX stores your security scans and demo applications in the configured database. You can export or delete all stored data at any time.'
        });
    } catch (err) {
        res.status(500).json({ error: 'ACCOUNT_SUMMARY_FAILED', message: err.message });
    }
});

/**
 * DELETE /api/account/data
 * Erases user data on demand for privacy compliance.
 */
router.delete('/data', async (req, res) => {
    try {
        const userId = req.body?.userId || 'guest-user';

        await db.prepare("DELETE FROM scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM message_scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM apk_scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM call_scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM user_reports WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM loan_applications WHERE user_id = ?").run(userId);

        res.json({
            success: true,
            message: 'All your stored security scans, fraud reports, and loan applications have been permanently deleted.'
        });
    } catch (err) {
        res.status(500).json({ error: 'DATA_PURGE_FAILED', message: err.message });
    }
});

module.exports = router;

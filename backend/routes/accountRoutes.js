const express = require('express');
const router = express.Router();
const db = require('../database/database');
const { requireAuth } = require('../middleware/auth');

/**
 * GET /api/account/summary
 * Aggregates authenticated user activity across all BorrowBeacon modules without exposing other users.
 */
router.get('/summary', requireAuth, async (req, res) => {
    try {
        const userId = req.user.id;

        const totalScans = (await db.prepare("SELECT count(*) as count FROM scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalMessageScans = (await db.prepare("SELECT count(*) as count FROM message_scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalApkScans = (await db.prepare("SELECT count(*) as count FROM apk_scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalCallChecks = (await db.prepare("SELECT count(*) as count FROM call_scans WHERE user_id = ?").get(userId))?.count || 0;
        const totalReports = (await db.prepare("SELECT count(*) as count FROM user_reports WHERE user_id = ?").get(userId))?.count || 0;
        const totalApplications = (await db.prepare("SELECT count(*) as count FROM loan_applications WHERE user_id = ?").get(userId))?.count || 0;

        const recentScans = await db.prepare("SELECT id, app_name, package_name, risk_score, risk_band, risk_classification, verification_status, recommendation, created_at FROM scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 10").all(userId);
        const recentMessages = await db.prepare("SELECT id, channel, classification, risk_score, risk_band, created_at FROM message_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 8").all(userId);
        const recentApks = await db.prepare("SELECT id, app_name, package_name, risk_score, risk_band, created_at FROM apk_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 8").all(userId);
        const recentCalls = await db.prepare("SELECT id, phone_number, caller_claim, call_category, risk_level, created_at FROM call_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 8").all(userId);
        const recentReports = await db.prepare("SELECT id, category, target_name, official_portal, status, created_at FROM user_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 8").all(userId);
        const recentApplications = await db.prepare("SELECT application_id, loan_type, applicant_name, requested_amount, partner_name, actual_lender, eligibility_score, affordability_band, status, created_at FROM loan_applications WHERE user_id = ? ORDER BY created_at DESC LIMIT 15").all(userId);

        res.json({
            userId,
            authenticated: true,
            user: req.user,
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
                calls: recentCalls,
                reports: recentReports,
                applications: recentApplications
            },
            privacyNotice: 'BorrowBeacon stores your security scans and saved loan enquiries privately in your configured account. You can remove stored records at any time.'
        });
    } catch (err) {
        res.status(500).json({ error: 'ACCOUNT_SUMMARY_FAILED', message: err.message });
    }
});

/**
 * DELETE /api/account/data
 * Erases authenticated user's activity data on demand for privacy compliance.
 */
router.delete('/data', requireAuth, async (req, res) => {
    try {
        const userId = req.user.id;

        await db.prepare("DELETE FROM scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM message_scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM apk_scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM call_scans WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM user_reports WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM loan_applications WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM student_loan_applications WHERE user_id = ?").run(userId);
        await db.prepare("DELETE FROM personal_loan_applications WHERE user_id = ?").run(userId);

        res.json({
            success: true,
            message: 'All your stored security scans, fraud dossiers, and loan enquiries have been permanently deleted.'
        });
    } catch (err) {
        res.status(500).json({ error: 'DATA_PURGE_FAILED', message: err.message });
    }
});

module.exports = router;

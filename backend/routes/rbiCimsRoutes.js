/**
 * BorrowBeacon — Official RBI CIMS DLA Whitelist & Sync Routes (/api/rbi-cims)
 */

const express = require('express');
const router = express.Router();
const rbiCimsService = require('../services/rbiCimsScraperService');

router.get('/status', async (req, res) => {
    try {
        const summary = await rbiCimsService.getCimsStatusSummary();
        return res.json(summary);
    } catch (err) {
        return res.status(500).json({ error: 'RBI_CIMS_STATUS_FAILED', message: err.message });
    }
});

router.post('/sync', async (req, res) => {
    try {
        const report = await rbiCimsService.syncLiveCimsRegistry();
        return res.json(report);
    } catch (err) {
        return res.status(500).json({ error: 'RBI_CIMS_SYNC_FAILED', message: err.message });
    }
});

router.get('/verify', async (req, res) => {
    try {
        const q = String(req.query.q || '').trim();
        const pkg = String(req.query.package || req.query.packageName || '').trim();
        const lender = String(req.query.lender || '').trim();
        if (!q && !pkg && !lender) {
            return res.status(400).json({
                error: 'INPUT_REQUIRED',
                message: 'Provide an app name (q) or Android package ID (package) to verify against RBI CIMS registers.'
            });
        }
        const verification = await rbiCimsService.verifyPackageAgainstRbiCims({
            appName: q,
            packageName: pkg || (/^[a-z][a-z0-9_]*(\.[a-z0-9_]+){2,}$/i.test(q) ? q : ''),
            lenderName: lender
        });
        return res.json(verification);
    } catch (err) {
        return res.status(500).json({ error: 'RBI_CIMS_VERIFY_FAILED', message: err.message });
    }
});

module.exports = router;

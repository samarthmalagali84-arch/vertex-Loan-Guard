/**
 * BorrowBeacon — Feature 8: Scam Awareness Training Routes (`/api/awareness`)
 */

const express = require('express');
const router = express.Router();
const { optionalAuth, requireAuth } = require('../middleware/auth');
const awarenessService = require('../services/awarenessService');

router.get('/curriculum', optionalAuth, async (req, res) => {
    try {
        const data = await awarenessService.getUserProgress(req.user?.id || null);
        return res.json(data);
    } catch (err) {
        console.error('[AWARENESS_CURRICULUM_ERR]', err.message);
        return res.status(500).json({ error: 'Unable to load scam awareness curriculum.' });
    }
});

router.post('/quiz/submit', requireAuth, async (req, res) => {
    try {
        const result = await awarenessService.submitModuleQuiz(req.user.id, req.body || {}, req.ip);
        return res.json(result);
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
});

router.post('/certificate/issue', requireAuth, async (req, res) => {
    try {
        const holderName = req.body?.holderName || req.user.fullName || req.user.firstName || 'BorrowBeacon User';
        const cert = await awarenessService.issueCertificateForUser(req.user.id, holderName, req.ip);
        return res.status(201).json({ certificate: cert });
    } catch (err) {
        return res.status(err.statusCode || 400).json({ error: err.message });
    }
});

router.get('/certificate/pdf', requireAuth, async (req, res) => {
    try {
        const { pdfBuffer, certCode } = await awarenessService.exportCertificatePdf(req.user.id, req.ip);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-Awareness-Certificate-${certCode}.pdf"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(pdfBuffer);
    } catch (err) {
        return res.status(err.statusCode || 400).json({ error: err.message });
    }
});

module.exports = router;

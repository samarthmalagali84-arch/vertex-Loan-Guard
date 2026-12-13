/**
 * BorrowBeacon — Feature 4: Personal Threat History Routes (`/api/threat-history`)
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const threatHistoryService = require('../services/threatHistoryService');

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const result = await threatHistoryService.getPersonalThreatHistory(req.user.id, req.query || {});
        return res.json(result);
    } catch (err) {
        console.error('[THREAT_HISTORY_GET_ERR]', err.message);
        return res.status(500).json({ error: 'Unable to load personal threat history.' });
    }
});

router.patch('/status', async (req, res) => {
    try {
        const result = await threatHistoryService.updateThreatIncidentStatus(req.user.id, req.body || {}, req.ip);
        if (result.status !== 200) {
            return res.status(result.status).json({ error: result.message, code: result.error });
        }
        return res.json(result.updated);
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
});

router.get('/export/pdf', async (req, res) => {
    try {
        const { pdfBuffer, reportId } = await threatHistoryService.exportThreatHistoryPdf(req.user.id, req.query || {}, req.ip);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-Threat-History-${reportId}.pdf"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(pdfBuffer);
    } catch (err) {
        console.error('[THREAT_HISTORY_PDF_ERR]', err.message);
        return res.status(500).json({ error: 'Failed to export threat history PDF.' });
    }
});

module.exports = router;

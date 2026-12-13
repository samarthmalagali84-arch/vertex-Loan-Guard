/**
 * BorrowBeacon — Feature 6: Relationship Graph Routes (`/api/graph`)
 */

const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/auth');
const graphService = require('../services/relationshipGraphService');

router.use(optionalAuth);

router.get('/explore', async (req, res) => {
    try {
        const result = await graphService.exploreGraph({
            userId: req.user?.id || null,
            query: req.query.q || '',
            nodeType: req.query.type || '',
            attribution: req.query.attribution || 'ALL',
            scope: req.query.scope || 'ALL',
            limit: req.query.limit
        });
        return res.json(result);
    } catch (err) {
        console.error('[GRAPH_EXPLORE_ERR]', err.message);
        return res.status(500).json({ error: 'Failed to load relationship graph.' });
    }
});

router.get('/node', async (req, res) => {
    try {
        const detail = await graphService.getNodeDetail({
            userId: req.user?.id || null,
            type: req.query.type,
            key: req.query.key
        });
        return res.json(detail);
    } catch (err) {
        return res.status(500).json({ error: 'Failed to inspect entity node.' });
    }
});

router.get('/export/pdf', async (req, res) => {
    try {
        const { pdfBuffer, reportId } = await graphService.exportGraphPdf({
            userId: req.user?.id || null,
            query: req.query.q || '',
            ip: req.ip
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-Relationship-Graph-${reportId}.pdf"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(pdfBuffer);
    } catch (err) {
        return res.status(500).json({ error: 'Failed to export graph summary PDF.' });
    }
});

module.exports = router;

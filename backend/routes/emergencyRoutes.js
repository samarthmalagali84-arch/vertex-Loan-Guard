/**
 * BorrowBeacon — Feature 7: Emergency Assistant Routes (`/api/emergency`)
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const emergencyService = require('../services/emergencyService');

router.get('/guidance', (req, res) => {
    const incidentType = req.query.type || 'RECOVERY_HARASSMENT';
    const physicalDanger = req.query.physicalDanger === '1' || req.query.physicalDanger === 'true';
    return res.json(emergencyService.getTriageGuidance({ incidentType, physicalDanger }));
});

router.get('/incidents', requireAuth, async (req, res) => {
    try {
        const incidents = await emergencyService.listUserIncidents(req.user.id);
        return res.json({ incidents });
    } catch (err) {
        return res.status(500).json({ error: 'Unable to load emergency cases.' });
    }
});

router.post('/incidents', requireAuth, async (req, res) => {
    try {
        const incident = await emergencyService.createEmergencyIncident(req.user.id, req.body || {}, req.ip);
        return res.status(201).json({ incident });
    } catch (err) {
        return res.status(err.statusCode || 400).json({ error: err.message });
    }
});

router.get('/incidents/:id', requireAuth, async (req, res) => {
    try {
        const check = await emergencyService.getIncidentForUser(req.params.id, req.user.id, req.ip);
        if (check.status !== 200) return res.status(check.status).json({ error: check.message, code: check.error });
        return res.json({ incident: check.formatted });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to load emergency case.' });
    }
});

router.patch('/incidents/:id', requireAuth, async (req, res) => {
    try {
        const result = await emergencyService.updateEmergencyIncident(req.params.id, req.user.id, req.body || {}, req.ip);
        if (result.status !== 200) return res.status(result.status).json({ error: result.message, code: result.error });
        return res.json({ incident: result.incident });
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
});

router.get('/incidents/:id/pdf', requireAuth, async (req, res) => {
    try {
        const result = await emergencyService.exportEmergencyDossierPdf(req.params.id, req.user.id, req.ip);
        if (result.status !== 200) return res.status(result.status).json({ error: result.message, code: result.error });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-Emergency-Dossier-${result.reportId}.pdf"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(result.pdfBuffer);
    } catch (err) {
        return res.status(500).json({ error: 'Failed to export emergency dossier PDF.' });
    }
});

router.get('/incidents/:id/bb-ai-prompt', requireAuth, async (req, res) => {
    try {
        const check = await emergencyService.getIncidentForUser(req.params.id, req.user.id, req.ip);
        if (check.status !== 200) return res.status(check.status).json({ error: check.message, code: check.error });
        const inc = check.formatted;
        const prompt = `Emergency Incident Assistance Request (${inc.incidentType}): ${inc.title}. ${inc.suspectedEntity ? `Suspected app/lender: ${inc.suspectedEntity}. ` : ''}${inc.physicalDanger ? 'User indicated immediate physical threat. ' : ''}Narrative: ${(inc.narrative || '').slice(0, 500)}. Please provide practical, legally accurate next steps in India and cite official reporting channels (1930 / cybercrime.gov.in / cms.rbi.org.in).`;
        return res.json({
            prompt,
            href: `/bb-ai?prompt=${encodeURIComponent(prompt)}`
        });
    } catch (err) {
        return res.status(500).json({ error: 'Failed to prepare BB-AI handoff.' });
    }
});

module.exports = router;

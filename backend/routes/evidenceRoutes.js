/**
 * BorrowBeacon — Feature 3: Evidence Vault API Routes (`/api/evidence`)
 * All endpoints strictly require authentication and enforce user_id isolation.
 */

const express = require('express');
const fs = require('fs');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const {
    parseMultipartRequest,
    getPrivateDocumentForUser,
    DocumentValidationError
} = require('../services/sharedDocumentService');
const { checkAndIncrementQuota, recordAuditLog } = require('../services/auditAndQuotaService');
const evidenceVaultService = require('../services/evidenceVaultService');

function sendSafeError(res, err) {
    if (err instanceof DocumentValidationError) {
        return res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
    console.error('[EVIDENCE_VAULT_ERR]', err.message);
    return res.status(500).json({ error: 'Evidence vault request failed cleanly.', code: 'INTERNAL_ERROR' });
}

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const result = await evidenceVaultService.listUserEvidence(req.user.id, req.query || {});
        return res.json(result);
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.post('/upload', async (req, res) => {
    try {
        const quota = await checkAndIncrementQuota({
            userId: req.user.id,
            bucket: 'EVIDENCE_UPLOAD',
            maxDaily: 60
        });
        if (!quota.allowed) return res.status(429).json({ error: quota.message, code: 'QUOTA_EXCEEDED' });

        const { fields, files } = await parseMultipartRequest(req);
        const file = files[0];
        if (!file) return res.status(400).json({ error: 'Attach a screenshot, PDF, audio clip, TXT, or APK file.', code: 'MISSING_FILE' });

        const saved = await evidenceVaultService.saveUploadedEvidence({
            userId: req.user.id,
            file,
            fields,
            ip: req.ip
        });
        return res.status(201).json({ item: saved, quota });
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.post('/item', async (req, res) => {
    try {
        const saved = await evidenceVaultService.saveStructuredEvidence({
            userId: req.user.id,
            body: req.body || {},
            ip: req.ip
        });
        return res.status(201).json({ item: saved });
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.get('/export/pdf', async (req, res) => {
    try {
        const ids = req.query.ids ? String(req.query.ids).split(',').filter(Boolean) : [];
        const { pdfBuffer, reportId } = await evidenceVaultService.exportEvidencePdf(req.user.id, ids, req.ip);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-Evidence-Vault-${reportId}.pdf"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(pdfBuffer);
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.get('/:id', async (req, res) => {
    try {
        const check = await evidenceVaultService.getEvidenceItemForUser(req.params.id, req.user.id, req.ip);
        if (check.status !== 200) return res.status(check.status).json({ error: check.message, code: check.error });
        return res.json({ item: check.formatted });
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.post('/:id/verify', async (req, res) => {
    try {
        const result = await evidenceVaultService.verifyEvidenceIntegrity(req.params.id, req.user.id, req.ip);
        if (result.status !== 200) return res.status(result.status).json({ error: result.message, code: result.error });
        return res.json({ verification: result.verification, item: result.item });
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.patch('/:id', async (req, res) => {
    try {
        const result = await evidenceVaultService.updateEvidenceMetadata(req.params.id, req.user.id, req.body || {}, req.ip);
        if (result.status !== 200) return res.status(result.status).json({ error: result.message, code: result.error });
        return res.json({ item: result.item });
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.get('/:id/file', async (req, res) => {
    try {
        const check = await evidenceVaultService.getEvidenceItemForUser(req.params.id, req.user.id, req.ip);
        if (check.status !== 200) return res.status(check.status).json({ error: check.message, code: check.error });

        const item = check.row;
        if (!item.document_id) {
            return res.status(404).json({ error: 'This structured evidence record does not contain a binary file.', code: 'NO_BINARY_FILE' });
        }
        const docCheck = await getPrivateDocumentForUser(item.document_id, req.user.id, req.ip);
        if (docCheck.status !== 200) return res.status(docCheck.status).json({ error: docCheck.message, code: docCheck.error });

        await recordAuditLog({
            userId: req.user.id,
            module: 'EVIDENCE_VAULT',
            action: req.query.download === '1' ? 'DOWNLOAD_EVIDENCE_FILE' : 'PREVIEW_EVIDENCE_FILE',
            resourceId: item.id,
            ip: req.ip
        });

        const isApk = docCheck.doc.mime_type === 'application/vnd.android.package-archive';
        const forceDownload = req.query.download === '1' || isApk;
        const safeName = String(item.original_filename || `evidence-${item.id}`).replace(/[^a-zA-Z0-9._-]/g, '_');

        res.setHeader('Content-Type', docCheck.doc.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `${forceDownload ? 'attachment' : 'inline'}; filename="${safeName}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self';");
        return docCheck.buffer ? res.send(docCheck.buffer) : fs.createReadStream(docCheck.fullPath).pipe(res);
    } catch (err) {
        return sendSafeError(res, err);
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const result = await evidenceVaultService.deleteEvidenceItem(req.params.id, req.user.id, req.ip);
        if (result.status !== 200) return res.status(result.status).json({ error: result.message || 'Not found', code: result.error });
        return res.json({ deleted: true });
    } catch (err) {
        return sendSafeError(res, err);
    }
});

module.exports = router;

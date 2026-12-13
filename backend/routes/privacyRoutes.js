/**
 * BorrowBeacon — Feature 2: Privacy Detective API Routes (/api/privacy)
 * Supports URL (SSRF-safe), PDF/DOCX/TXT/Image upload (private isolated vault), and pasted text.
 */

const express = require('express');
const router = express.Router();
const db = require('../database/database');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { checkAndIncrementQuota, recordAuditLog } = require('../services/auditAndQuotaService');
const { fetchPublicPolicyUrl, SsrfValidationError } = require('../services/ssrfSafeFetcher');
const {
    parseMultipartRequest,
    ingestUploadedDocument,
    deletePrivateDocumentForUser,
    generateReportPdfBuffer,
    DocumentValidationError
} = require('../services/sharedDocumentService');
const { analyzePrivacyPolicy } = require('../services/privacyDetectiveService');

function parsePrivacyRow(row) {
    if (!row) return null;
    const safeParse = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
    return {
        id: row.id,
        userId: row.user_id,
        documentId: row.document_id,
        persisted: true,
        sourceType: row.source_type,
        sourceUrl: row.source_url,
        appName: row.app_name,
        packageName: row.package_name,
        title: row.title,
        overallRiskScore: row.overall_risk_score,
        riskBand: row.risk_band,
        status: row.status,
        disclosures: safeParse(row.disclosures_json, {}),
        permissionsComparison: safeParse(row.permissions_comparison_json, []),
        findings: safeParse(row.findings_json, []),
        uncertaintyNotes: safeParse(row.uncertainty_notes_json, []),
        aiMeta: {
            used: Boolean(row.ai_model_used),
            provider: row.ai_provider_used,
            model: row.ai_model_used
        },
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

router.post('/analyze', optionalAuth, async (req, res) => {
    try {
        const userId = req.user ? req.user.id : null;
        const quotaUser = userId || req.ip || 'guest';
        const quota = await checkAndIncrementQuota({ userId: quotaUser, bucket: 'PRIVACY_DETECTIVE', maxDaily: 50 });
        if (!quota.allowed) {
            return res.status(429).json({ error: 'QUOTA_EXCEEDED', message: quota.message });
        }

        const ctype = String(req.headers['content-type'] || '').toLowerCase();
        let sourceType = 'TEXT';
        let sourceUrl = null;
        let title = null;
        let appName = null;
        let packageName = null;
        let declaredPermissions = [];
        let fullText = '';
        let pages = null;
        let documentId = null;

        if (ctype.includes('multipart/form-data')) {
            const { fields, files } = await parseMultipartRequest(req);
            title = fields.title ? String(fields.title).trim() : null;
            appName = fields.appName ? String(fields.appName).trim() : null;
            packageName = fields.packageName ? String(fields.packageName).trim() : null;
            if (fields.declaredPermissions) {
                try {
                    declaredPermissions = JSON.parse(fields.declaredPermissions);
                } catch {
                    declaredPermissions = String(fields.declaredPermissions).split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
                }
            }

            if (files.length > 0) {
                const f = files[0];
                const docRes = await ingestUploadedDocument({
                    userId,
                    module: 'PRIVACY_DETECTIVE',
                    originalFilename: f.originalFilename,
                    declaredMime: f.mimeType,
                    buffer: f.buffer,
                    ip: req.ip
                });
                sourceType = docRes.mimeType === 'application/pdf' ? 'PDF' : (docRes.ocrUsed ? 'OCR_IMAGE' : 'DOCUMENT');
                title = title || docRes.originalFilename;
                fullText = docRes.fullText;
                pages = docRes.pages;
                documentId = docRes.documentId;
            } else if (fields.policyUrl) {
                const fetched = await fetchPublicPolicyUrl(fields.policyUrl);
                sourceType = 'URL';
                sourceUrl = fetched.finalUrl;
                title = title || fetched.title;
                fullText = fetched.fullText;
            } else if (fields.policyText && String(fields.policyText).trim().length >= 30) {
                fullText = String(fields.policyText).trim();
            }
        } else {
            const body = req.body || {};
            title = body.title ? String(body.title).trim() : null;
            appName = body.appName ? String(body.appName).trim() : null;
            packageName = body.packageName ? String(body.packageName).trim() : null;
            declaredPermissions = Array.isArray(body.declaredPermissions) ? body.declaredPermissions : [];

            if (body.policyUrl) {
                const fetched = await fetchPublicPolicyUrl(body.policyUrl);
                sourceType = 'URL';
                sourceUrl = fetched.finalUrl;
                title = title || fetched.title;
                fullText = fetched.fullText;
            } else if (body.documentBase64) {
                const buf = Buffer.from(String(body.documentBase64), 'base64');
                const docRes = await ingestUploadedDocument({
                    userId,
                    module: 'PRIVACY_DETECTIVE',
                    originalFilename: body.fileName || 'privacy-policy.pdf',
                    declaredMime: body.mimeType || 'application/pdf',
                    buffer: buf,
                    ip: req.ip
                });
                sourceType = docRes.mimeType === 'application/pdf' ? 'PDF' : 'DOCUMENT';
                title = title || docRes.originalFilename;
                fullText = docRes.fullText;
                pages = docRes.pages;
                documentId = docRes.documentId;
            } else if (body.policyText && String(body.policyText).trim().length >= 30) {
                fullText = String(body.policyText).trim();
            }
        }

        if (!fullText || fullText.length < 30) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Provide a public privacy policy URL, upload a policy PDF/DOCX/TXT, or paste at least 30 characters of policy text.'
            });
        }

        const analysis = await analyzePrivacyPolicy({
            userId,
            sourceType,
            sourceUrl,
            title,
            appName,
            packageName,
            declaredPermissions,
            fullText,
            pages,
            documentId,
            ip: req.ip
        });

        return res.json(analysis);
    } catch (err) {
        if (err instanceof SsrfValidationError || err instanceof DocumentValidationError) {
            return res.status(err.statusCode || 400).json({ error: err.code, message: err.message });
        }
        return res.status(500).json({ error: 'PRIVACY_ANALYSIS_ERROR', message: err.message });
    }
});

router.get('/', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
        const rows = await db.all(
            `SELECT id, user_id, document_id, source_type, source_url, app_name, package_name, title,
                    overall_risk_score, risk_band, status, created_at
             FROM privacy_analyses
             WHERE user_id = ? AND status != 'DELETED'
             ORDER BY created_at DESC LIMIT ?`,
            String(req.user.id),
            limit
        );
        return res.json({ data: rows });
    } catch (err) {
        return res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

router.get('/:id', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const row = await db.get('SELECT * FROM privacy_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row) return res.status(404).json({ error: 'NOT_FOUND', message: 'Privacy report not found.' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'PRIVACY_DETECTIVE', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied to another user’s privacy report.' });
        }
        return res.json(parsePrivacyRow(row));
    } catch (err) {
        return res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

router.get('/:id/report.pdf', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const row = await db.get('SELECT * FROM privacy_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'PRIVACY_DETECTIVE', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN' });
        }
        const pdfBuf = await generateReportPdfBuffer('PRIVACY_ANALYSIS', parsePrivacyRow(row));
        await recordAuditLog({ userId: req.user.id, module: 'PRIVACY_DETECTIVE', action: 'DOWNLOAD_REPORT_PDF', resourceId: req.params.id, ip: req.ip });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-${row.id}.pdf"`);
        return res.send(pdfBuf);
    } catch (err) {
        return res.status(500).json({ error: 'PDF_EXPORT_ERROR', message: err.message });
    }
});

router.delete('/:id', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const row = await db.get('SELECT id, user_id, document_id FROM privacy_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'PRIVACY_DETECTIVE', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN' });
        }
        if (row.document_id) {
            await deletePrivateDocumentForUser(row.document_id, req.user.id, req.ip);
        }
        await db.run('UPDATE privacy_analyses SET status = ?, updated_at = ? WHERE id = ?', 'DELETED', new Date().toISOString(), row.id);
        await recordAuditLog({ userId: req.user.id, module: 'PRIVACY_DETECTIVE', action: 'DELETE_ANALYSIS', resourceId: row.id, ip: req.ip });
        return res.json({ deleted: true, id: row.id });
    } catch (err) {
        return res.status(500).json({ error: 'DELETE_ERROR', message: err.message });
    }
});

module.exports = router;

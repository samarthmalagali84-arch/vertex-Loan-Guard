/**
 * BorrowBeacon — Feature 1: Agreement Analyzer API Routes (/api/agreements)
 * Strict user-level data isolation, private storage download/delete authorization, and downloadable PDF reports.
 */

const express = require('express');
const router = express.Router();
const db = require('../database/database');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { checkAndIncrementQuota, recordAuditLog } = require('../services/auditAndQuotaService');
const {
    parseMultipartRequest,
    ingestUploadedDocument,
    getPrivateDocumentForUser,
    deletePrivateDocumentForUser,
    generateReportPdfBuffer,
    DocumentValidationError
} = require('../services/sharedDocumentService');
const { analyzeAgreementDocument } = require('../services/agreementAnalyzerService');

function parseAnalysisRow(row) {
    if (!row) return null;
    const safeParse = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
    return {
        id: row.id,
        userId: row.user_id,
        documentId: row.document_id,
        persisted: true,
        title: row.title,
        overallRiskScore: row.overall_risk_score,
        riskBand: row.risk_band,
        status: row.status,
        financialSummary: safeParse(row.financial_summary_json, {}),
        clauses: safeParse(row.clauses_json, []),
        findings: safeParse(row.findings_json, []),
        regulatoryComparison: safeParse(row.regulatory_comparison_json, []),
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
        const quota = await checkAndIncrementQuota({ userId: quotaUser, bucket: 'AGREEMENT_ANALYZER', maxDaily: 50 });
        if (!quota.allowed) {
            return res.status(429).json({ error: 'QUOTA_EXCEEDED', message: quota.message });
        }

        const ctype = String(req.headers['content-type'] || '').toLowerCase();
        let docResult = null;
        let title = null;
        let preferredModel = 'auto';

        if (ctype.includes('multipart/form-data')) {
            const { fields, files } = await parseMultipartRequest(req);
            title = fields.title ? String(fields.title).trim() : null;
            preferredModel = fields.preferredModel ? String(fields.preferredModel).trim() : 'auto';
            if (files.length > 0) {
                const file = files[0];
                docResult = await ingestUploadedDocument({
                    userId,
                    module: 'AGREEMENT_ANALYZER',
                    originalFilename: file.originalFilename,
                    declaredMime: file.mimeType,
                    buffer: file.buffer,
                    ip: req.ip
                });
            } else if (fields.rawText && String(fields.rawText).trim().length >= 30) {
                const rawBuf = Buffer.from(String(fields.rawText), 'utf8');
                docResult = await ingestUploadedDocument({
                    userId,
                    module: 'AGREEMENT_ANALYZER',
                    originalFilename: title ? `${title.slice(0, 40)}.txt` : 'pasted-agreement.txt',
                    declaredMime: 'text/plain',
                    buffer: rawBuf,
                    ip: req.ip
                });
            }
        } else {
            const body = req.body || {};
            title = body.title ? String(body.title).trim() : null;
            preferredModel = body.preferredModel ? String(body.preferredModel).trim() : 'auto';
            if (body.documentBase64) {
                const buf = Buffer.from(String(body.documentBase64), 'base64');
                docResult = await ingestUploadedDocument({
                    userId,
                    module: 'AGREEMENT_ANALYZER',
                    originalFilename: body.fileName || 'agreement.pdf',
                    declaredMime: body.mimeType || 'application/pdf',
                    buffer: buf,
                    ip: req.ip
                });
            } else if (body.rawText && String(body.rawText).trim().length >= 30) {
                const rawBuf = Buffer.from(String(body.rawText), 'utf8');
                docResult = await ingestUploadedDocument({
                    userId,
                    module: 'AGREEMENT_ANALYZER',
                    originalFilename: title ? `${title.slice(0, 40)}.txt` : 'pasted-agreement.txt',
                    declaredMime: 'text/plain',
                    buffer: rawBuf,
                    ip: req.ip
                });
            }
        }

        if (!docResult) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Upload a loan agreement (PDF, DOCX, PNG, JPG, TXT) or paste at least 30 characters of agreement text.'
            });
        }

        const analysis = await analyzeAgreementDocument({
            userId,
            documentResult: docResult,
            title,
            preferredModel,
            ip: req.ip
        });

        return res.json(analysis);
    } catch (err) {
        if (err instanceof DocumentValidationError) {
            return res.status(err.statusCode || 400).json({ error: err.code, message: err.message });
        }
        return res.status(500).json({ error: 'AGREEMENT_ANALYSIS_ERROR', message: err.message });
    }
});

router.get('/', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
        const rows = await db.all(
            `SELECT id, user_id, document_id, title, lender_name, overall_risk_score, risk_band, status, created_at
             FROM agreement_analyses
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
        const row = await db.get('SELECT * FROM agreement_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row) return res.status(404).json({ error: 'NOT_FOUND', message: 'Agreement analysis not found.' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied to another user’s agreement analysis.' });
        }
        return res.json(parseAnalysisRow(row));
    } catch (err) {
        return res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

router.get('/:id/report.pdf', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const row = await db.get('SELECT * FROM agreement_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row) return res.status(404).json({ error: 'NOT_FOUND', message: 'Agreement analysis not found.' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied.' });
        }
        const analysis = parseAnalysisRow(row);
        const pdfBuf = await generateReportPdfBuffer('AGREEMENT_ANALYSIS', analysis);
        await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'DOWNLOAD_REPORT_PDF', resourceId: req.params.id, ip: req.ip });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="BorrowBeacon-${row.id}.pdf"`);
        return res.send(pdfBuf);
    } catch (err) {
        return res.status(500).json({ error: 'PDF_EXPORT_ERROR', message: err.message });
    }
});

router.get('/:id/document', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const row = await db.get('SELECT id, user_id, document_id FROM agreement_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row || !row.document_id) return res.status(404).json({ error: 'NOT_FOUND', message: 'Original document not stored for this entry.' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied.' });
        }
        const docRes = await getPrivateDocumentForUser(row.document_id, req.user.id, req.ip);
        if (docRes.status !== 200) {
            return res.status(docRes.status).json({ error: docRes.error, message: docRes.message });
        }
        await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'DOWNLOAD_DOCUMENT', resourceId: row.document_id, ip: req.ip });
        res.setHeader('Content-Type', docRes.doc.mime_type);
        res.setHeader('Content-Disposition', `attachment; filename="${docRes.doc.original_filename.replace(/"/g, '')}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return docRes.buffer ? res.send(docRes.buffer) : res.sendFile(docRes.fullPath);
    } catch (err) {
        return res.status(500).json({ error: 'DOWNLOAD_ERROR', message: err.message });
    }
});

router.delete('/:id', requireAuth, async (req, res) => {
    try {
        await db.initialize();
        const row = await db.get('SELECT id, user_id, document_id FROM agreement_analyses WHERE id = ? AND status != ?', req.params.id, 'DELETED');
        if (!row) return res.status(404).json({ error: 'NOT_FOUND', message: 'Agreement analysis not found.' });
        if (String(row.user_id) !== String(req.user.id)) {
            await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'ACCESS_DENIED', resourceId: req.params.id, ip: req.ip });
            return res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot delete another user’s record.' });
        }
        if (row.document_id) {
            await deletePrivateDocumentForUser(row.document_id, req.user.id, req.ip);
        }
        await db.run('UPDATE agreement_analyses SET status = ?, updated_at = ? WHERE id = ?', 'DELETED', new Date().toISOString(), row.id);
        await recordAuditLog({ userId: req.user.id, module: 'AGREEMENT_ANALYZER', action: 'DELETE_ANALYSIS', resourceId: row.id, ip: req.ip });
        return res.json({ deleted: true, id: row.id });
    } catch (err) {
        return res.status(500).json({ error: 'DELETE_ERROR', message: err.message });
    }
});

module.exports = router;

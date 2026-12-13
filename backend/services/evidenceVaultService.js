/**
 * BorrowBeacon — Feature 3: Cybercrime Evidence Vault Service
 *
 * Security & Honesty guarantees:
 *  - Private storage ONLY under <repo>/storage/private_docs/<userId>/
 *  - Strict user ownership checks (HTTP 403 + security_audit_logs on cross-user access)
 *  - Computes SHA-256 at upload/creation and re-verifies on demand against stored bytes
 *  - Detects duplicate evidence hashes within the user's vault
 *  - Never executes uploaded APK/binary/script content; never collects contacts/SMS/audio automatically
 *  - Avoids claiming statutory Section 65B/63 BSA forensic admissibility without separate certification
 */

const fs = require('fs');
const crypto = require('crypto');
const db = require('../database/database');
const {
    ingestVaultFile,
    getPrivateDocumentForUser,
    deletePrivateDocumentForUser,
    generateReportPdfBuffer,
    DocumentValidationError
} = require('./sharedDocumentService');
const { recordAuditLog } = require('./auditAndQuotaService');
const { recordEntityEdge, extractEntitiesFromText } = require('./graphEdgeWriter');

const VALID_CATEGORIES = new Set([
    'HARASSMENT',
    'BLACKMAIL_THREAT',
    'SUSPICIOUS_APP',
    'SCAM_MESSAGE',
    'CALL_EVIDENCE',
    'AGREEMENT_OR_POLICY',
    'PAYMENT_FRAUD',
    'OTHER'
]);

const VALID_TYPES = new Set([
    'SCREENSHOT',
    'WHATSAPP_EXPORT',
    'SMS_TEXT',
    'CALL_AUDIO',
    'CALL_LOG',
    'APK_PACKAGE',
    'LOAN_AGREEMENT',
    'PRIVACY_POLICY',
    'PDF_DOCUMENT',
    'IMAGE',
    'AUDIO',
    'SCANNER_REPORT',
    'INCIDENT_NOTE'
]);

function normalizeCategory(val) {
    const up = String(val || 'OTHER').toUpperCase().trim();
    return VALID_CATEGORIES.has(up) ? up : 'OTHER';
}

function normalizeEvidenceType(val, mediaKind = null) {
    if (val) {
        const up = String(val).toUpperCase().trim();
        if (VALID_TYPES.has(up)) return up;
    }
    if (mediaKind === 'IMAGE') return 'SCREENSHOT';
    if (mediaKind === 'AUDIO') return 'CALL_AUDIO';
    if (mediaKind === 'APK') return 'APK_PACKAGE';
    if (mediaKind === 'DOCUMENT') return 'PDF_DOCUMENT';
    if (mediaKind === 'TEXT') return 'INCIDENT_NOTE';
    return 'INCIDENT_NOTE';
}

function sanitizeTags(rawTags) {
    let arr = [];
    if (Array.isArray(rawTags)) arr = rawTags;
    else if (typeof rawTags === 'string') arr = rawTags.split(',').map((s) => s.trim());
    return [...new Set(arr.map((t) => String(t).trim().slice(0, 32)).filter(Boolean))].slice(0, 12);
}

async function linkEntitiesFromEvidence({ userId, evidenceId, title, contentExcerpt, metadata }) {
    const combined = [title, contentExcerpt, metadata?.phone, metadata?.url, metadata?.appName, metadata?.packageName]
        .filter(Boolean)
        .join('\n');
    const ents = extractEntitiesFromText(combined);
    const evAnchorId = `EVIDENCE:${evidenceId}`;

    for (const phone of ents.phones.slice(0, 4)) {
        await recordEntityEdge({
            userId,
            sourceType: 'EVIDENCE',
            sourceKey: evAnchorId,
            sourceLabel: title.slice(0, 80),
            relationship: 'CONTAINS_PHONE',
            targetType: 'PHONE',
            targetKey: phone,
            targetLabel: phone,
            attributionMode: 'DIRECTLY_VERIFIED',
            confidence: 0.9,
            evidenceRef: evidenceId
        });
    }
    for (const domain of ents.domains.slice(0, 4)) {
        await recordEntityEdge({
            userId,
            sourceType: 'EVIDENCE',
            sourceKey: evAnchorId,
            sourceLabel: title.slice(0, 80),
            relationship: 'CONTAINS_DOMAIN',
            targetType: 'DOMAIN',
            targetKey: domain,
            targetLabel: domain,
            attributionMode: 'DIRECTLY_VERIFIED',
            confidence: 0.9,
            evidenceRef: evidenceId
        });
    }
    for (const pkg of ents.packages.slice(0, 3)) {
        await recordEntityEdge({
            userId,
            sourceType: 'EVIDENCE',
            sourceKey: evAnchorId,
            sourceLabel: title.slice(0, 80),
            relationship: 'REFERENCES_APP_PACKAGE',
            targetType: 'PACKAGE',
            targetKey: pkg,
            targetLabel: pkg,
            attributionMode: 'DIRECTLY_VERIFIED',
            confidence: 0.9,
            evidenceRef: evidenceId
        });
    }
    for (const upi of ents.upiIds.slice(0, 3)) {
        await recordEntityEdge({
            userId,
            sourceType: 'EVIDENCE',
            sourceKey: evAnchorId,
            sourceLabel: title.slice(0, 80),
            relationship: 'REFERENCES_UPI_ID',
            targetType: 'PAYMENT_ID',
            targetKey: upi,
            targetLabel: upi,
            attributionMode: 'DIRECTLY_VERIFIED',
            confidence: 0.85,
            evidenceRef: evidenceId
        });
    }
}

async function saveUploadedEvidence({ userId, file, fields = {}, ip = null }) {
    if (!userId) throw new DocumentValidationError('Authentication required.', 'AUTH_REQUIRED', 401);
    if (!file || !file.buffer) throw new DocumentValidationError('No evidence file was uploaded.', 'MISSING_FILE', 400);

    const fileRes = await ingestVaultFile({
        userId,
        originalFilename: file.originalFilename,
        declaredMime: file.mimeType,
        buffer: file.buffer,
        ip
    });

    await db.initialize();
    // Duplicate detection within this user's vault
    const dupRow = await db.get(
        `SELECT id, title FROM evidence_vault_items
         WHERE user_id = ? AND sha256_hash = ? AND deleted_at IS NULL
         ORDER BY created_at ASC LIMIT 1`,
        String(userId),
        fileRes.sha256
    );

    const evidenceId = `EVD-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const title = String(fields.title || fileRes.originalFilename || 'Evidence Upload').trim().slice(0, 140);
    const category = normalizeCategory(fields.category);
    const evidenceType = normalizeEvidenceType(fields.evidenceType, fileRes.mediaKind);
    const tags = sanitizeTags(fields.tags);
    const incidentId = fields.incidentId ? String(fields.incidentId).trim().slice(0, 64) : null;
    const linkedScanId = fields.linkedScanId ? String(fields.linkedScanId).trim().slice(0, 64) : null;
    const sourceModule = fields.sourceModule ? String(fields.sourceModule).trim().slice(0, 48) : 'MANUAL_UPLOAD';
    const userNotes = fields.notes ? String(fields.notes).trim().slice(0, 2000) : null;
    const metadata = {
        mediaKind: fileRes.mediaKind,
        ocrUsed: fileRes.ocrUsed,
        appName: fields.appName ? String(fields.appName).slice(0, 120) : null,
        phone: fields.phone ? String(fields.phone).slice(0, 40) : null,
        url: fields.url ? String(fields.url).slice(0, 300) : null
    };

    const excerpt = fileRes.extractedText
        ? fileRes.extractedText.slice(0, 1200)
        : (userNotes || `Binary evidence file (${fileRes.mimeType}, ${fileRes.fileSize} bytes)`);

    await db.run(
        `INSERT INTO evidence_vault_items (
            id, user_id, document_id, incident_id, title, category, evidence_type,
            source_module, linked_scan_id, sha256_hash, is_duplicate_of, integrity_status,
            last_verified_at, original_filename, mime_type, file_size, content_excerpt,
            user_notes, tags_json, metadata_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'VERIFIED_AT_UPLOAD', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        evidenceId,
        String(userId),
        fileRes.documentId,
        incidentId,
        title,
        category,
        evidenceType,
        sourceModule,
        linkedScanId,
        fileRes.sha256,
        dupRow ? dupRow.id : null,
        now,
        fileRes.originalFilename,
        fileRes.mimeType,
        fileRes.fileSize,
        excerpt,
        userNotes,
        JSON.stringify(tags),
        JSON.stringify(metadata),
        now,
        now
    );

    await recordAuditLog({
        userId,
        module: 'EVIDENCE_VAULT',
        action: 'CREATE_EVIDENCE_ITEM',
        resourceId: evidenceId,
        details: { sha256: fileRes.sha256, duplicateOf: dupRow?.id || null, evidenceType },
        ip
    });

    try {
        await linkEntitiesFromEvidence({ userId, evidenceId, title, contentExcerpt: excerpt, metadata });
    } catch {}

    return formatEvidenceRow(await db.get('SELECT * FROM evidence_vault_items WHERE id = ?', evidenceId));
}

async function resolveScanSourceForUser(userId, sourceModule, linkedScanId) {
    if (!linkedScanId) return null;
    const id = String(linkedScanId).trim();
    const mod = String(sourceModule || '').toUpperCase();

    const tableMap = {
        SCAN_NOW: { table: 'scans', label: 'Loan App Scan' },
        SCANNERX_MESSAGE: { table: 'message_scans', label: 'Message Scan' },
        SCANNERX_CALL: { table: 'call_scans', label: 'Fake Call Scan' },
        SCANNERX_APK: { table: 'apk_scans', label: 'APK Static Scan' },
        AGREEMENT_ANALYZER: { table: 'agreement_analyses', label: 'Agreement Analysis' },
        PRIVACY_DETECTIVE: { table: 'privacy_analyses', label: 'Privacy Policy Analysis' }
    };
    const cfg = tableMap[mod];
    if (!cfg) return null;

    const row = await db.get(`SELECT * FROM ${cfg.table} WHERE id = ?`, id);
    if (!row) return { notFound: true };
    if (row.user_id && String(row.user_id) !== String(userId)) {
        return { forbidden: true };
    }
    return { row, label: cfg.label };
}

async function saveStructuredEvidence({ userId, body = {}, ip = null }) {
    if (!userId) throw new DocumentValidationError('Authentication required.', 'AUTH_REQUIRED', 401);
    await db.initialize();

    const title = String(body.title || '').trim().slice(0, 140);
    const textContent = String(body.textContent || body.contentExcerpt || '').trim().slice(0, 20000);
    const url = body.url ? String(body.url).trim().slice(0, 500) : null;
    const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
    const linkedScanId = body.linkedScanId ? String(body.linkedScanId).trim().slice(0, 64) : null;
    const sourceModule = body.sourceModule ? String(body.sourceModule).trim().slice(0, 48) : 'MANUAL_ENTRY';

    let scanContext = null;
    if (linkedScanId && sourceModule) {
        const res = await resolveScanSourceForUser(userId, sourceModule, linkedScanId);
        if (res?.forbidden) {
            await recordAuditLog({ userId, module: 'EVIDENCE_VAULT', action: 'ACCESS_DENIED', resourceId: linkedScanId, ip });
            throw new DocumentValidationError('You cannot preserve another user\'s private scan.', 'FORBIDDEN', 403);
        }
        if (res?.row) scanContext = res.row;
    }

    const effectiveTitle = title || (scanContext?.title || scanContext?.app_name || scanContext?.phone_number || 'Saved Threat Evidence');
    if (!effectiveTitle || (!textContent && !url && !phone && !scanContext)) {
        throw new DocumentValidationError('Provide evidence text, suspicious URL, phone number, or a valid scan to preserve.', 'EMPTY_EVIDENCE', 400);
    }

    const canonicalRecord = JSON.stringify({
        title: effectiveTitle,
        textContent,
        url,
        phone,
        linkedScanId,
        sourceModule,
        scanSnapshot: scanContext ? { id: scanContext.id, createdAt: scanContext.created_at } : null
    });
    const sha256 = crypto.createHash('sha256').update(canonicalRecord).digest('hex');

    const dupRow = await db.get(
        `SELECT id FROM evidence_vault_items WHERE user_id = ? AND sha256_hash = ? AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`,
        String(userId),
        sha256
    );

    const evidenceId = `EVD-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const category = normalizeCategory(body.category);
    const evidenceType = normalizeEvidenceType(body.evidenceType || (linkedScanId ? 'SCANNER_REPORT' : 'INCIDENT_NOTE'));
    const tags = sanitizeTags(body.tags);
    const incidentId = body.incidentId ? String(body.incidentId).trim().slice(0, 64) : null;
    const userNotes = body.notes ? String(body.notes).trim().slice(0, 2000) : null;
    const metadata = {
        url,
        phone,
        appName: body.appName ? String(body.appName).slice(0, 120) : (scanContext?.app_name || null),
        packageName: body.packageName ? String(body.packageName).slice(0, 120) : (scanContext?.package_name || null),
        canonicalPayload: canonicalRecord.slice(0, 8000)
    };
    const excerpt = (textContent || [url, phone, scanContext?.recommendation, scanContext?.threat_explanation].filter(Boolean).join(' | ')).slice(0, 1200);

    await db.run(
        `INSERT INTO evidence_vault_items (
            id, user_id, document_id, incident_id, title, category, evidence_type,
            source_module, linked_scan_id, sha256_hash, is_duplicate_of, integrity_status,
            last_verified_at, original_filename, mime_type, file_size, content_excerpt,
            user_notes, tags_json, metadata_json, created_at, updated_at
        ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'RECORD_VERIFIED', ?, NULL, 'application/json', ?, ?, ?, ?, ?, ?, ?)`,
        evidenceId,
        String(userId),
        incidentId,
        effectiveTitle,
        category,
        evidenceType,
        sourceModule,
        linkedScanId,
        sha256,
        dupRow ? dupRow.id : null,
        now,
        Buffer.byteLength(canonicalRecord, 'utf8'),
        excerpt,
        userNotes,
        JSON.stringify(tags),
        JSON.stringify(metadata),
        now,
        now
    );

    await recordAuditLog({
        userId,
        module: 'EVIDENCE_VAULT',
        action: 'SAVE_STRUCTURED_EVIDENCE',
        resourceId: evidenceId,
        details: { sha256, sourceModule, linkedScanId },
        ip
    });

    try {
        await linkEntitiesFromEvidence({ userId, evidenceId, title: effectiveTitle, contentExcerpt: excerpt, metadata });
    } catch {}

    return formatEvidenceRow(await db.get('SELECT * FROM evidence_vault_items WHERE id = ?', evidenceId));
}

function formatEvidenceRow(row) {
    if (!row) return null;
    let tags = [];
    let metadata = {};
    try { tags = JSON.parse(row.tags_json || '[]'); } catch {}
    try { metadata = JSON.parse(row.metadata_json || '{}'); } catch {}
    return {
        id: row.id,
        documentId: row.document_id,
        incidentId: row.incident_id,
        title: row.title,
        category: row.category,
        evidenceType: row.evidence_type,
        sourceModule: row.source_module,
        linkedScanId: row.linked_scan_id,
        sha256Hash: row.sha256_hash,
        isDuplicateOf: row.is_duplicate_of,
        integrityStatus: row.integrity_status,
        lastVerifiedAt: row.last_verified_at,
        originalFilename: row.original_filename,
        mimeType: row.mime_type,
        fileSize: row.file_size,
        contentExcerpt: row.content_excerpt,
        userNotes: row.user_notes,
        tags,
        metadata: {
            mediaKind: metadata.mediaKind || null,
            url: metadata.url || null,
            phone: metadata.phone || null,
            appName: metadata.appName || null,
            packageName: metadata.packageName || null
        },
        hasBinaryFile: Boolean(row.document_id),
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

async function listUserEvidence(userId, filters = {}) {
    await db.initialize();
    const params = [String(userId)];
    let where = 'user_id = ? AND deleted_at IS NULL';

    if (filters.category && filters.category !== 'ALL') {
        where += ' AND category = ?';
        params.push(normalizeCategory(filters.category));
    }
    if (filters.evidenceType && filters.evidenceType !== 'ALL') {
        where += ' AND evidence_type = ?';
        params.push(String(filters.evidenceType).toUpperCase());
    }
    if (filters.incidentId) {
        where += ' AND incident_id = ?';
        params.push(String(filters.incidentId));
    }
    if (filters.search) {
        where += ' AND (LOWER(title) LIKE ? OR LOWER(COALESCE(content_excerpt, \'\')) LIKE ? OR LOWER(COALESCE(user_notes, \'\')) LIKE ? OR LOWER(COALESCE(tags_json, \'\')) LIKE ?)';
        const q = `%${String(filters.search).toLowerCase().trim()}%`;
        params.push(q, q, q, q);
    }

    const limit = Math.max(1, Math.min(100, Number(filters.limit) || 50));
    const offset = Math.max(0, Number(filters.offset) || 0);

    const rows = await db.all(
        `SELECT * FROM evidence_vault_items WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        ...params,
        limit,
        offset
    );
    const totalRow = await db.get(`SELECT COUNT(*) AS cnt FROM evidence_vault_items WHERE ${where}`, ...params);
    const dupCountRow = await db.get(
        `SELECT COUNT(*) AS cnt FROM evidence_vault_items WHERE user_id = ? AND is_duplicate_of IS NOT NULL AND deleted_at IS NULL`,
        String(userId)
    );

    return {
        items: rows.map(formatEvidenceRow),
        total: totalRow?.cnt || 0,
        duplicatesDetected: dupCountRow?.cnt || 0
    };
}

async function getEvidenceItemForUser(evidenceId, userId, ip = null) {
    await db.initialize();
    const row = await db.get('SELECT * FROM evidence_vault_items WHERE id = ? AND deleted_at IS NULL', evidenceId);
    if (!row) return { status: 404, error: 'NOT_FOUND', message: 'Evidence item not found.' };
    if (String(row.user_id) !== String(userId)) {
        await recordAuditLog({
            userId,
            module: 'EVIDENCE_VAULT',
            action: 'ACCESS_DENIED',
            resourceId: evidenceId,
            details: { reason: 'CROSS_USER_EVIDENCE_ACCESS' },
            ip
        });
        return { status: 403, error: 'FORBIDDEN', message: 'You do not have permission to access this evidence item.' };
    }
    return { status: 200, row, formatted: formatEvidenceRow(row) };
}

async function verifyEvidenceIntegrity(evidenceId, userId, ip = null) {
    const check = await getEvidenceItemForUser(evidenceId, userId, ip);
    if (check.status !== 200) return check;
    const { row } = check;
    const now = new Date().toISOString();
    let newStatus = 'RECORD_VERIFIED';
    let computedHash = row.sha256_hash;

    if (row.document_id) {
        const docLookup = await getPrivateDocumentForUser(row.document_id, userId, ip);
        if (docLookup.status !== 200 || !docLookup.buffer) {
            newStatus = 'FILE_MISSING';
        } else {
            computedHash = crypto.createHash('sha256').update(docLookup.buffer).digest('hex');
            newStatus = computedHash === row.sha256_hash ? 'VERIFIED_INTACT' : 'HASH_MISMATCH';
        }
    } else {
        let meta = {};
        try { meta = JSON.parse(row.metadata_json || '{}'); } catch {}
        if (meta.canonicalPayload) {
            computedHash = crypto.createHash('sha256').update(meta.canonicalPayload).digest('hex');
            newStatus = computedHash === row.sha256_hash ? 'RECORD_VERIFIED' : 'HASH_MISMATCH';
        }
    }

    await db.run(
        `UPDATE evidence_vault_items SET integrity_status = ?, last_verified_at = ?, updated_at = ? WHERE id = ?`,
        newStatus,
        now,
        now,
        row.id
    );
    await recordAuditLog({
        userId,
        module: 'EVIDENCE_VAULT',
        action: 'VERIFY_INTEGRITY',
        resourceId: row.id,
        details: { status: newStatus, expectedHash: row.sha256_hash, computedHash },
        ip
    });

    const updated = await db.get('SELECT * FROM evidence_vault_items WHERE id = ?', row.id);
    return {
        status: 200,
        verification: {
            evidenceId: row.id,
            integrityStatus: newStatus,
            expectedHash: row.sha256_hash,
            computedHash,
            matched: computedHash === row.sha256_hash,
            verifiedAt: now
        },
        item: formatEvidenceRow(updated)
    };
}

async function updateEvidenceMetadata(evidenceId, userId, patch = {}, ip = null) {
    const check = await getEvidenceItemForUser(evidenceId, userId, ip);
    if (check.status !== 200) return check;
    const { row } = check;

    const title = patch.title ? String(patch.title).trim().slice(0, 140) : row.title;
    const category = patch.category ? normalizeCategory(patch.category) : row.category;
    const userNotes = patch.notes !== undefined ? String(patch.notes || '').trim().slice(0, 2000) : row.user_notes;
    const incidentId = patch.incidentId !== undefined ? (patch.incidentId ? String(patch.incidentId).trim().slice(0, 64) : null) : row.incident_id;
    const tags = patch.tags !== undefined ? sanitizeTags(patch.tags) : JSON.parse(row.tags_json || '[]');
    const now = new Date().toISOString();

    await db.run(
        `UPDATE evidence_vault_items SET title = ?, category = ?, user_notes = ?, incident_id = ?, tags_json = ?, updated_at = ? WHERE id = ?`,
        title,
        category,
        userNotes,
        incidentId,
        JSON.stringify(tags),
        now,
        row.id
    );
    await recordAuditLog({ userId, module: 'EVIDENCE_VAULT', action: 'UPDATE_EVIDENCE', resourceId: row.id, ip });
    const updated = await db.get('SELECT * FROM evidence_vault_items WHERE id = ?', row.id);
    return { status: 200, item: formatEvidenceRow(updated) };
}

async function deleteEvidenceItem(evidenceId, userId, ip = null) {
    const check = await getEvidenceItemForUser(evidenceId, userId, ip);
    if (check.status !== 200) return check;
    const { row } = check;
    if (row.document_id) {
        await deletePrivateDocumentForUser(row.document_id, userId, ip);
    }
    const now = new Date().toISOString();
    await db.run('UPDATE evidence_vault_items SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, row.id);
    await recordAuditLog({ userId, module: 'EVIDENCE_VAULT', action: 'DELETE_EVIDENCE', resourceId: row.id, ip });
    return { status: 200, deleted: true };
}

async function exportEvidencePdf(userId, itemIds = [], ip = null) {
    await db.initialize();
    let rows = await db.all(
        `SELECT * FROM evidence_vault_items WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 60`,
        String(userId)
    );
    if (Array.isArray(itemIds) && itemIds.length > 0) {
        const allow = new Set(itemIds.map(String));
        rows = rows.filter((r) => allow.has(r.id));
    }
    const items = rows.map(formatEvidenceRow);
    const reportPayload = {
        id: `EVR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        generatedAt: new Date().toISOString(),
        summary: `Private Evidence Vault manifest containing ${items.length} user-submitted item(s).`,
        summaryRows: [
            ['Evidence Count', `${items.length} preserved record(s)`],
            ['Storage Policy', 'Authenticated Private Storage (Account-Isolated)'],
            ['Integrity Mechanism', 'SHA-256 hash recorded at upload time and verifiable on demand'],
            ['Official Reporting Portals', '1930 / https://cybercrime.gov.in / https://cms.rbi.org.in']
        ],
        sections: items.slice(0, 30).map((it, idx) => ({
            heading: `${idx + 1}. ${it.title} [${it.category} / ${it.evidenceType}]`,
            items: [
                `Evidence ID: ${it.id} | Recorded: ${it.createdAt}`,
                `SHA-256: ${it.sha256Hash} | Integrity Status: ${it.integrityStatus}`,
                `File / Source: ${it.originalFilename || it.sourceModule || 'Structured Entry'} (${it.mimeType || 'record'}, ${it.fileSize || 0} bytes)`,
                it.userNotes ? `Notes: ${it.userNotes}` : null,
                it.contentExcerpt ? `Excerpt: ${it.contentExcerpt.slice(0, 260)}` : null
            ].filter(Boolean)
        }))
    };

    const pdfBuffer = await generateReportPdfBuffer('EVIDENCE_REPORT', reportPayload);
    await recordAuditLog({
        userId,
        module: 'EVIDENCE_VAULT',
        action: 'EXPORT_EVIDENCE_PDF',
        resourceId: reportPayload.id,
        details: { itemCount: items.length },
        ip
    });
    return { pdfBuffer, reportId: reportPayload.id };
}

module.exports = {
    VALID_CATEGORIES,
    VALID_TYPES,
    saveUploadedEvidence,
    saveStructuredEvidence,
    listUserEvidence,
    getEvidenceItemForUser,
    verifyEvidenceIntegrity,
    updateEvidenceMetadata,
    deleteEvidenceItem,
    exportEvidencePdf
};

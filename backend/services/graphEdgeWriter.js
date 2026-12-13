/**
 * BorrowBeacon — Relationship Graph Edge Writer Helper
 *
 * Writes evidence-backed entity relationships into SQLite `entity_graph_edges`
 * with strict user_id scoping (null = public/verified catalog, userId = private user edge).
 */

const crypto = require('crypto');
const db = require('../database/database');

const VALID_ATTR_MODES = new Set(['DIRECTLY_VERIFIED', 'INFERRED_INFRASTRUCTURE_ONLY']);

function normalizeEntityKey(type, val) {
    const raw = String(val || '').trim();
    if (!raw) return '';
    if (type === 'PHONE') return raw.replace(/[^+\d]/g, '').replace(/^0+/, '').slice(-12);
    if (type === 'DOMAIN') return raw.toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/^www\./, '');
    if (type === 'URL') return raw.toLowerCase().slice(0, 260);
    if (type === 'PACKAGE') return raw.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    return raw.toLowerCase().slice(0, 180);
}

async function recordEntityEdge({
    userId = null,
    sourceType,
    sourceKey,
    sourceLabel,
    relationship,
    targetType,
    targetKey,
    targetLabel,
    attributionMode = 'DIRECTLY_VERIFIED',
    confidence = 0.8,
    evidenceRef,
    observedAt = new Date().toISOString()
}) {
    const normSrc = normalizeEntityKey(sourceType, sourceKey);
    const normTgt = normalizeEntityKey(targetType, targetKey);
    if (!normSrc || !normTgt || !relationship || !evidenceRef) return null;
    if (sourceType === targetType && normSrc === normTgt) return null;

    await db.initialize();
    const scopedUserId = userId ? String(userId) : null;
    const mode = VALID_ATTR_MODES.has(attributionMode) ? attributionMode : 'DIRECTLY_VERIFIED';
    const safeConf = Math.max(0.1, Math.min(1.0, Number(confidence) || 0.75));

    const existing = scopedUserId
        ? await db.get(
            `SELECT id FROM entity_graph_edges
             WHERE user_id = ? AND source_type = ? AND source_key = ? AND relationship = ? AND target_type = ? AND target_key = ? AND evidence_ref = ?`,
            scopedUserId, sourceType, normSrc, relationship, targetType, normTgt, String(evidenceRef)
        )
        : await db.get(
            `SELECT id FROM entity_graph_edges
             WHERE user_id IS NULL AND source_type = ? AND source_key = ? AND relationship = ? AND target_type = ? AND target_key = ? AND evidence_ref = ?`,
            sourceType, normSrc, relationship, targetType, normTgt, String(evidenceRef)
        );

    if (existing) return existing.id;

    const id = `GEDG-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    await db.run(
        `INSERT INTO entity_graph_edges (
            id, user_id, source_type, source_key, source_label,
            relationship, target_type, target_key, target_label,
            attribution_mode, confidence, evidence_ref, observed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        scopedUserId,
        String(sourceType).slice(0, 40),
        normSrc,
        String(sourceLabel || normSrc).slice(0, 140),
        String(relationship).slice(0, 60),
        String(targetType).slice(0, 40),
        normTgt,
        String(targetLabel || normTgt).slice(0, 140),
        mode,
        safeConf,
        String(evidenceRef).slice(0, 200),
        String(observedAt)
    );
    return id;
}

function extractEntitiesFromText(text) {
    const raw = String(text || '');
    const urls = [...new Set((raw.match(/https?:\/\/[^\s"'<>()]+/gi) || []).slice(0, 8))];
    const domains = [...new Set(urls.map((u) => normalizeEntityKey('DOMAIN', u)).filter(Boolean))];
    const phones = [...new Set((raw.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g) || []).map((p) => normalizeEntityKey('PHONE', p)).filter(Boolean))];
    const upiIds = [...new Set((raw.match(/[a-zA-Z0-9._-]{2,40}@[a-zA-Z]{2,20}\b/g) || [])
        .filter((u) => !/\.(com|in|org|net|co\.in|edu)$/i.test(u))
        .slice(0, 6))];
    const packages = [...new Set((raw.match(/\b(?:com|in|org|net|loan|fin)\.[a-z0-9_]+(?:\.[a-z0-9_]+)+\b/gi) || []).slice(0, 6))];
    return { urls, domains, phones, upiIds, packages };
}

module.exports = {
    normalizeEntityKey,
    recordEntityEdge,
    extractEntitiesFromText
};

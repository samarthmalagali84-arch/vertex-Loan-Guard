/**
 * BorrowBeacon — Feature 6: Loan App Relationship Graph Service
 *
 * SQLite-backed evidence graph connecting verified/reported entities:
 *   - Apps, Packages, Lenders (RBI Regulated Entities), Domains/URLs, Phones, Payment/UPI IDs, Evidence/Incidents
 *
 * Strict visibility & attribution rules:
 *   - Public edges (`user_id IS NULL`) + verified RBI DLA / Sachet / app_evidence_links are visible to any visitor
 *   - Private edges (`user_id = ?`) are ONLY included for the authenticated owner — NEVER leaked across users
 *   - Explicitly separates `DIRECTLY_VERIFIED` relationships from `INFERRED_INFRASTRUCTURE_ONLY`
 */

const crypto = require('crypto');
const db = require('../database/database');
const { generateReportPdfBuffer } = require('./sharedDocumentService');
const { recordAuditLog } = require('./auditAndQuotaService');
const { normalizeEntityKey, recordEntityEdge } = require('./graphEdgeWriter');

let verifiedPublicGraphSeeded = false;

async function ensurePublicBaselineEdges() {
    if (verifiedPublicGraphSeeded) return;
    await db.initialize();

    try {
        // Connect top verified RBI DLA entries (App <-> Package <-> Lender <-> Official Domain) cleanly
        const dlaSample = await db.all(
            `SELECT app_name, package_name, lender_name, lender_website
             FROM rbi_dla_directory
             WHERE app_name IS NOT NULL AND lender_name IS NOT NULL
             LIMIT 35`
        );
        for (const r of dlaSample) {
            const appKey = normalizeEntityKey('APP', r.app_name);
            const lenderKey = normalizeEntityKey('LENDER', r.lender_name);
            if (appKey && lenderKey) {
                await recordEntityEdge({
                    userId: null,
                    sourceType: 'APP',
                    sourceKey: appKey,
                    sourceLabel: r.app_name,
                    relationship: 'DISCLOSED_REGULATED_PARTNER',
                    targetType: 'LENDER',
                    targetKey: lenderKey,
                    targetLabel: r.lender_name,
                    attributionMode: 'DIRECTLY_VERIFIED',
                    confidence: 0.95,
                    evidenceRef: `RBI_DLA:${r.app_name}`
                });
            }
            if (appKey && r.package_name) {
                await recordEntityEdge({
                    userId: null,
                    sourceType: 'APP',
                    sourceKey: appKey,
                    sourceLabel: r.app_name,
                    relationship: 'USES_ANDROID_PACKAGE',
                    targetType: 'PACKAGE',
                    targetKey: r.package_name,
                    targetLabel: r.package_name,
                    attributionMode: 'DIRECTLY_VERIFIED',
                    confidence: 0.95,
                    evidenceRef: `RBI_DLA:${r.app_name}`
                });
            }
            if (appKey && r.lender_website) {
                const dom = normalizeEntityKey('DOMAIN', r.lender_website);
                if (dom) {
                    await recordEntityEdge({
                        userId: null,
                        sourceType: 'APP',
                        sourceKey: appKey,
                        sourceLabel: r.app_name,
                        relationship: 'OFFICIAL_WEBSITE_DOMAIN',
                        targetType: 'DOMAIN',
                        targetKey: dom,
                        targetLabel: dom,
                        attributionMode: 'INFERRED_INFRASTRUCTURE_ONLY',
                        confidence: 0.8,
                        evidenceRef: `RBI_DLA_WEB:${r.app_name}`
                    });
                }
            }
        }
        verifiedPublicGraphSeeded = true;
    } catch (err) {
        console.warn('[GRAPH_SEED_WARN]', err.message);
    }
}

async function exploreGraph({ userId = null, query = '', nodeType = '', attribution = 'ALL', scope = 'ALL', limit = 75 } = {}) {
    await ensurePublicBaselineEdges();
    const uid = userId ? String(userId) : null;
    const params = [];

    let visibilitySql = 'user_id IS NULL';
    if (uid && scope === 'MY_CASES') {
        visibilitySql = 'user_id = ?';
        params.push(uid);
    } else if (uid && scope !== 'PUBLIC') {
        visibilitySql = '(user_id IS NULL OR user_id = ?)';
        params.push(uid);
    }

    let where = visibilitySql;
    if (attribution && ['DIRECTLY_VERIFIED', 'INFERRED_INFRASTRUCTURE_ONLY'].includes(String(attribution).toUpperCase())) {
        where += ' AND attribution_mode = ?';
        params.push(String(attribution).toUpperCase());
    }
    if (nodeType && nodeType !== 'ALL') {
        where += ' AND (source_type = ? OR target_type = ?)';
        params.push(String(nodeType).toUpperCase(), String(nodeType).toUpperCase());
    }
    if (query && String(query).trim()) {
        const q = `%${String(query).toLowerCase().trim()}%`;
        where += ' AND (LOWER(source_label) LIKE ? OR LOWER(target_label) LIKE ? OR LOWER(source_key) LIKE ? OR LOWER(target_key) LIKE ? OR LOWER(evidence_ref) LIKE ?)';
        params.push(q, q, q, q, q);
    }

    const maxEdges = Math.max(10, Math.min(90, Number(limit) || 75));
    let edges = await db.all(
        `SELECT * FROM entity_graph_edges WHERE ${where} ORDER BY (user_id IS NOT NULL) DESC, observed_at DESC LIMIT ?`,
        ...params,
        maxEdges
    );

    // Build 1-hop expansion around matched nodes if search query was supplied so clusters look clear
    if (query && edges.length > 0 && edges.length < 30) {
        const nodeKeys = [...new Set(edges.flatMap((e) => [e.source_key, e.target_key]))].slice(0, 12);
        if (nodeKeys.length > 0) {
            const placeholders = nodeKeys.map(() => '?').join(',');
            const extraParams = uid && scope !== 'PUBLIC' ? [uid, ...nodeKeys, ...nodeKeys] : [...nodeKeys, ...nodeKeys];
            const visClause = uid && scope !== 'PUBLIC' ? '(user_id IS NULL OR user_id = ?)' : 'user_id IS NULL';
            const neighbors = await db.all(
                `SELECT * FROM entity_graph_edges
                 WHERE ${visClause} AND (source_key IN (${placeholders}) OR target_key IN (${placeholders}))
                 LIMIT 45`,
                ...extraParams
            );
            const seen = new Set(edges.map((e) => e.id));
            for (const n of neighbors) {
                if (!seen.has(n.id)) {
                    edges.push(n);
                    seen.add(n.id);
                }
            }
        }
    }

    const nodeMap = new Map();
    for (const e of edges) {
        const srcNodeId = `${e.source_type}::${e.source_key}`;
        const tgtNodeId = `${e.target_type}::${e.target_key}`;
        if (!nodeMap.has(srcNodeId)) {
            nodeMap.set(srcNodeId, {
                id: srcNodeId,
                type: e.source_type,
                key: e.source_key,
                label: e.source_label,
                isPrivate: Boolean(e.user_id),
                degree: 0
            });
        }
        if (!nodeMap.has(tgtNodeId)) {
            nodeMap.set(tgtNodeId, {
                id: tgtNodeId,
                type: e.target_type,
                key: e.target_key,
                label: e.target_label,
                isPrivate: Boolean(e.user_id),
                degree: 0
            });
        }
        nodeMap.get(srcNodeId).degree += 1;
        nodeMap.get(tgtNodeId).degree += 1;
    }

    const formattedEdges = edges.map((e) => ({
        id: e.id,
        source: `${e.source_type}::${e.source_key}`,
        target: `${e.target_type}::${e.target_key}`,
        relationship: e.relationship,
        attributionMode: e.attribution_mode,
        confidence: e.confidence,
        evidenceRef: e.evidence_ref,
        observedAt: e.observed_at,
        isPrivate: Boolean(e.user_id)
    }));

    return {
        nodes: [...nodeMap.values()].slice(0, 55),
        edges: formattedEdges,
        stats: {
            nodeCount: nodeMap.size,
            edgeCount: formattedEdges.length,
            verifiedEdges: formattedEdges.filter((e) => e.attributionMode === 'DIRECTLY_VERIFIED').length,
            inferredEdges: formattedEdges.filter((e) => e.attributionMode === 'INFERRED_INFRASTRUCTURE_ONLY').length,
            privateEdges: formattedEdges.filter((e) => e.isPrivate).length
        },
        queryMatched: edges.length > 0
    };
}

async function getNodeDetail({ userId = null, type, key }) {
    await ensurePublicBaselineEdges();
    const uid = userId ? String(userId) : null;
    const t = String(type || '').toUpperCase().trim();
    const k = normalizeEntityKey(t, key);
    if (!t || !k) return { found: false, edges: [] };

    const visClause = uid ? '(user_id IS NULL OR user_id = ?)' : 'user_id IS NULL';
    const params = uid ? [uid, t, k, t, k] : [t, k, t, k];

    const edges = await db.all(
        `SELECT * FROM entity_graph_edges
         WHERE ${visClause} AND ((source_type = ? AND source_key = ?) OR (target_type = ? AND target_key = ?))
         ORDER BY observed_at DESC LIMIT 50`,
        ...params
    );

    const quickLinks = [];
    if (t === 'APP' || t === 'PACKAGE' || t === 'LENDER') {
        quickLinks.push({ label: 'Run Deep Scan Now', href: `/scan?q=${encodeURIComponent(k)}` });
    }
    if (t === 'PHONE' || t === 'DOMAIN' || t === 'URL') {
        quickLinks.push({ label: 'Check in Scam Watch', href: `/scam-watch?q=${encodeURIComponent(k)}` });
    }
    if (t === 'EVIDENCE' || t === 'INCIDENT') {
        quickLinks.push({ label: 'Open Evidence Vault', href: '/evidence-vault' });
    }

    return {
        found: edges.length > 0,
        type: t,
        key: k,
        edges: edges.map((e) => ({
            id: e.id,
            sourceType: e.source_type,
            sourceLabel: e.source_label,
            relationship: e.relationship,
            targetType: e.target_type,
            targetLabel: e.target_label,
            attributionMode: e.attribution_mode,
            confidence: e.confidence,
            evidenceRef: e.evidence_ref,
            observedAt: e.observed_at,
            isPrivate: Boolean(e.user_id)
        })),
        quickLinks
    };
}

async function exportGraphPdf({ userId = null, query = '', ip = null } = {}) {
    const graph = await exploreGraph({ userId, query, scope: userId ? 'ALL' : 'PUBLIC', limit: 60 });
    const reportId = `GRP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const payload = {
        id: reportId,
        generatedAt: new Date().toISOString(),
        summary: `Relationship graph summary${query ? ` filtered for "${query}"` : ''}. Distinguishes DIRECTLY_VERIFIED matches from INFERRED_INFRASTRUCTURE_ONLY correlations.`,
        summaryRows: [
            ['Total Nodes Displayed', String(graph.stats.nodeCount)],
            ['Total Evidence Edges', String(graph.stats.edgeCount)],
            ['Directly Verified Edges', String(graph.stats.verifiedEdges)],
            ['Inferred Infrastructure Edges', String(graph.stats.inferredEdges)],
            ['Private Account-Scoped Edges', String(graph.stats.privateEdges)]
        ],
        sections: [
            {
                heading: 'Connected Entity Relationships',
                items: graph.edges.slice(0, 35).map((e) =>
                    `[${e.attributionMode} | conf ${(e.confidence * 100).toFixed(0)}%] ${e.source} --(${e.relationship})--> ${e.target} (Evidence: ${e.evidenceRef})`
                )
            }
        ]
    };

    const pdfBuffer = await generateReportPdfBuffer('GRAPH_REPORT', payload);
    if (userId) {
        await recordAuditLog({ userId, module: 'RELATIONSHIP_GRAPH', action: 'EXPORT_GRAPH_PDF', resourceId: reportId, ip });
    }
    return { pdfBuffer, reportId };
}

module.exports = {
    ensurePublicBaselineEdges,
    exploreGraph,
    getNodeDetail,
    exportGraphPdf
};

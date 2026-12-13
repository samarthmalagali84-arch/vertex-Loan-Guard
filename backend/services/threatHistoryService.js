/**
 * BorrowBeacon — Feature 4: Personal Threat History Service
 *
 * Unifies authenticated user records across:
 *   - scans (Loan App Scan Now)
 *   - message_scans (WhatsApp & SMS ScannerX+)
 *   - call_scans (Fake Loan Call ScannerX+)
 *   - apk_scans (APK Inspector)
 *   - agreement_analyses (Feature 1)
 *   - privacy_analyses (Feature 2)
 *   - evidence_vault_items (Feature 3)
 *   - user_reports (Scam / Harassment Reports)
 *   - emergency_incidents (Feature 7)
 *
 * Strictly filters by `user_id = ?`. Never exposes another user's history or fabricates events.
 */

const crypto = require('crypto');
const db = require('../database/database');
const { generateReportPdfBuffer } = require('./sharedDocumentService');
const { recordAuditLog } = require('./auditAndQuotaService');
const { extractEntitiesFromText, normalizeEntityKey } = require('./graphEdgeWriter');

const VALID_STATUSES = new Set(['OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED']);

function scoreToSeverity(score, fallbackLevel = null) {
    if (score !== null && score !== undefined && !Number.isNaN(Number(score))) {
        const n = Number(score);
        if (n >= 80) return 'CRITICAL';
        if (n >= 60) return 'HIGH';
        if (n >= 35) return 'MEDIUM';
        return 'LOW';
    }
    const lvl = String(fallbackLevel || '').toUpperCase();
    if (lvl.includes('CRITICAL')) return 'CRITICAL';
    if (lvl.includes('HIGH')) return 'HIGH';
    if (lvl.includes('MEDIUM')) return 'MEDIUM';
    if (lvl.includes('LOW')) return 'LOW';
    return 'INFO';
}

function mapCallLevelToScore(level) {
    const up = String(level || '').toUpperCase();
    if (up === 'CRITICAL' || up === 'HIGH_RISK' || up === 'HIGH') return 80;
    if (up === 'MEDIUM_RISK' || up === 'MEDIUM') return 55;
    if (up === 'LOW') return 15;
    return null;
}

function safeJsonParse(raw, fallback = null) {
    try { return JSON.parse(raw); } catch { return fallback; }
}

async function getPersonalThreatHistory(userId, filters = {}) {
    await db.initialize();
    const uid = String(userId);

    const [
        scans,
        msgScans,
        callScans,
        apkScans,
        agreements,
        privacyRuns,
        vaultItems,
        reports,
        emergencies,
        stateOverrides
    ] = await Promise.all([
        db.all(`SELECT id, app_name, package_name, input_query, input_type, risk_score, risk_band, verification_status, recommendation, scan_timestamp, created_at FROM scans WHERE user_id = ?`, uid),
        db.all(`SELECT id, channel, message_text, classification, risk_score, risk_band, phishing_links, upi_ids, threat_explanation, created_at FROM message_scans WHERE user_id = ?`, uid),
        db.all(`SELECT id, phone_number, caller_claim, call_category, risk_level, conversation_notes, recommended_action, created_at FROM call_scans WHERE user_id = ?`, uid),
        db.all(`SELECT id, app_name, package_name, file_name, risk_score, risk_band, safety_verdict, embedded_domains, created_at FROM apk_scans WHERE user_id = ?`, uid),
        db.all(`SELECT id, title, lender_name, overall_risk_score, risk_band, status, created_at FROM agreement_analyses WHERE user_id = ?`, uid),
        db.all(`SELECT id, title, app_name, package_name, source_url, overall_risk_score, risk_band, created_at FROM privacy_analyses WHERE user_id = ?`, uid),
        db.all(`SELECT id, incident_id, title, category, evidence_type, source_module, linked_scan_id, sha256_hash, content_excerpt, metadata_json, created_at FROM evidence_vault_items WHERE user_id = ? AND deleted_at IS NULL`, uid),
        db.all(`SELECT id, app_name, package_name, store_url, concern_type, is_harassment, description, status, target_name, target_phone, target_url, created_at FROM user_reports WHERE user_id = ?`, uid),
        db.all(`SELECT id, incident_type, physical_danger, title, suspected_entity, suspected_phone, suspected_url, status, attached_evidence_ids_json, created_at FROM emergency_incidents WHERE user_id = ?`, uid),
        db.all(`SELECT item_id, item_type, status, user_notes, updated_at FROM threat_incident_states WHERE user_id = ?`, uid)
    ]);

    const stateMap = new Map();
    for (const s of stateOverrides) {
        stateMap.set(`${s.item_type}::${s.item_id}`, s);
    }

    const events = [];

    for (const r of scans) {
        const st = stateMap.get(`APP_SCAN::${r.id}`);
        events.push({
            id: r.id,
            itemType: 'APP_SCAN',
            category: 'LOAN_APP_SCAN',
            origin: 'AUTOMATED_SCAN',
            title: `Loan App Check: ${r.app_name || r.input_query || 'App Query'}`,
            summary: r.recommendation || `Verification: ${r.verification_status}`,
            riskScore: r.risk_score !== null ? Number(r.risk_score) : null,
            severity: scoreToSeverity(r.risk_score, r.risk_band),
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            entities: {
                appName: r.app_name || null,
                packageName: r.package_name || null,
                url: r.input_type === 'URL' ? r.input_query : null,
                phone: null
            },
            relatedUrl: `/scan?q=${encodeURIComponent(r.package_name || r.app_name || '')}`,
            timestamp: r.created_at || r.scan_timestamp
        });
    }

    for (const m of msgScans) {
        const st = stateMap.get(`MESSAGE_SCAN::${m.id}`);
        const links = safeJsonParse(m.phishing_links, []) || [];
        const ents = extractEntitiesFromText(m.message_text || '');
        events.push({
            id: m.id,
            itemType: 'MESSAGE_SCAN',
            category: m.channel === 'WHATSAPP' ? 'WHATSAPP_THREAT' : 'SMS_THREAT',
            origin: 'AUTOMATED_SCAN',
            title: `${m.channel || 'Message'} Scan: ${m.classification || 'Analyzed'}`,
            summary: m.threat_explanation || String(m.message_text || '').slice(0, 160),
            riskScore: m.risk_score !== null ? Number(m.risk_score) : null,
            severity: scoreToSeverity(m.risk_score, m.risk_band),
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            entities: {
                url: links[0] || ents.urls[0] || null,
                phone: ents.phones[0] || null,
                appName: null,
                packageName: ents.packages[0] || null
            },
            relatedUrl: '/scannerx',
            timestamp: m.created_at
        });
    }

    for (const c of callScans) {
        const st = stateMap.get(`CALL_SCAN::${c.id}`);
        const numScore = mapCallLevelToScore(c.risk_level);
        events.push({
            id: c.id,
            itemType: 'CALL_SCAN',
            category: 'FAKE_LOAN_CALL',
            origin: 'AUTOMATED_SCAN',
            title: `Call Check (${c.phone_number || 'Caller'}): ${c.caller_claim || c.call_category}`,
            summary: c.recommended_action || c.conversation_notes || `Risk level: ${c.risk_level}`,
            riskScore: numScore,
            severity: scoreToSeverity(numScore, c.risk_level),
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            entities: {
                phone: c.phone_number ? normalizeEntityKey('PHONE', c.phone_number) : null,
                appName: null,
                url: null,
                packageName: null
            },
            relatedUrl: '/scannerx',
            timestamp: c.created_at
        });
    }

    for (const a of apkScans) {
        const st = stateMap.get(`APK_SCAN::${a.id}`);
        const doms = safeJsonParse(a.embedded_domains, []) || [];
        events.push({
            id: a.id,
            itemType: 'APK_SCAN',
            category: 'APK_STATIC_AUDIT',
            origin: 'AUTOMATED_SCAN',
            title: `APK Scan: ${a.app_name || a.file_name || a.package_name || 'Package'}`,
            summary: a.safety_verdict || `Risk band: ${a.risk_band}`,
            riskScore: a.risk_score !== null ? Number(a.risk_score) : null,
            severity: scoreToSeverity(a.risk_score, a.risk_band),
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            entities: {
                appName: a.app_name || null,
                packageName: a.package_name || null,
                url: doms[0] || null,
                phone: null
            },
            relatedUrl: '/scannerx',
            timestamp: a.created_at
        });
    }

    for (const ag of agreements) {
        const st = stateMap.get(`AGREEMENT::${ag.id}`);
        events.push({
            id: ag.id,
            itemType: 'AGREEMENT',
            category: 'LOAN_AGREEMENT_REVIEW',
            origin: 'AUTOMATED_SCAN',
            title: `Agreement Review: ${ag.title}${ag.lender_name ? ` (${ag.lender_name})` : ''}`,
            summary: `Document risk score ${ag.overall_risk_score}/100 (${ag.risk_band})`,
            riskScore: Number(ag.overall_risk_score),
            severity: scoreToSeverity(ag.overall_risk_score, ag.risk_band),
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            entities: { appName: ag.lender_name || null, packageName: null, url: null, phone: null },
            relatedUrl: `/agreement-analyzer?id=${ag.id}`,
            timestamp: ag.created_at
        });
    }

    for (const pr of privacyRuns) {
        const st = stateMap.get(`PRIVACY::${pr.id}`);
        events.push({
            id: pr.id,
            itemType: 'PRIVACY',
            category: 'PRIVACY_POLICY_AUDIT',
            origin: 'AUTOMATED_SCAN',
            title: `Privacy Audit: ${pr.title || pr.app_name || 'Policy'}`,
            summary: `Privacy risk score ${pr.overall_risk_score}/100 (${pr.risk_band})`,
            riskScore: Number(pr.overall_risk_score),
            severity: scoreToSeverity(pr.overall_risk_score, pr.risk_band),
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            entities: { appName: pr.app_name || null, packageName: pr.package_name || null, url: pr.source_url || null, phone: null },
            relatedUrl: `/privacy-detective?id=${pr.id}`,
            timestamp: pr.created_at
        });
    }

    for (const ev of vaultItems) {
        const st = stateMap.get(`EVIDENCE::${ev.id}`);
        const meta = safeJsonParse(ev.metadata_json, {}) || {};
        const ents = extractEntitiesFromText(ev.content_excerpt || '');
        events.push({
            id: ev.id,
            itemType: 'EVIDENCE',
            category: `EVIDENCE_${ev.category}`,
            origin: 'VAULT_EVIDENCE',
            title: `Evidence Preserved: ${ev.title}`,
            summary: `${ev.evidence_type} | SHA-256: ${String(ev.sha256_hash).slice(0, 12)}...`,
            riskScore: null,
            severity: ['BLACKMAIL_THREAT', 'HARASSMENT', 'PAYMENT_FRAUD'].includes(ev.category) ? 'HIGH' : 'INFO',
            status: st?.status || 'OPEN',
            userNotes: st?.user_notes || null,
            linkedIncidentId: ev.incident_id || null,
            entities: {
                phone: meta.phone || ents.phones[0] || null,
                url: meta.url || ents.urls[0] || null,
                appName: meta.appName || null,
                packageName: meta.packageName || ents.packages[0] || null
            },
            relatedUrl: '/evidence-vault',
            timestamp: ev.created_at
        });
    }

    for (const rep of reports) {
        const st = stateMap.get(`USER_REPORT::${rep.id}`);
        events.push({
            id: rep.id,
            itemType: 'USER_REPORT',
            category: rep.is_harassment ? 'RECOVERY_HARASSMENT_REPORT' : 'USER_SCAM_REPORT',
            origin: 'MANUAL_USER_REPORT',
            title: `Submitted Report: ${rep.app_name || rep.target_name || rep.concern_type || 'Incident'}`,
            summary: rep.description || `Reported status: ${rep.status}`,
            riskScore: rep.is_harassment ? 85 : 65,
            severity: rep.is_harassment ? 'HIGH' : 'MEDIUM',
            status: st?.status || (rep.status === 'RESOLVED' ? 'RESOLVED' : 'OPEN'),
            userNotes: st?.user_notes || null,
            entities: {
                appName: rep.app_name || rep.target_name || null,
                packageName: rep.package_name || null,
                phone: rep.target_phone ? normalizeEntityKey('PHONE', rep.target_phone) : null,
                url: rep.target_url || rep.store_url || null
            },
            relatedUrl: '/report',
            timestamp: rep.created_at
        });
    }

    for (const emg of emergencies) {
        const st = stateMap.get(`EMERGENCY::${emg.id}`);
        const attached = safeJsonParse(emg.attached_evidence_ids_json, []) || [];
        events.push({
            id: emg.id,
            itemType: 'EMERGENCY',
            category: `EMERGENCY_${emg.incident_type}`,
            origin: 'EMERGENCY_INCIDENT',
            title: `Emergency Case: ${emg.title}`,
            summary: `${emg.incident_type}${emg.physical_danger ? ' (Immediate Physical Safety Flagged)' : ''} | ${attached.length} evidence linked`,
            riskScore: emg.physical_danger ? 95 : 85,
            severity: 'CRITICAL',
            status: st?.status || emg.status || 'OPEN',
            userNotes: st?.user_notes || null,
            attachedEvidenceCount: attached.length,
            entities: {
                appName: emg.suspected_entity || null,
                phone: emg.suspected_phone ? normalizeEntityKey('PHONE', emg.suspected_phone) : null,
                url: emg.suspected_url || null,
                packageName: null
            },
            relatedUrl: `/emergency?case=${emg.id}`,
            timestamp: emg.created_at
        });
    }

    events.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    // Compute overall stats BEFORE filtering so dashboard counters reflect account state accurately
    const severityDistribution = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
    const categoryBreakdown = {};
    const phoneCounts = new Map();
    const urlCounts = new Map();
    const packageCounts = new Map();

    for (const ev of events) {
        severityDistribution[ev.severity] = (severityDistribution[ev.severity] || 0) + 1;
        categoryBreakdown[ev.category] = (categoryBreakdown[ev.category] || 0) + 1;

        if (ev.entities?.phone) {
            const cur = phoneCounts.get(ev.entities.phone) || { value: ev.entities.phone, count: 0, sources: new Set() };
            cur.count += 1;
            cur.sources.add(ev.itemType);
            phoneCounts.set(ev.entities.phone, cur);
        }
        if (ev.entities?.url) {
            const dom = normalizeEntityKey('DOMAIN', ev.entities.url);
            if (dom) {
                const cur = urlCounts.get(dom) || { value: dom, count: 0, sources: new Set() };
                cur.count += 1;
                cur.sources.add(ev.itemType);
                urlCounts.set(dom, cur);
            }
        }
        if (ev.entities?.packageName) {
            const pkg = normalizeEntityKey('PACKAGE', ev.entities.packageName);
            if (pkg) {
                const cur = packageCounts.get(pkg) || { value: pkg, count: 0, sources: new Set() };
                cur.count += 1;
                cur.sources.add(ev.itemType);
                packageCounts.set(pkg, cur);
            }
        }
    }

    const toTopList = (m) => [...m.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 12)
        .map((x) => ({ value: x.value, count: x.count, sources: [...x.sources] }));

    const repeatedEntities = {
        phones: toTopList(phoneCounts),
        urls: toTopList(urlCounts),
        packages: toTopList(packageCounts)
    };

    // Apply requested filters cleanly
    let filtered = events;
    if (filters.type && filters.type !== 'ALL') {
        filtered = filtered.filter((e) => e.itemType === String(filters.type).toUpperCase());
    }
    if (filters.severity && filters.severity !== 'ALL') {
        filtered = filtered.filter((e) => e.severity === String(filters.severity).toUpperCase());
    }
    if (filters.status && filters.status !== 'ALL') {
        filtered = filtered.filter((e) => e.status === String(filters.status).toUpperCase());
    }
    if (filters.fromDate) {
        filtered = filtered.filter((e) => String(e.timestamp || '') >= String(filters.fromDate));
    }
    if (filters.toDate) {
        filtered = filtered.filter((e) => String(e.timestamp || '') <= `${filters.toDate}T23:59:59Z`);
    }
    if (filters.search) {
        const q = String(filters.search).toLowerCase().trim();
        filtered = filtered.filter((e) =>
            `${e.title} ${e.summary} ${e.category} ${e.entities?.phone || ''} ${e.entities?.url || ''} ${e.entities?.packageName || ''}`
                .toLowerCase()
                .includes(q)
        );
    }

    const riskScoreTimeline = events
        .filter((e) => e.riskScore !== null)
        .slice(0, 25)
        .reverse()
        .map((e) => ({ id: e.id, timestamp: e.timestamp, score: e.riskScore, title: e.title, severity: e.severity }));

    const recommendations = [];
    if (severityDistribution.CRITICAL > 0 || emergencies.length > 0) {
        recommendations.push({
            title: 'Preserve Critical Threat Evidence & Use Verified Portals',
            action: 'Export your Evidence Vault PDF and file a complaint at 1930 / cybercrime.gov.in if threats or money loss occurred.',
            href: '/emergency'
        });
    }
    if (repeatedEntities.phones.some((p) => p.count > 1)) {
        recommendations.push({
            title: 'Repeated Caller Number Detected Across Your History',
            action: 'Review repeated caller links in Relationship Graph and add suspicious numbers to your Scam Watch watchlist.',
            href: '/relationship-graph'
        });
    }
    if (msgScans.length > 0 || callScans.length > 0) {
        recommendations.push({
            title: 'Strengthen Defenses via Scam Awareness Training',
            action: 'Practice identifying fake loan agent calls and illegal APK extortion tricks with short scenario quizzes.',
            href: '/awareness-training'
        });
    }
    if (recommendations.length === 0) {
        recommendations.push({
            title: 'Keep Every Scan & Agreement Documented Here',
            action: 'Any loan app check, agreement upload, privacy audit, or ScannerX+ check you run appears chronologically here for your account.',
            href: '/scannerx'
        });
    }

    return {
        totalEvents: events.length,
        filteredCount: filtered.length,
        severityDistribution,
        categoryBreakdown,
        repeatedEntities,
        riskScoreTimeline,
        recommendations,
        events: filtered.slice(0, 150)
    };
}

async function updateThreatIncidentStatus(userId, { itemId, itemType, status, userNotes }, ip = null) {
    if (!itemId || !itemType) {
        throw new Error('itemId and itemType are required.');
    }
    const cleanStatus = String(status || '').toUpperCase().trim();
    if (!VALID_STATUSES.has(cleanStatus)) {
        throw new Error('Invalid status. Allowed: OPEN, INVESTIGATING, RESOLVED, DISMISSED.');
    }

    await db.initialize();
    const uid = String(userId);
    const idClean = String(itemId).trim();
    const typeClean = String(itemType).toUpperCase().trim();

    // Verify record belongs strictly to authenticated user before allowing status change
    const ownershipTableMap = {
        APP_SCAN: 'scans',
        MESSAGE_SCAN: 'message_scans',
        CALL_SCAN: 'call_scans',
        APK_SCAN: 'apk_scans',
        AGREEMENT: 'agreement_analyses',
        PRIVACY: 'privacy_analyses',
        EVIDENCE: 'evidence_vault_items',
        USER_REPORT: 'user_reports',
        EMERGENCY: 'emergency_incidents'
    };
    const tbl = ownershipTableMap[typeClean];
    if (!tbl) throw new Error('Unsupported threat history itemType.');

    const row = await db.get(`SELECT id, user_id FROM ${tbl} WHERE id = ?`, idClean);
    if (!row) return { status: 404, error: 'NOT_FOUND', message: 'History record not found.' };
    if (String(row.user_id) !== uid) {
        await recordAuditLog({
            userId: uid,
            module: 'THREAT_HISTORY',
            action: 'ACCESS_DENIED',
            resourceId: idClean,
            ip
        });
        return { status: 403, error: 'FORBIDDEN', message: 'You cannot modify another user\'s threat history.' };
    }

    const now = new Date().toISOString();
    const existing = await db.get(
        `SELECT id FROM threat_incident_states WHERE user_id = ? AND item_id = ? AND item_type = ?`,
        uid, idClean, typeClean
    );
    if (existing) {
        await db.run(
            `UPDATE threat_incident_states SET status = ?, user_notes = ?, updated_at = ? WHERE id = ?`,
            cleanStatus,
            userNotes !== undefined ? String(userNotes || '').slice(0, 1000) : null,
            now,
            existing.id
        );
    } else {
        await db.run(
            `INSERT INTO threat_incident_states (id, user_id, item_id, item_type, status, user_notes, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            `TIS-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
            uid,
            idClean,
            typeClean,
            cleanStatus,
            userNotes !== undefined ? String(userNotes || '').slice(0, 1000) : null,
            now
        );
    }

    if (typeClean === 'EMERGENCY') {
        await db.run('UPDATE emergency_incidents SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?', cleanStatus, now, idClean, uid);
    }

    await recordAuditLog({
        userId: uid,
        module: 'THREAT_HISTORY',
        action: 'UPDATE_STATUS',
        resourceId: idClean,
        details: { itemType: typeClean, status: cleanStatus },
        ip
    });

    return { status: 200, updated: { itemId: idClean, itemType: typeClean, status: cleanStatus, updatedAt: now } };
}

async function exportThreatHistoryPdf(userId, filters = {}, ip = null) {
    const data = await getPersonalThreatHistory(userId, filters);
    const reportId = `THR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const payload = {
        id: reportId,
        generatedAt: new Date().toISOString(),
        summary: `Chronological threat & verification timeline for your authenticated BorrowBeacon account (${data.filteredCount} events shown out of ${data.totalEvents} recorded).`,
        summaryRows: [
            ['Critical Threats', String(data.severityDistribution.CRITICAL)],
            ['High Threats', String(data.severityDistribution.HIGH)],
            ['Medium Threats', String(data.severityDistribution.MEDIUM)],
            ['Low / Informational', `${data.severityDistribution.LOW} Low / ${data.severityDistribution.INFO} Info`],
            ['Repeated Phones', data.repeatedEntities.phones.map((p) => `${p.value} (${p.count}x)`).slice(0, 4).join(', ') || 'None detected'],
            ['Repeated Domains', data.repeatedEntities.urls.map((u) => `${u.value} (${u.count}x)`).slice(0, 4).join(', ') || 'None detected']
        ],
        sections: [
            {
                heading: 'Recorded Timeline Events (Newest First)',
                items: data.events.slice(0, 35).map((e) =>
                    `[${e.severity} | ${e.status} | ${e.origin}] ${e.timestamp?.slice(0, 19) || ''} — ${e.title}: ${String(e.summary || '').slice(0, 200)}`
                )
            }
        ]
    };
    const pdfBuffer = await generateReportPdfBuffer('THREAT_HISTORY_REPORT', payload);
    await recordAuditLog({ userId, module: 'THREAT_HISTORY', action: 'EXPORT_HISTORY_PDF', resourceId: reportId, ip });
    return { pdfBuffer, reportId };
}

module.exports = {
    getPersonalThreatHistory,
    updateThreatIncidentStatus,
    exportThreatHistoryPdf
};

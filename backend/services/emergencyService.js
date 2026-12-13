/**
 * BorrowBeacon — Feature 7: Emergency Assistant Service
 *
 * Digital lending victim-support center providing:
 *   - Immediate physical-safety triage (India 112 notice when immediate threat/danger indicated)
 *   - Scenario-specific practical playbooks (harassment, blackmail, photo/contact abuse, unauthorized access, payment fraud)
 *   - Verified India reporting links: 1930, cybercrime.gov.in, cms.rbi.org.in, sachet.rbi.org.in, cert-in.org.in
 *   - Evidence preservation integration with Feature 3 (Evidence Vault)
 *   - Exportable Emergency Incident Dossier PDF + BB-AI deep-link summary
 */

const crypto = require('crypto');
const db = require('../database/database');
const { generateReportPdfBuffer } = require('./sharedDocumentService');
const { recordAuditLog } = require('./auditAndQuotaService');
const { recordEntityEdge, normalizeEntityKey } = require('./graphEdgeWriter');

const VERIFIED_PORTALS = [
    {
        id: 'INDIA_112',
        label: 'Emergency Police / Immediate Physical Safety',
        contact: 'Dial 112',
        url: null,
        whenToUse: 'If recovery agents visit in person aggressively, threaten physical harm, or coerce you.'
    },
    {
        id: 'CYBERCRIME_1930',
        label: 'National Cyber Crime Helpline (I4C / MHA)',
        contact: 'Dial 1930',
        url: 'https://cybercrime.gov.in',
        whenToUse: 'Immediately report financial fraud, UPI scam transfers, extortion, morphed photos, or blackmail.'
    },
    {
        id: 'RBI_CMS',
        label: 'RBI Complaint Management System (CMS)',
        contact: 'Online Portal / CRPC@rbi.org.in',
        url: 'https://cms.rbi.org.in',
        whenToUse: 'Complain against an RBI-regulated Bank/NBFC or its Digital Lending App / recovery agent (if GRO unresolved within 30 days).'
    },
    {
        id: 'RBI_SACHET',
        label: 'RBI Sachet (Unregulated / Illegal Lending Entities)',
        contact: 'Online Portal',
        url: 'https://sachet.rbi.org.in',
        whenToUse: 'Report unregistered loan apps, unlicensed money lending, or illegal deposit schemes.'
    },
    {
        id: 'CERT_IN',
        label: 'CERT-In (Malicious APK / Cyber Incident)',
        contact: 'incident@cert-in.org.in',
        url: 'https://www.cert-in.org.in',
        whenToUse: 'Report malicious loan APKs or phishing infrastructure targeting Indian users.'
    }
];

const SCENARIO_PLAYBOOKS = {
    RECOVERY_HARASSMENT: {
        title: 'Abusive Recovery Calls & Coercive Harassment',
        urgency: 'HIGH',
        summary: 'RBI Fair Practices Code & Digital Lending Directions strictly bar harassment, intimidation, calling outside 08:00 AM–07:00 PM, or shaming borrowers to friends/family.',
        checklist: [
            { id: 'c1', text: 'Do NOT panic or borrow from another predatory app to repay.' },
            { id: 'c2', text: 'Save uncropped screenshots of threatening chats/SMS and caller numbers in Evidence Vault.' },
            { id: 'c3', text: 'Send written complaint to the NBFC Grievance Redressal Officer (GRO) with timestamps and agent phone numbers.' },
            { id: 'c4', text: 'Escalate to RBI CMS (cms.rbi.org.in) if regulated, or report unregistered extortion on cybercrime.gov.in.' }
        ],
        whatNotToDo: [
            'Do not pay random personal UPI IDs claiming to settle your dues without verifying inside the regulated lender app/statement.',
            'Do not give remote screen-sharing apps (AnyDesk / TeamViewer) access to your phone.'
        ]
    },
    BLACKMAIL_EXTORTION: {
        title: 'Photo Morphing, Contact-List Blackmail or Extortion',
        urgency: 'CRITICAL',
        summary: 'Blackmailing borrowers using morphed images or contact-list threats is a cybercrime—paying blackmail demands rarely stops further demands.',
        checklist: [
            { id: 'c1', text: 'STOP paying extortion demands; payment signals vulnerability for repeat extortion.' },
            { id: 'c2', text: 'Preserve screenshots of blackmail messages, caller IDs, profile photos, and UPI handles in Evidence Vault before blocking.' },
            { id: 'c3', text: 'File an immediate complaint under Women/Citizens Cyber Crime at https://cybercrime.gov.in and call 1930.' },
            { id: 'c4', text: 'Proactively inform trusted contacts/family with a short factual note that your phone data was misused by scammers.' }
        ],
        whatNotToDo: [
            'Never delete chat evidence or uninstall WhatsApp before taking screenshots and exporting logs.',
            'Never agree to video calls or send additional ID documents/photos.'
        ]
    },
    UNAUTHORIZED_ACCESS: {
        title: 'Malicious APK / Suspected Contact, SMS or Device Access',
        urgency: 'CRITICAL',
        summary: 'Sideloaded APK loan apps may abuse Contacts, Call Logs, SMS, or Accessibility permissions. Contain device access safely without wiping proof first.',
        checklist: [
            { id: 'c1', text: 'Save suspicious messages, app info screen, and APK SHA-256 hash into Evidence Vault first.' },
            { id: 'c2', text: 'Disable Contacts, SMS, Call Logs, Phone, and Storage permissions for the suspicious app, then uninstall it.' },
            { id: 'c3', text: 'Check Settings → Apps → Special App Access → Device Admin Apps / Accessibility and revoke unknown apps.' },
            { id: 'c4', text: 'Change banking/UPI/email passwords from a clean device and monitor bank alerts.' }
        ],
        whatNotToDo: [
            'Do not install "cleaner" apps promoted via SMS or WhatsApp links.',
            'Do not factory-reset before backing up critical threat evidence screenshots if you intend to file a cyber complaint.'
        ]
    },
    PAYMENT_FRAUD: {
        title: 'Advance Fee Scam / Fraudulent Loan Payment Trap',
        urgency: 'CRITICAL',
        summary: 'Legitimate RBI-regulated lenders deduct disclosed fees from disbursement per KFS rules and never demand upfront UPI deposits to "unlock" a loan.',
        checklist: [
            { id: 'c1', text: 'Call 1930 IMMEDIATELY if you transferred money—early reporting improves bank freeze/lien chances.' },
            { id: 'c2', text: 'Note UTR / transaction reference number, beneficiary UPI ID / account, amount, and timestamp.' },
            { id: 'c3', text: 'Submit full transaction details at https://cybercrime.gov.in and notify your bank\'s fraud desk.' },
            { id: 'c4', text: 'Store payment receipts and recruiter chat logs in BorrowBeacon Evidence Vault.' }
        ],
        whatNotToDo: [
            'Do not pay "GST", "insurance", "verification fee", or "CIBIL unlock" charges to get money released.'
        ]
    },
    CONTACTS_ABUSE: {
        title: 'Third-Party Contact Shame & Workplace Calls',
        urgency: 'HIGH',
        summary: 'Contacting relatives, colleagues, or employers to pressure repayment is strictly prohibited under RBI Digital Lending Directions, 2025.',
        checklist: [
            { id: 'c1', text: 'Ask contacted friends/family to forward screenshots or call logs showing the harassing number.' },
            { id: 'c2', text: 'Upload those screenshots to Evidence Vault and group them under one Emergency Case.' },
            { id: 'c3', text: 'Report unregistered apps on RBI Sachet (sachet.rbi.org.in) and cybercrime.gov.in.' },
            { id: 'c4', text: 'For regulated NBFC partners, file an escalation with RBI CMS (cms.rbi.org.in).' }
        ],
        whatNotToDo: [
            'Do not engage in verbal arguments over the phone—communicate only in writing via official email for audit trails.'
        ]
    }
};

function getTriageGuidance({ incidentType = 'RECOVERY_HARASSMENT', physicalDanger = false } = {}) {
    const key = SCENARIO_PLAYBOOKS[incidentType] ? incidentType : 'RECOVERY_HARASSMENT';
    const playbook = SCENARIO_PLAYBOOKS[key];
    return {
        incidentType: key,
        physicalDanger: Boolean(physicalDanger),
        immediatePhysicalBanner: physicalDanger
            ? {
                alertLevel: 'IMMEDIATE_PHYSICAL_SAFETY',
                headline: 'Immediate Physical Threat Indicated — Call 112 (Emergency Services) Now',
                guidance: 'If someone is at your doorstep or threatening physical violence, move to a safe public/occupied place and call 112 immediately. Use your phone only to reach help.'
            }
            : null,
        playbook,
        availableTypes: Object.entries(SCENARIO_PLAYBOOKS).map(([k, v]) => ({ id: k, title: v.title, urgency: v.urgency })),
        verifiedPortals: VERIFIED_PORTALS
    };
}

async function createEmergencyIncident(userId, body = {}, ip = null) {
    await db.initialize();
    const uid = String(userId);
    const incidentType = SCENARIO_PLAYBOOKS[body.incidentType] ? body.incidentType : 'RECOVERY_HARASSMENT';
    const playbook = SCENARIO_PLAYBOOKS[incidentType];
    const title = String(body.title || playbook.title).trim().slice(0, 140);
    const narrative = body.narrative ? String(body.narrative).trim().slice(0, 4000) : null;
    const suspectedEntity = body.suspectedEntity ? String(body.suspectedEntity).trim().slice(0, 120) : null;
    const suspectedPhone = body.suspectedPhone ? String(body.suspectedPhone).trim().slice(0, 40) : null;
    const suspectedUrl = body.suspectedUrl ? String(body.suspectedUrl).trim().slice(0, 400) : null;
    const amountLost = Number(body.amountLost) || 0;
    const physicalDanger = body.physicalDanger ? 1 : 0;

    // Validate attached evidence IDs belong strictly to authenticated user
    const rawIds = Array.isArray(body.attachedEvidenceIds) ? body.attachedEvidenceIds.map(String) : [];
    const verifiedIds = [];
    if (rawIds.length > 0) {
        for (const evId of rawIds.slice(0, 25)) {
            const ev = await db.get(
                'SELECT id, user_id FROM evidence_vault_items WHERE id = ? AND deleted_at IS NULL',
                evId
            );
            if (!ev) continue;
            if (String(ev.user_id) !== uid) {
                await recordAuditLog({ userId: uid, module: 'EMERGENCY_ASSISTANT', action: 'ACCESS_DENIED', resourceId: evId, ip });
                const err = new Error('Cannot attach evidence belonging to another account.');
                err.statusCode = 403;
                throw err;
            }
            verifiedIds.push(ev.id);
        }
    }

    const checklistState = playbook.checklist.map((item) => ({
        id: item.id,
        text: item.text,
        done: Array.isArray(body.completedChecklistIds) && body.completedChecklistIds.includes(item.id)
    }));

    const incidentId = `EMG-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    await db.run(
        `INSERT INTO emergency_incidents (
            id, user_id, incident_type, physical_danger, title, narrative,
            suspected_entity, suspected_phone, suspected_url, amount_lost,
            checklist_progress_json, attached_evidence_ids_json, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)`,
        incidentId,
        uid,
        incidentType,
        physicalDanger,
        title,
        narrative,
        suspectedEntity,
        suspectedPhone,
        suspectedUrl,
        amountLost,
        JSON.stringify(checklistState),
        JSON.stringify(verifiedIds),
        now,
        now
    );

    await recordAuditLog({
        userId: uid,
        module: 'EMERGENCY_ASSISTANT',
        action: 'CREATE_INCIDENT',
        resourceId: incidentId,
        details: { incidentType, physicalDanger: Boolean(physicalDanger), attachedCount: verifiedIds.length },
        ip
    });

    // Record safe user-scoped graph edges
    try {
        if (suspectedPhone) {
            const pKey = normalizeEntityKey('PHONE', suspectedPhone);
            if (pKey) {
                await recordEntityEdge({
                    userId: uid,
                    sourceType: 'INCIDENT',
                    sourceKey: `EMG:${incidentId}`,
                    sourceLabel: title.slice(0, 80),
                    relationship: 'REPORTED_CALLER_NUMBER',
                    targetType: 'PHONE',
                    targetKey: pKey,
                    targetLabel: suspectedPhone,
                    attributionMode: 'DIRECTLY_VERIFIED',
                    confidence: 0.9,
                    evidenceRef: incidentId
                });
            }
        }
        if (suspectedUrl) {
            const dKey = normalizeEntityKey('DOMAIN', suspectedUrl);
            if (dKey) {
                await recordEntityEdge({
                    userId: uid,
                    sourceType: 'INCIDENT',
                    sourceKey: `EMG:${incidentId}`,
                    sourceLabel: title.slice(0, 80),
                    relationship: 'REPORTED_DOMAIN',
                    targetType: 'DOMAIN',
                    targetKey: dKey,
                    targetLabel: dKey,
                    attributionMode: 'DIRECTLY_VERIFIED',
                    confidence: 0.9,
                    evidenceRef: incidentId
                });
            }
        }
        if (suspectedEntity) {
            await recordEntityEdge({
                userId: uid,
                sourceType: 'INCIDENT',
                sourceKey: `EMG:${incidentId}`,
                sourceLabel: title.slice(0, 80),
                relationship: 'NAMED_ENTITY',
                targetType: 'APP',
                targetKey: normalizeEntityKey('APP', suspectedEntity),
                targetLabel: suspectedEntity,
                attributionMode: 'DIRECTLY_VERIFIED',
                confidence: 0.85,
                evidenceRef: incidentId
            });
        }
    } catch {}

    return formatIncidentRow(await db.get('SELECT * FROM emergency_incidents WHERE id = ?', incidentId));
}

function formatIncidentRow(row) {
    if (!row) return null;
    let checklist = [];
    let attached = [];
    try { checklist = JSON.parse(row.checklist_progress_json || '[]'); } catch {}
    try { attached = JSON.parse(row.attached_evidence_ids_json || '[]'); } catch {}
    return {
        id: row.id,
        incidentType: row.incident_type,
        physicalDanger: Boolean(row.physical_danger),
        title: row.title,
        narrative: row.narrative,
        suspectedEntity: row.suspected_entity,
        suspectedPhone: row.suspected_phone,
        suspectedUrl: row.suspected_url,
        amountLost: row.amount_lost,
        checklist,
        attachedEvidenceIds: attached,
        status: row.status,
        guidance: getTriageGuidance({ incidentType: row.incident_type, physicalDanger: Boolean(row.physical_danger) }),
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

async function listUserIncidents(userId) {
    await db.initialize();
    const rows = await db.all(
        'SELECT * FROM emergency_incidents WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
        String(userId)
    );
    return rows.map(formatIncidentRow);
}

async function getIncidentForUser(incidentId, userId, ip = null) {
    await db.initialize();
    const row = await db.get('SELECT * FROM emergency_incidents WHERE id = ?', incidentId);
    if (!row) return { status: 404, error: 'NOT_FOUND', message: 'Emergency incident case not found.' };
    if (String(row.user_id) !== String(userId)) {
        await recordAuditLog({ userId, module: 'EMERGENCY_ASSISTANT', action: 'ACCESS_DENIED', resourceId: incidentId, ip });
        return { status: 403, error: 'FORBIDDEN', message: 'You do not have permission to view this emergency case.' };
    }
    return { status: 200, row, formatted: formatIncidentRow(row) };
}

async function updateEmergencyIncident(incidentId, userId, patch = {}, ip = null) {
    const check = await getIncidentForUser(incidentId, userId, ip);
    if (check.status !== 200) return check;
    const { row } = check;
    const uid = String(userId);
    const now = new Date().toISOString();

    let checklist = JSON.parse(row.checklist_progress_json || '[]');
    if (Array.isArray(patch.checklist)) {
        checklist = patch.checklist.slice(0, 12).map((c) => ({
            id: String(c.id),
            text: String(c.text).slice(0, 300),
            done: Boolean(c.done)
        }));
    }

    let attached = JSON.parse(row.attached_evidence_ids_json || '[]');
    if (Array.isArray(patch.attachedEvidenceIds)) {
        const verified = [];
        for (const evId of patch.attachedEvidenceIds.slice(0, 25)) {
            const ev = await db.get('SELECT id, user_id FROM evidence_vault_items WHERE id = ? AND deleted_at IS NULL', String(evId));
            if (ev && String(ev.user_id) !== uid) {
                return { status: 403, error: 'FORBIDDEN', message: 'Cannot attach another user\'s evidence.' };
            }
            if (ev) verified.push(ev.id);
        }
        attached = verified;
    }

    const status = ['OPEN', 'INVESTIGATING', 'RESOLVED', 'ESCALATED_TO_AUTHORITY'].includes(String(patch.status || '').toUpperCase())
        ? String(patch.status).toUpperCase()
        : row.status;

    await db.run(
        `UPDATE emergency_incidents SET checklist_progress_json = ?, attached_evidence_ids_json = ?, status = ?, updated_at = ? WHERE id = ?`,
        JSON.stringify(checklist),
        JSON.stringify(attached),
        status,
        now,
        row.id
    );
    await recordAuditLog({ userId: uid, module: 'EMERGENCY_ASSISTANT', action: 'UPDATE_INCIDENT', resourceId: row.id, details: { status }, ip });
    return { status: 200, incident: formatIncidentRow(await db.get('SELECT * FROM emergency_incidents WHERE id = ?', row.id)) };
}

async function exportEmergencyDossierPdf(incidentId, userId, ip = null) {
    const check = await getIncidentForUser(incidentId, userId, ip);
    if (check.status !== 200) return check;
    const inc = check.formatted;

    const evidenceRows = [];
    for (const evId of inc.attachedEvidenceIds) {
        const ev = await db.get(
            'SELECT id, title, category, evidence_type, sha256_hash, created_at FROM evidence_vault_items WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
            evId,
            String(userId)
        );
        if (ev) evidenceRows.push(ev);
    }

    const reportId = `EMR-${inc.id}`;
    const payload = {
        id: reportId,
        generatedAt: new Date().toISOString(),
        summary: `Emergency incident dossier prepared for borrower reporting (${inc.incidentType}, Status: ${inc.status}).`,
        summaryRows: [
            ['Incident Title', inc.title],
            ['Incident Type', inc.incidentType],
            ['Immediate Physical Danger', inc.physicalDanger ? 'YES — Call 112 Immediately' : 'No physical danger reported'],
            ['Suspected App / Lender', inc.suspectedEntity || 'Not specified'],
            ['Suspected Caller Phone', inc.suspectedPhone || 'Not specified'],
            ['Suspected Domain / URL', inc.suspectedUrl || 'Not specified'],
            ['Reported Financial Loss', `Rs ${Number(inc.amountLost || 0).toLocaleString('en-IN')}`],
            ['Attached Evidence Items', String(evidenceRows.length)]
        ],
        sections: [
            {
                heading: 'Incident Narrative',
                items: [inc.narrative || 'No written narrative added yet.']
            },
            {
                heading: 'Attached Evidence Vault SHA-256 Manifest',
                items: evidenceRows.length > 0
                    ? evidenceRows.map((e) => `${e.id}: ${e.title} [${e.evidence_type}] — SHA-256: ${e.sha256_hash} (${e.created_at})`)
                    : ['No Evidence Vault items linked to this incident yet.']
            },
            {
                heading: 'Official Indian Reporting Channels',
                items: VERIFIED_PORTALS.map((p) => `${p.label}: ${p.contact}${p.url ? ` (${p.url})` : ''} — ${p.whenToUse}`)
            }
        ]
    };

    const pdfBuffer = await generateReportPdfBuffer('EMERGENCY_INCIDENT_REPORT', payload);
    await recordAuditLog({ userId, module: 'EMERGENCY_ASSISTANT', action: 'EXPORT_DOSSIER_PDF', resourceId: inc.id, ip });
    return { status: 200, pdfBuffer, reportId };
}

module.exports = {
    VERIFIED_PORTALS,
    SCENARIO_PLAYBOOKS,
    getTriageGuidance,
    createEmergencyIncident,
    listUserIncidents,
    getIncidentForUser,
    updateEmergencyIncident,
    exportEmergencyDossierPdf
};

const crypto = require('crypto');
const db = require('../database/database');

/**
 * ScamScope — Evidence Linking & Attribution Service
 * Connects phone calls, SMS/WhatsApp messages, user complaints, APK scans,
 * and loan agreements to specific digital lending apps with transparent attribution status:
 * 
 * - VERIFIED_LINK: Documented in official RBI DLA directory, corporate filings, or verified domains.
 * - STRONGLY_SUPPORTED_LINK: Corroborated across 3+ independent reporting origins (IP/Device).
 * - USER_CLAIMED_LINK: Single or uncorroborated user submission claiming an app association.
 * - UNVERIFIED_LINK: Generic scam or spam evidence without corroborated app attribution.
 * - CONTRADICTED_LINK: Formally disputed, debunked, or proven to belong to an unrelated entity.
 */
class EvidenceLinkingService {
    /**
     * Hash phone numbers using SHA-256 for privacy-preserving storage and matching.
     */
    hashPhone(phone) {
        if (!phone) return null;
        const clean = phone.replace(/[^0-9]/g, '');
        if (clean.length < 5) return null;
        return crypto.createHash('sha256').update(clean).digest('hex');
    }

    /**
     * Mask phone numbers to preserve privacy (e.g. +91 98****3210).
     */
    maskPhone(phone) {
        if (!phone) return 'Protected Number';
        const clean = phone.replace(/[^0-9]/g, '');
        if (clean.length === 10) {
            return `+91 ${clean.slice(0, 2)}****${clean.slice(6)}`;
        }
        if (clean.length > 6) {
            return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
        }
        return 'Protected Number';
    }

    /**
     * Resolves all linked evidence for a given application.
     */
    getAppLinkedEvidence({ appName, packageName, identifiedLender, documentedPartners = [] }) {
        const cleanApp = (appName || '').trim().toLowerCase();
        const cleanPkg = (packageName || '').trim().toLowerCase();
        const cleanLender = (identifiedLender || '').trim().toLowerCase();

        // 1. Retrieve official contacts from RBI DLA directory (VERIFIED_LINKS)
        const verifiedContacts = [];
        try {
            const officialRows = db.prepare(`
                SELECT lender_name, app_name, owner_lsp_name, grievance_officer, 
                       grievance_email, grievance_phone, grievance_mobile, lender_website
                FROM rbi_dla_directory
                WHERE (package_name = ? AND package_name IS NOT NULL AND package_name != '')
                   OR LOWER(app_name) = ?
                   OR (owner_lsp_name IS NOT NULL AND LOWER(owner_lsp_name) LIKE ?)
                LIMIT 20
            `).all(cleanPkg || '__NONE__', cleanApp || '__NONE__', `%${cleanApp}%`);

            const seenContacts = new Set();
            officialRows.forEach(row => {
                if (row.grievance_phone && !seenContacts.has(row.grievance_phone)) {
                    seenContacts.add(row.grievance_phone);
                    verifiedContacts.push({
                        type: 'OFFICIAL_GRIEVANCE_PHONE',
                        contact: row.grievance_phone,
                        officer: row.grievance_officer || 'Nodal Grievance Officer',
                        lender: row.lender_name,
                        attribution_status: 'VERIFIED_LINK',
                        attribution_reason: 'Published in official RBI Digital Lending Apps Directory under registered entity disclosures'
                    });
                }
                if (row.grievance_email && !seenContacts.has(row.grievance_email)) {
                    seenContacts.add(row.grievance_email);
                    verifiedContacts.push({
                        type: 'OFFICIAL_GRIEVANCE_EMAIL',
                        contact: row.grievance_email,
                        officer: row.grievance_officer || 'Nodal Grievance Officer',
                        lender: row.lender_name,
                        attribution_status: 'VERIFIED_LINK',
                        attribution_reason: 'Published in official RBI Digital Lending Apps Directory under registered entity disclosures'
                    });
                }
            });
        } catch (e) {
            console.warn('[EVIDENCE LINKING] Official contacts lookup failed:', e.message);
        }

        // 2. Retrieve user-submitted reports for this app or package
        const callerReports = [];
        const messageReports = [];
        const harassmentComplaints = [];

        try {
            const reports = db.prepare(`
                SELECT id, app_name, package_name, concern_type, amount_involved, 
                       is_harassment, description, status, report_date, phone_hash, 
                       evidence_type, duplicate_count, created_at,
                       (SELECT COUNT(DISTINCT ip_hash) FROM user_reports ur2 WHERE ur2.phone_hash = user_reports.phone_hash AND ur2.phone_hash IS NOT NULL) as distinct_reporters
                FROM user_reports
                WHERE LOWER(app_name) = ?
                   OR (package_name IS NOT NULL AND LOWER(package_name) = ?)
                   OR (package_name IS NULL AND LOWER(app_name) LIKE ?)
                ORDER BY created_at DESC
                LIMIT 50
            `).all(cleanApp || '__NONE__', cleanPkg || '__NONE__', `%${cleanApp}%`);

            reports.forEach(r => {
                // Check if this record is formally disputed
                const dispute = db.prepare('SELECT status FROM correction_requests WHERE target_identifier = ?').get(r.id);
                const isContradicted = dispute && dispute.status === 'RESOLVED';

                let attributionStatus = 'USER_CLAIMED_LINK';
                let attributionReason = 'User-submitted incident report claiming association with this application; pending multi-party corroboration.';

                if (isContradicted) {
                    attributionStatus = 'CONTRADICTED_LINK';
                    attributionReason = 'Formally reviewed and resolved through dispute resolution process.';
                } else if (r.distinct_reporters >= 3) {
                    attributionStatus = 'STRONGLY_SUPPORTED_LINK';
                    attributionReason = `Corroborated across ${r.distinct_reporters} distinct independent reporting origins.`;
                }

                const item = {
                    report_id: r.id,
                    concern_type: r.concern_type,
                    evidence_type: r.evidence_type || 'UNSPECIFIED',
                    is_harassment: Boolean(r.is_harassment),
                    amount_involved: r.amount_involved,
                    report_date: r.report_date,
                    status: r.status,
                    phone_hash_prefix: r.phone_hash ? r.phone_hash.substring(0, 12) + '...' : null,
                    attribution_status: attributionStatus,
                    attribution_reason: attributionReason,
                    description_excerpt: r.description ? (r.description.length > 120 ? r.description.substring(0, 120) + '...' : r.description) : 'No narrative provided.'
                };

                if (r.evidence_type === 'AUDIO_RECORDING' || r.phone_hash) {
                    callerReports.push(item);
                } else if (r.evidence_type === 'SMS_SCREENSHOT' || r.concern_type.includes('MESSAGE')) {
                    messageReports.push(item);
                }

                if (r.is_harassment) {
                    harassmentComplaints.push(item);
                }
            });
        } catch (e) {
            console.warn('[EVIDENCE LINKING] User reports lookup failed:', e.message);
        }

        // 3. Retrieve linked explicit entries from app_evidence_links
        try {
            const manualLinks = db.prepare(`
                SELECT * FROM app_evidence_links
                WHERE app_identifier = ? OR package_name = ?
            `).all(cleanApp, cleanPkg);

            manualLinks.forEach(ml => {
                if (ml.evidence_type === 'PHONE_CALL') {
                    callerReports.push({
                        report_id: ml.evidence_id || ml.id,
                        evidence_type: ml.evidence_type,
                        target_value: ml.target_value,
                        attribution_status: ml.attribution_status,
                        attribution_reason: ml.attribution_reason,
                        confidence: ml.confidence,
                        source_origin: ml.source_origin
                    });
                } else if (ml.evidence_type === 'SMS_MESSAGE' || ml.evidence_type === 'WHATSAPP_MESSAGE') {
                    messageReports.push({
                        report_id: ml.evidence_id || ml.id,
                        evidence_type: ml.evidence_type,
                        target_value: ml.target_value,
                        attribution_status: ml.attribution_status,
                        attribution_reason: ml.attribution_reason,
                        confidence: ml.confidence,
                        source_origin: ml.source_origin
                    });
                }
            });
        } catch (e) {
            console.warn('[EVIDENCE LINKING] app_evidence_links lookup failed:', e.message);
        }

        // 4. Summarize Caller Findings
        const stronglySupportedCallers = callerReports.filter(c => c.attribution_status === 'STRONGLY_SUPPORTED_LINK');
        const userClaimedCallers = callerReports.filter(c => c.attribution_status === 'USER_CLAIMED_LINK');
        let callerThreatState = 'NO MAJOR ISSUES DETECTED';
        let callerSummary = 'No predatory or harassing collection calls linked to this application.';

        if (stronglySupportedCallers.length > 0) {
            callerThreatState = 'HIGH RISK';
            callerSummary = `Multiple independent public complaints (${stronglySupportedCallers.length} strongly supported) document repeated aggressive collection or extortion calls.`;
        } else if (userClaimedCallers.length > 0) {
            callerThreatState = 'CAUTION';
            callerSummary = `${userClaimedCallers.length} unverified borrower complaint(s) logged. Under borrower protection guidelines, single unverified claims do not constitute proof of corporate malpractice.`;
        } else if (verifiedContacts.length > 0) {
            callerSummary = `Official lender grievance telephony contact documented: ${verifiedContacts.map(c => c.contact).join(', ')}.`;
        }

        // 5. Summarize Messaging Findings
        const stronglySupportedMessages = messageReports.filter(m => m.attribution_status === 'STRONGLY_SUPPORTED_LINK');
        const userClaimedMessages = messageReports.filter(m => m.attribution_status === 'USER_CLAIMED_LINK');
        let messageThreatState = 'NO MAJOR ISSUES DETECTED';
        let messageSummary = 'No predatory WhatsApp or SMS extortion messages linked to this application.';

        if (stronglySupportedMessages.length > 0) {
            messageThreatState = 'HIGH RISK';
            messageSummary = `Corroborated evidence found of abusive WhatsApp/SMS messages, contact harassment, or advance-fee payment links.`;
        } else if (userClaimedMessages.length > 0) {
            messageThreatState = 'CAUTION';
            messageSummary = `${userClaimedMessages.length} user-submitted message incident(s) claimed. Pending corroboration.`;
        }

        return {
            verified_official_contacts: verifiedContacts,
            caller_findings: {
                threat_state: callerThreatState,
                total_reports_count: callerReports.length,
                verified_contacts_count: verifiedContacts.length,
                strongly_supported_count: stronglySupportedCallers.length,
                user_claimed_count: userClaimedCallers.length,
                summary: callerSummary,
                reports: callerReports.slice(0, 5)
            },
            messaging_findings: {
                threat_state: messageThreatState,
                total_reports_count: messageReports.length,
                strongly_supported_count: stronglySupportedMessages.length,
                user_claimed_count: userClaimedMessages.length,
                summary: messageSummary,
                reports: messageReports.slice(0, 5)
            },
            harassment_complaints: {
                total_count: harassmentComplaints.length,
                strongly_supported_count: harassmentComplaints.filter(h => h.attribution_status === 'STRONGLY_SUPPORTED_LINK').length,
                user_claimed_count: harassmentComplaints.filter(h => h.attribution_status === 'USER_CLAIMED_LINK').length,
                complaints: harassmentComplaints.slice(0, 5)
            },
            evidence_attribution_guarantee: {
                standard: "ScamScope Multi-Party Corroboration Framework",
                rules: [
                    "A single anonymous complaint CANNOT trigger a HIGH RISK classification.",
                    "Attribution requires documented regulatory listing or >= 3 independent corroborated reports.",
                    "Disputed or uncorroborated allegations are clearly distinguished from established corporate facts."
                ]
            }
        };
    }

    /**
     * Records a new linked evidence entry when a user submits a report.
     */
    linkUserSubmission({ reportId, channel, appName, packageName, phoneNumber, evidenceType, description, isHarassment, ipHash }) {
        if (!appName && !packageName && !phoneNumber) return null;

        const cleanApp = (appName || '').trim().toLowerCase();
        const cleanPkg = (packageName || '').trim().toLowerCase();
        const phoneHash = this.hashPhone(phoneNumber);
        const linkId = 'LG-LINK-' + crypto.randomUUID();
        const nowIso = new Date().toISOString();

        // 1. Check if phone number matches official RBI DLA directory
        let attributionStatus = 'USER_CLAIMED_LINK';
        let attributionReason = 'User-submitted incident report claiming association; pending independent multi-party corroboration.';

        if (phoneNumber) {
            try {
                const officialMatch = db.prepare(`
                    SELECT lender_name, app_name 
                    FROM rbi_dla_directory 
                    WHERE grievance_phone LIKE ? OR grievance_mobile LIKE ?
                `).get(`%${phoneNumber.slice(-10)}%`, `%${phoneNumber.slice(-10)}%`);

                if (officialMatch) {
                    attributionStatus = 'VERIFIED_LINK';
                    attributionReason = `Matches documented grievance telephone contact for ${officialMatch.lender_name} in RBI DLA Directory.`;
                }
            } catch (e) {}
        }

        // 2. Check corroboration threshold (>= 3 distinct IP origins)
        if (attributionStatus !== 'VERIFIED_LINK' && phoneHash) {
            try {
                const reporterCount = db.prepare(`
                    SELECT COUNT(DISTINCT ip_hash) as cnt 
                    FROM user_reports 
                    WHERE phone_hash = ?
                `).get(phoneHash);

                if (reporterCount && reporterCount.cnt >= 3) {
                    attributionStatus = 'STRONGLY_SUPPORTED_LINK';
                    attributionReason = `Corroborated by ${reporterCount.cnt} distinct independent reporting origins.`;
                }
            } catch (e) {}
        }

        // 3. Save into app_evidence_links
        try {
            db.prepare(`
                INSERT INTO app_evidence_links (
                    id, app_identifier, package_name, evidence_type, 
                    evidence_id, target_value, attribution_status, 
                    attribution_reason, confidence, source_origin, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                linkId,
                cleanApp || cleanPkg || 'unknown_entity',
                cleanPkg || null,
                channel || 'USER_REPORT',
                reportId,
                phoneHash || cleanApp,
                attributionStatus,
                attributionReason,
                attributionStatus === 'VERIFIED_LINK' ? 1.0 : (attributionStatus === 'STRONGLY_SUPPORTED_LINK' ? 0.85 : 0.40),
                'user_consented_submission',
                nowIso
            );
        } catch (e) {
            console.warn('[EVIDENCE LINKING] Insertion error:', e.message);
        }

        return {
            link_id: linkId,
            attribution_status: attributionStatus,
            attribution_reason: attributionReason
        };
    }
}

module.exports = new EvidenceLinkingService();

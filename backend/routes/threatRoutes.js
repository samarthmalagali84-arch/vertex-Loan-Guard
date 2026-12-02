const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../database/database');
const mlClient = require('../services/mlInferenceClient');
const evidenceLinkingService = require('../services/evidenceLinkingService');

// PII Redaction utility in Node.js
function redactPII(text) {
    if (!text || typeof text !== 'string') return '';
    return text
        .replace(/(\+91[\-\s]?)?[6789]\d{9}/g, '[PHONE_REDACTED]')
        .replace(/\b(?:OTP|code|pin|verification)\s*(?:is|:)?\s*(\d{4,8})\b/gi, 'OTP is [OTP_REDACTED]')
        .replace(/\b\d{9,18}\b/g, '[ACCOUNT_REDACTED]')
        .replace(/[\w\.\-]+@(oksbi|okhdfcbank|okaxis|okicici|paytm|ybl|apl|upi)\b/gi, '[UPI_REDACTED]')
        .replace(/\b\d{4}[\s\-]\d{4}[\s\-]\d{4}\b/g, '[AADHAAR_REDACTED]')
        .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN_REDACTED]')
        .trim();
}

/**
 * POST /api/threats/message
 * Evaluates an SMS, WhatsApp, or email message for predatory loan scams,
 * advance-fee traps, blackmail, and phishing.
 */
router.post('/message', async (req, res) => {
    try {
        const { text, platform, sender } = req.body || {};
        if (!text || String(text).trim().length === 0) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Message text is required.'
            });
        }

        const safeText = redactPII(String(text).trim().slice(0, 3000));
        const result = await mlClient.evaluateMessage({
            text: safeText,
            platform: platform || 'SMS',
            sender: sender ? redactPII(String(sender)) : null
        });

        res.json({
            success: true,
            evaluatedAt: new Date().toISOString(),
            piiRedacted: safeText !== text,
            result
        });
    } catch (err) {
        res.status(500).json({
            error: 'MESSAGE_EVALUATION_FAILED',
            message: err.message
        });
    }
});

/**
 * POST /api/threats/caller
 * Evaluates telephone numbers against privacy-conscious threat intelligence
 * without disclosing personal data or unverified claims.
 */
router.post('/caller', async (req, res) => {
    try {
        const { phoneNumber, phone_number } = req.body;
        const phone = phoneNumber || phone_number;

        if (!phone || String(phone).trim().length < 5) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'A valid telephone number is required.'
            });
        }

        const result = await mlClient.evaluateCaller({
            phoneNumber: String(phone).trim()
        });

        res.json({
            success: true,
            evaluatedAt: new Date().toISOString(),
            result
        });
    } catch (err) {
        res.status(500).json({
            error: 'CALLER_EVALUATION_FAILED',
            message: err.message
        });
    }
});

/**
 * POST /api/threats/apk
 * Inspects uploaded APK binary or declared Android permissions list.
 */
router.post('/apk', async (req, res) => {
    try {
        const { apkBase64, apk_base64, declaredPermissions, declared_permissions, filename } = req.body;
        const b64 = apkBase64 || apk_base64;
        const perms = declaredPermissions || declared_permissions;

        if (!b64 && (!perms || !Array.isArray(perms) || perms.length === 0)) {
            return res.json({
                evaluated: false,
                status: 'NOT_EVALUATED',
                message: 'Neither an APK file nor a list of permissions was provided. Status: NOT EVALUATED to prevent false safety claims.'
            });
        }

        const result = await mlClient.inspectAPK({
            apkBase64: b64 || null,
            declaredPermissions: perms || null,
            filename: filename || 'uploaded_app.apk'
        });

        res.json({
            success: true,
            evaluatedAt: new Date().toISOString(),
            result
        });
    } catch (err) {
        res.status(500).json({
            error: 'APK_ANALYSIS_FAILED',
            message: err.message
        });
    }
});

/**
 * POST /api/threats/loan-document
 * Analyzes uploaded loan agreement, sanction letter, or KFS PDF.
 */
router.post('/loan-document', async (req, res) => {
    try {
        const { pdfBase64, pdf_base64, filename } = req.body;
        const b64 = pdfBase64 || pdf_base64;

        if (!b64 || typeof b64 !== 'string') {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Base64 encoded PDF document content (pdfBase64) is required.'
            });
        }

        const result = await mlClient.analyzeLoanDocument({
            pdfBase64: b64,
            filename: filename || 'loan_agreement.pdf'
        });

        res.json({
            success: true,
            evaluatedAt: new Date().toISOString(),
            result
        });
    } catch (err) {
        res.status(500).json({
            error: 'DOCUMENT_ANALYSIS_FAILED',
            message: err.message
        });
    }
});

/**
 * POST /api/threats/report
 * Multi-channel borrower reporting portal:
 * Allows reporting predatory apps, calls, SMS, WhatsApp threats, and unexpected fees.
 */
router.post('/report', async (req, res) => {
    try {
        const {
            channel, report_channel,
            appName, app_name,
            packageName, package_name,
            phoneNumber, phone_number,
            concernType, concern_type,
            amountInvolved, amount_involved,
            isHarassment, is_harassment,
            evidenceType, evidence_type,
            description,
            evidenceText, evidence_text,
            evidenceUrl, evidence_url
        } = req.body;

        const rawConcern = concernType || concern_type || 'SUSPICIOUS_LENDING_PRACTICE';
        const cleanChannel = (channel || report_channel || 'APP').toUpperCase();
        const cleanAppName = redactPII(String(appName || app_name || 'Unspecified Entity')).slice(0, 150);
        const cleanPkg = (packageName || package_name || '').trim().slice(0, 150) || null;
        const cleanEvidenceType = String(evidenceType || evidence_type || 'UNSPECIFIED').toUpperCase().slice(0, 50);
        const cleanDesc = redactPII(String(description || '')).slice(0, 2000);
        const cleanEvidence = redactPII(String(evidenceText || evidence_text || '')).slice(0, 2000);
        const cleanUrl = String(evidenceUrl || evidence_url || '').trim().slice(0, 500) || null;
        const amountNum = Math.max(0, parseFloat(amountInvolved || amount_involved) || 0);
        const harassmentFlag = (isHarassment === true || isHarassment === 1 || is_harassment === true || is_harassment === 1) ? 1 : 0;

        const rawPhone = phoneNumber || phone_number;
        let phoneHash = null;
        if (rawPhone && String(rawPhone).trim().length >= 5) {
            const cleanDigits = String(rawPhone).replace(/[^\d]/g, '');
            const normalizedPhone = cleanDigits.length === 10 ? '+91' + cleanDigits : '+' + cleanDigits;
            phoneHash = crypto.createHash('sha256').update(normalizedPhone).digest('hex');
        }

        const clientIp = req.ip || req.connection.remoteAddress || '127.0.0.1';
        const ipHash = crypto.createHash('sha256').update(clientIp + 'SCAMSCOPE_SALT').digest('hex').substring(0, 16);

        // Duplicate-Report Control: Check if same IP origin already reported this target recently
        let existing = null;
        if (phoneHash) {
            existing = await db.prepare(`
                SELECT id, status, duplicate_count FROM user_reports
                WHERE ip_hash = ? AND phone_hash = ?
                ORDER BY created_at DESC LIMIT 1
            `).get(ipHash, phoneHash);
        } else if (cleanPkg) {
            existing = await db.prepare(`
                SELECT id, status, duplicate_count FROM user_reports
                WHERE ip_hash = ? AND package_name = ?
                ORDER BY created_at DESC LIMIT 1
            `).get(ipHash, cleanPkg);
        }

        if (existing) {
            // Deduplicate: Increment duplicate count without creating false independent corroboration
            await db.prepare(`
                UPDATE user_reports
                SET duplicate_count = COALESCE(duplicate_count, 0) + 1
                WHERE id = ?
            `).run(existing.id);

            return res.status(200).json({
                success: true,
                reportId: existing.id,
                channel: cleanChannel,
                status: existing.status,
                isDuplicateSubmission: true,
                duplicateCount: (existing.duplicate_count || 0) + 1,
                message: 'Duplicate report logged from the same origin. Multiple submissions from the same reporter are deduplicated and do not constitute independent corroboration.',
                officialRecourse: {
                    nationalCyberCrimePortal: 'https://cybercrime.gov.in (Helpline: 1930)',
                    rbiSachetPortal: 'https://sachet.rbi.org.in/',
                    nationalConsumerHelpline: '1915'
                }
            });
        }

        const reportId = 'LG-THR-' + new Date().getFullYear() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
        const now = new Date().toISOString();

        await db.prepare(`
            INSERT INTO user_reports (
                id, app_name, package_name, store_url,
                concern_type, amount_involved, is_harassment,
                description, evidence_text, status,
                report_date, ip_hash, phone_hash, evidence_type, duplicate_count, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED_PENDING_REVIEW', ?, ?, ?, ?, 0, ?)
        `).run(
            reportId, cleanAppName, cleanPkg, cleanUrl,
            rawConcern, amountNum, harassmentFlag,
            cleanDesc, cleanEvidence, now, ipHash, phoneHash, cleanEvidenceType, now
        );

        // Corroboration verification check: Count distinct independent reporter IPs
        let distinctCount = 1;
        if (phoneHash) {
            const countRow = await db.prepare(`
                SELECT COUNT(DISTINCT ip_hash) as distinct_ips FROM user_reports WHERE phone_hash = ?
            `).get(phoneHash);
            distinctCount = countRow ? countRow.distinct_ips : 1;
            if (distinctCount >= 3) {
                await db.prepare(`
                    UPDATE user_reports SET status = 'CORROBORATED' WHERE phone_hash = ?
                `).run(phoneHash);
            }
        } else if (cleanPkg) {
            const countRow = await db.prepare(`
                SELECT COUNT(DISTINCT ip_hash) as distinct_ips FROM user_reports WHERE package_name = ?
            `).get(cleanPkg);
            distinctCount = countRow ? countRow.distinct_ips : 1;
            if (distinctCount >= 3) {
                await db.prepare(`
                    UPDATE user_reports SET status = 'CORROBORATED' WHERE package_name = ?
                `).run(cleanPkg);
            }
        }

        // Link into Evidence Attribution Layer
        try {
            await evidenceLinkingService.linkUserSubmission({
                reportId,
                channel: cleanChannel,
                appName: cleanAppName,
                packageName: cleanPkg,
                phoneNumber: rawPhone,
                evidenceType: cleanEvidenceType,
                description: cleanDesc,
                isHarassment: harassmentFlag,
                ipHash
            });
        } catch (linkErr) {
            console.warn('[EVIDENCE LINK WARNING] Could not link report:', linkErr.message);
        }

        const finalStatus = distinctCount >= 3 ? 'CORROBORATED' : 'UNVERIFIED_PENDING_REVIEW';

        res.status(201).json({
            success: true,
            reportId,
            channel: cleanChannel,
            status: finalStatus,
            distinctIndependentReporters: distinctCount,
            phoneHashIndexed: Boolean(phoneHash),
            evidenceType: cleanEvidenceType,
            message: distinctCount >= 3 
                ? 'Report logged and corroborated by 3 or more independent reporters.' 
                : 'Report logged securely with automated PII redaction. Classified as unverified pending multi-party corroboration.',
            officialRecourse: {
                nationalCyberCrimePortal: 'https://cybercrime.gov.in (Helpline: 1930)',
                rbiSachetPortal: 'https://sachet.rbi.org.in/',
                nationalConsumerHelpline: '1915'
            }
        });
    } catch (err) {
        res.status(500).json({
            error: 'DATABASE_ERROR',
            message: err.message
        });
    }
});

/**
 * GET /api/threats/app-evidence/:appIdentifier
 * Returns all linked phone numbers, messages, and harassment evidence for a loan app.
 */
router.get('/app-evidence/:appIdentifier', async (req, res) => {
    try {
        const appIdentifier = req.params.appIdentifier;
        const linked = await evidenceLinkingService.getAppLinkedEvidence({
            appName: appIdentifier,
            packageName: appIdentifier
        });
        res.json({
            success: true,
            appIdentifier,
            evidence: linked
        });
    } catch (err) {
        res.status(500).json({
            error: 'EVIDENCE_RETRIEVAL_ERROR',
            message: err.message
        });
    }
});

/**
 * POST /api/threats/dispute
 * Allows users or entities to submit a dispute, correction, or withdrawal.
 */
router.post('/dispute', async (req, res) => {
    try {
        const { reportId, report_id, requesterEmail, reason, details } = req.body;
        const targetId = reportId || report_id;

        if (!targetId || !details) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Target reportId and dispute details are required.'
            });
        }

        const disputeId = 'LG-DIS-' + new Date().getFullYear() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
        const now = new Date().toISOString();

        await db.prepare(`
            INSERT INTO correction_requests (
                id, target_type, target_identifier, requester_email,
                organization, correction_type, details, status, created_at
            ) VALUES (?, 'USER_REPORT', ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?)
        `).run(
            disputeId, targetId, requesterEmail || null,
            'BORROWER_OR_LENDER', reason || 'DISPUTE_OR_WITHDRAWAL', details, now
        );

        res.status(201).json({
            success: true,
            disputeId,
            targetReportId: targetId,
            status: 'PENDING_REVIEW',
            message: 'Dispute request logged. Moderation review will be conducted within 48 hours.'
        });
    } catch (err) {
        res.status(500).json({
            error: 'DATABASE_ERROR',
            message: err.message
        });
    }
});

module.exports = router;

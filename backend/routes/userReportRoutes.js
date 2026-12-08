const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const { optionalAuth } = require('../middleware/auth');

/**
 * Category metadata mapping
 */
const CATEGORIES = {
    'FAKE_APP': { label: 'Fake Loan Application', defaultPortal: 'https://sachet.rbi.org.in', portalName: 'RBI Sachet Portal' },
    'SUSPICIOUS_WEBSITE': { label: 'Suspicious Loan Website', defaultPortal: 'https://cybercrime.gov.in', portalName: 'National Cyber Crime Portal' },
    'FAKE_CALL': { label: 'Fake Loan Call & Extortion', defaultPortal: 'https://cybercrime.gov.in', portalName: 'National Cybercrime Portal / 1930' },
    'WHATSAPP_HARASSMENT': { label: 'WhatsApp Threat & Debt Shaming', defaultPortal: 'https://cybercrime.gov.in', portalName: 'National Cyber Crime Portal (1930)' },
    'SMS_FRAUD': { label: 'Phishing SMS & Fake Loan Offers', defaultPortal: 'https://cybercrime.gov.in', portalName: 'National Cyber Crime Portal' },
    'RECOVERY_HARASSMENT': { label: 'Illegal Recovery Agent Harassment', defaultPortal: 'https://cms.rbi.org.in', portalName: 'RBI Complaint Management System (CMS)' },
    'BLACKMAIL': { label: 'Blackmail / Defamation Threat', defaultPortal: 'https://cybercrime.gov.in', portalName: 'National Cyber Crime Portal (Helpline 1930)' },
    'FINANCIAL_FRAUD': { label: 'Financial Cyber Fraud (Funds Lost)', defaultPortal: 'https://cybercrime.gov.in', portalName: 'Helpline 1930 (Golden Hour Reporting)' },
    'UNAUTHORIZED_ACCESS': { label: 'Unauthorized Access to Contacts / Photos', defaultPortal: 'https://sachet.rbi.org.in', portalName: 'RBI Sachet & Cyber Police' }
};

/**
 * POST /api/reports/submit
 * Builds and saves a structured incident dossier.
 */
router.post('/submit', optionalAuth, async (req, res) => {
    try {
        const {
            category = 'FAKE_APP',
            targetName,
            targetPhone,
            targetUrl,
            narrative,
            transactionRef,
            amountLost = 0,
            evidenceFiles = [],
            userId = 'guest-user',
            contactEmail
        } = req.body || {};
        const effectiveUserId = req.user ? req.user.id : (userId || 'guest-user');

        if (!targetName || !narrative || String(narrative).trim().length < 15) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Please provide the name of the suspicious entity and a detailed incident narrative (minimum 15 characters).'
            });
        }

        const catInfo = CATEGORIES[category] || CATEGORIES['FAKE_APP'];
        const reportId = 'VTX-REP-' + crypto.randomBytes(3).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();

        // Build structured evidence dossier markdown text
        const dossierSummary = `
========================================================================
BORROWBEACON FRAUD & HARASSMENT EVIDENCE DOSSIER
Reference ID: ${reportId}
Generated On: ${createdAt}
========================================================================

1. INCIDENT CATEGORY:
   ${catInfo.label}

2. TARGET ENTITY DETAILS:
   - Name / App / Caller: ${targetName}
   - Contact Phone: ${targetPhone || 'Not provided'}
   - Website / Store Link: ${targetUrl || 'Not provided'}
   - Transaction Reference / UPI: ${transactionRef || 'None'}
   - Financial Loss Reported: ₹${Number(amountLost).toLocaleString('en-IN')}

3. COMPLAINANT NARRATIVE:
   "${String(narrative).trim()}"

4. ATTACHED EVIDENCE ITEMS:
   ${Array.isArray(evidenceFiles) && evidenceFiles.length > 0 ? evidenceFiles.join(', ') : 'Digital logs recorded by BorrowBeacon Client'}

5. RECOMMENDED OFFICIAL FILING DESTINATION:
   - Primary Portal: ${catInfo.portalName} (${catInfo.defaultPortal})
   - Cyber Financial Fraud Emergency: Call 1930 immediately
   - Regulatory Ombudsman: RBI CMS (https://cms.rbi.org.in)

6. LEGAL NOTICE & REGULATORY DISCLAIMER:
   This dossier is compiled to assist the complainant in submitting an accurate,
   verifiable report to law enforcement and regulatory authorities. BorrowBeacon is a digital
   safety platform and does not officially file complaints on your behalf.
========================================================================
        `.trim();

        // Save to user_reports
        await db.prepare(`
            INSERT INTO user_reports (
                id, user_id, app_name, concern_type, report_date, category, target_name, target_phone, target_url,
                narrative, evidence_items, dossier_summary, official_portal, portal_url,
                status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DOSSIER_PREPARED', ?)
        `).run(
            reportId,
            effectiveUserId,
            String(targetName).trim().slice(0, 255),
            category,
            createdAt,
            category,
            String(targetName).trim().slice(0, 255),
            targetPhone ? String(targetPhone).trim().slice(0, 50) : null,
            targetUrl ? String(targetUrl).trim().slice(0, 500) : null,
            String(narrative).trim(),
            JSON.stringify(evidenceFiles),
            dossierSummary,
            catInfo.portalName,
            catInfo.defaultPortal,
            createdAt
        );

        res.status(201).json({
            success: true,
            reportId,
            categoryLabel: catInfo.label,
            dossierSummary,
            officialPortals: [
                {
                    name: 'National Cyber Crime Reporting Portal',
                    url: 'https://cybercrime.gov.in',
                    helpline: '1930',
                    note: 'For financial cyber fraud, call 1930 immediately within the golden hour to freeze illicit beneficiary accounts.'
                },
                {
                    name: 'RBI Sachet Portal',
                    url: 'https://sachet.rbi.org.in',
                    note: 'For complaints against unregistered digital lending apps and unauthorized deposit-taking schemes.'
                },
                {
                    name: 'RBI Complaint Management System (CMS)',
                    url: 'https://cms.rbi.org.in',
                    note: 'For escalating unlawful harassment or breach of Fair Practices Code by registered banks and NBFCs.'
                }
            ],
            disclaimer: 'Report prepared successfully. Please copy this dossier and submit it directly to the designated official portal above. BorrowBeacon does not file legal proceedings on your behalf.',
            createdAt
        });

    } catch (err) {
        res.status(500).json({ error: 'REPORT_SUBMISSION_FAILED', message: err.message });
    }
});

/**
 * GET /api/reports/history
 */
router.get('/history', async (req, res) => {
    try {
        const userId = req.query.userId || 'guest-user';
        const reports = await db.prepare(`
            SELECT id, category, target_name, target_phone, official_portal, status, created_at
            FROM user_reports
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 25
        `).all(userId);
        res.json(reports);
    } catch (err) {
        res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

/**
 * GET /api/reports/:id
 */
router.get('/:id', async (req, res) => {
    try {
        const report = await db.prepare(`
            SELECT * FROM user_reports WHERE id = ?
        `).get(req.params.id);

        if (!report) {
            return res.status(404).json({ error: 'REPORT_NOT_FOUND' });
        }
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const modelInference = require('../services/modelInferenceService');
const { optionalAuth } = require('../middleware/auth');

/**
 * Heuristics for suspicious caller behavior and harassment patterns
 */
const CALL_RISK_TACTICS = [
    {
        pattern: /(rbi|reserve\s+bank|cbi|police|inspector|crime\s+branch|cyber\s+cell)/i,
        code: 'REGULATOR_LAW_ENFORCEMENT_IMPERSONATION',
        label: 'Impersonating RBI officials, police officers, or cybercrime authorities',
        risk: 'HIGH'
    },
    {
        pattern: /(advance|file\s+charge|noc\s+fee|stamp\s+duty|disbursement\s+tax|insurance\s+charge)/i,
        code: 'ADVANCE_PROCESSING_FEE_DEMAND',
        label: 'Demand for upfront fee payment before loan release (Clear indicator of advance fraud)',
        risk: 'HIGH'
    },
    {
        pattern: /(arrest|fir|court|warrant|jail|police\s+at\s+door|defame|contacts|family|friends|morphed|photos|gallery|social\s+media|leak)/i,
        code: 'EXTORTION_AND_HARASSMENT',
        label: 'Abusive extortion, unlawful threats of arrest, photo leakage, or defamation',
        risk: 'CRITICAL'
    },
    {
        pattern: /(otp|anydesk|teamviewer|rustdesk|quicksupport|screen\s+share|apk\s+download)/i,
        code: 'REMOTE_ACCESS_DEVICE_TAKEOVER',
        label: 'Soliciting screen-sharing access or confidential OTPs to compromise banking apps',
        risk: 'CRITICAL'
    },
    {
        pattern: /(pre-approved|sanctioned|lottery|pm\s+yojana|instant\s+credit)/i,
        code: 'UNSOLICITED_PRE_APPROVAL_BAIT',
        label: 'Cold call offering instant uncollateralized loan with zero documentation',
        risk: 'MEDIUM'
    }
];

/**
 * POST /api/calls/check
 */
router.post('/check', optionalAuth, async (req, res) => {
    try {
        const {
            phoneNumber,
            callerClaim = 'UNKNOWN',
            callCategory = 'SUSPICIOUS_CALL',
            conversationNotes = '',
            userId = 'guest-user'
        } = req.body || {};
        const effectiveUserId = req.user ? req.user.id : (userId || 'guest-user');

        if (!phoneNumber || String(phoneNumber).trim().length < 8) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Please provide a valid 10-digit phone number or caller ID.'
            });
        }

        const cleanPhone = String(phoneNumber).trim();
        const notes = String(conversationNotes).trim();

        const detectedTactics = [];
        let riskScore = 15; // Baseline for unknown unsolicited caller

        // Run ML Harassment/Threat Classifier
        const textToAnalyze = `${notes} ${callerClaim}`.trim();
        let mlHarassResult = null;
        if (textToAnalyze.length >= 5) {
            try {
                mlHarassResult = await modelInference.evaluateHarassment(textToAnalyze);
            } catch (mlErr) {
                console.warn('[CALL CHECK ML WARNING]:', mlErr.message);
                mlHarassResult = { success: false, fallback: true, limitations: mlErr.message };
            }
        }

        if (mlHarassResult && mlHarassResult.success) {
            if (mlHarassResult.is_threat_or_harassment) {
                riskScore = Math.max(riskScore, mlHarassResult.risk_score);
                detectedTactics.push({
                    code: 'ML_HARASSMENT_INTIMIDATION',
                    label: `AI Harassment NLP Classifier (${mlHarassResult.algorithm}) flagged intimidation patterns (${(mlHarassResult.calibrated_confidence * 100).toFixed(1)}% confidence)`,
                    severity: 'CRITICAL'
                });
            }
        }

        // Check conversation notes against harassment tactics
        for (const tactic of CALL_RISK_TACTICS) {
            if (tactic.pattern.test(notes) || tactic.pattern.test(callerClaim)) {
                detectedTactics.push({
                    code: tactic.code,
                    label: tactic.label,
                    severity: tactic.risk
                });
                if (tactic.risk === 'CRITICAL') riskScore += 40;
                else if (tactic.risk === 'HIGH') riskScore += 30;
                else riskScore += 15;
            }
        }

        // Additional phone number heuristics (e.g. standard VoIP or suspicious prefixes)
        if (/^(140|0140|\+91140)/.test(cleanPhone)) {
            detectedTactics.push({
                code: 'TELEMARKETING_SERIES',
                label: 'Registered 140-series commercial telemarketing dialer',
                severity: 'INFO'
            });
        }

        const finalScore = Math.min(100, riskScore);

        let riskLevel = 'LOW';
        let recommendedAction = 'Exercise normal caution. Do not share personal financial details without independent verification.';

        if (finalScore >= 65 || detectedTactics.some(t => t.severity === 'CRITICAL')) {
            riskLevel = 'HIGH_RISK';
            recommendedAction = 'CRITICAL ALERT: Cease communication immediately. Do NOT pay any advance fee or install remote access software. Report this number to 1930 and file a complaint on https://sachet.rbi.org.in.';
        } else if (finalScore >= 35) {
            riskLevel = 'SUSPICIOUS';
            recommendedAction = 'SUSPICIOUS CALL: Verify the caller credentials through the lender official customer care number listed on RBI DLA Directory before proceeding.';
        }

        const scanId = 'CALL-' + crypto.randomBytes(4).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();

        // Persist to call_scans table
        try {
            await db.prepare(`
                INSERT INTO call_scans (
                    id, user_id, phone_number, caller_claim, call_category,
                    risk_level, conversation_notes, detected_tactics, recommended_action,
                    official_portal_link, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                scanId,
                effectiveUserId,
                cleanPhone,
                callerClaim,
                callCategory,
                riskLevel,
                notes.substring(0, 2000),
                JSON.stringify(detectedTactics),
                recommendedAction,
                'https://cybercrime.gov.in',
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] Could not persist call check:', dbErr.message);
        }

        res.json({
            scanId,
            phoneNumber: cleanPhone,
            callerClaim,
            callCategory,
            riskScore: finalScore,
            riskLevel,
            detectedTactics,
            recommendedAction,
            rbiGuidelines: [
                'Regulated recovery agents are forbidden from calling before 8:00 AM or after 7:00 PM.',
                'Recovery agents are strictly prohibited from intimidating family, friends, or workplace colleagues.',
                'No legitimate bank or NBFC will ask for advance processing charges into an individual UPI address before disbursal.'
            ],
            helplines: [
                { name: 'National Cyber Crime Helpline', contact: '1930' },
                { name: 'Do Not Call (TRAI DND)', contact: 'SMS START 0 to 1909' },
                { name: 'RBI Sachet Portal', url: 'https://sachet.rbi.org.in' }
            ],
            modelInference: mlHarassResult && mlHarassResult.success ? {
                model: mlHarassResult.model_version,
                algorithm: mlHarassResult.algorithm,
                confidence: mlHarassResult.calibrated_confidence,
                riskScore: mlHarassResult.risk_score,
                isThreat: mlHarassResult.is_threat_or_harassment,
                limitations: mlHarassResult.limitations
            } : {
                status: 'FALLBACK_RULE_ENGINE',
                limitations: mlHarassResult?.limitations || 'Heuristic keyword pattern matching only.'
            },
            createdAt
        });

    } catch (err) {
        res.status(500).json({ error: 'CALL_CHECK_FAILED', message: err.message });
    }
});

/**
 * GET /api/calls/history
 */
router.get('/history', async (req, res) => {
    try {
        const userId = req.query.userId || 'guest-user';
        const calls = await db.prepare(`
            SELECT id, phone_number, caller_claim, call_category, risk_level, created_at
            FROM call_scans
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 20
        `).all(userId);
        res.json(calls);
    } catch (err) {
        res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

module.exports = router;

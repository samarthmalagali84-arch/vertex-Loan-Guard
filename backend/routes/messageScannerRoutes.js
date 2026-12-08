const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const modelInference = require('../services/modelInferenceService');
const { optionalAuth } = require('../middleware/auth');

/**
 * Heuristics and patterns for predatory lending, blackmail, phishing, and fake recovery messages.
 */
const SCAM_PATTERNS = [
    {
        regex: /(contact(s)?|family|friends|phonebook|relatives).*(call|message|defame|inform|leak|send|share)/i,
        threat: 'HARASSMENT_THREAT_TO_CONTACTS',
        label: 'Threatening to contact family or phone contacts (Illegal under RBI Fair Practices Code)',
        score: 45
    },
    {
        regex: /(legal\s+notice|arrest\s+warrant|court\s+summons|police\s+complaint|fir\s+registered|advocate\s+notice)/i,
        threat: 'FAKE_LEGAL_INTIMIDATION',
        label: 'Fabricated legal notice or threat of arrest via informal messaging',
        score: 35
    },
    {
        regex: /(pay\s+within|2\s+hours|1\s+hour|30\s+mins|today\s+before|urgent\s+settlement)/i,
        threat: 'URGENT_EXTORTION_WINDOW',
        label: 'Artificial urgency and short-window extortion deadline',
        score: 25
    },
    {
        regex: /(pre-approved|approved|sanctioned)\s+(₹|rs\.?|inr)?\s*([0-9,]+).*no\s+cibil|instant\s+transfer\s+without\s+documents/i,
        threat: 'UNREALISTIC_PRE_APPROVAL',
        label: 'Unrealistic loan approval without KYC/credit checks (Phishing bait)',
        score: 30
    },
    {
        regex: /(processing\s+fee|file\s+charge|advance\s+fee|security\s+deposit|refundable\s+deposit).*(first|before\s+disbursement|pay\s+now)/i,
        threat: 'ADVANCE_FEE_SCAM',
        label: 'Demand for advance processing fee before loan disbursement (Classic advance fee fraud)',
        score: 40
    },
    {
        regex: /(?<!(?:do\s+not|never|don'?t)\s+)(?:share|send|give|enter|forward|provide|tell|reply\s+with)\s+(?:your\s+)?(?:otp|pin|password|cvv)|(?:upi\s+pin|card\s+cvv|netbanking\s+password)/i,
        threat: 'CREDENTIAL_HARVESTING',
        label: 'Solicitation of confidential OTP or banking credentials',
        score: 50
    },
    {
        regex: /(7\s*days?|7\s*day\s*loan|weekly\s*repayment|1\s*week\s*tenure)/i,
        threat: 'PREDATORY_SEVEN_DAY_LOAN',
        label: 'Predatory 7-day loan cycle with exorbitant rollover penalties',
        score: 40
    }
];

const URL_REGEX = /(https?:\/\/[^\s]+|bit\.ly\/[^\s]+|tinyurl\.com\/[^\s]+|t\.me\/[^\s]+|wa\.me\/[^\s]+)/gi;
const UPI_REGEX = /[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}/g;
const PHONE_REGEX = /(\+91[\-\s]?)?[6789]\d{9}/g;

/**
 * POST /api/messages/scan
 * Analyzes pasted WhatsApp/SMS message or uploaded text evidence.
 */
router.post('/scan', optionalAuth, async (req, res) => {
    try {
        const { messageText, channel = 'WHATSAPP', userId = 'guest-user', screenshotName } = req.body || {};
        const effectiveUserId = req.user ? req.user.id : (userId || 'guest-user');

        if (!messageText || typeof messageText !== 'string' || messageText.trim().length < 5) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Please provide the text of the suspicious message (minimum 5 characters).'
            });
        }

        const text = messageText.trim();
        const extractedUrls = (text.match(URL_REGEX) || []).map(u => u.trim());
        const extractedUpis = (text.match(UPI_REGEX) || []).map(u => u.trim());
        const extractedPhones = (text.match(PHONE_REGEX) || []).map(p => p.trim());

        // 1. Invoke Trained ML Models
        const [mlSmsResult, mlUrlResult] = await Promise.all([
            modelInference.evaluateSms(text),
            extractedUrls.length > 0 ? modelInference.evaluateUrl(extractedUrls[0]) : Promise.resolve(null)
        ]);

        let totalRiskScore = 0;
        const detectedThreats = [];
        const highlightedPhrases = [];

        // Incorporate ML Model Prediction
        if (mlSmsResult && mlSmsResult.success) {
            totalRiskScore = Math.max(totalRiskScore, mlSmsResult.risk_score);
            if (mlSmsResult.is_scam) {
                detectedThreats.push({
                    code: 'ML_STATISTICAL_SMISHING',
                    description: `AI Model (${mlSmsResult.algorithm}) classified text as ${mlSmsResult.risk_category} (${mlSmsResult.calibrated_confidence * 100}% confidence)`,
                    matchedText: text.substring(0, 100)
                });
            }
        }

        // Incorporate ML Phishing URL Prediction
        if (mlUrlResult && mlUrlResult.success) {
            if (mlUrlResult.risk_score >= 50) {
                totalRiskScore = Math.max(totalRiskScore, mlUrlResult.risk_score);
                detectedThreats.push({
                    code: 'ML_PHISHING_URL_DETECTED',
                    description: `Phishing URL Classifier flagged target link: ${mlUrlResult.url} (Risk Score: ${mlUrlResult.risk_score})`,
                    matchedText: mlUrlResult.url
                });
            }
        }

        // Check patterns
        for (const pattern of SCAM_PATTERNS) {
            const match = text.match(pattern.regex);
            if (match) {
                totalRiskScore = Math.max(totalRiskScore, Math.min(100, totalRiskScore + pattern.score * 0.6));
                detectedThreats.push({
                    code: pattern.threat,
                    description: pattern.label,
                    matchedText: match[0]
                });
                highlightedPhrases.push(match[0]);
            }
        }

        // Additional risk signals
        if (extractedUrls.length > 0) {
            const hasShortener = extractedUrls.some(u => /bit\.ly|tinyurl|is\.gd|cutt\.ly|t\.me|wa\.me|drive\.google|apk/i.test(u));
            if (hasShortener) {
                totalRiskScore = Math.max(totalRiskScore, 40);
                detectedThreats.push({
                    code: 'SUSPICIOUS_LINK_SHORTENER',
                    description: 'Shortened or direct APK/WhatsApp link commonly used to mask malicious sites',
                    matchedText: extractedUrls[0]
                });
            }
        }

        if (extractedUpis.length > 0) {
            totalRiskScore = Math.max(totalRiskScore, 35);
            detectedThreats.push({
                code: 'PERSONAL_UPI_TRANSFER',
                description: 'Personal UPI identifier specified for collection instead of verified corporate nodal account',
                matchedText: extractedUpis[0]
            });
        }

        // Cap score at 100
        const finalScore = Math.min(100, Math.max(0, Math.round(totalRiskScore)));

        let classification = 'SAFE_OR_INFORMATIVE';
        let riskBand = 'LOW';
        let threatExplanation = 'No high-risk scam keywords or aggressive recovery threats were identified in this message text.';

        if (finalScore >= 65) {
            classification = 'HIGH_RISK_SCAM_EXTORTION';
            riskBand = 'HIGH_RISK';
            threatExplanation = 'This message exhibits severe characteristics of illegal predatory lending, blackmail, advance fee fraud, or unlawful recovery harassment.';
        } else if (finalScore >= 30) {
            classification = 'SUSPICIOUS_PHISHING';
            riskBand = 'CAUTION';
            threatExplanation = 'This message contains unsolicited loan claims, suspicious payment requests, or high-urgency language that warrants extreme vigilance.';
        }

        const recommendedActions = [
            'Do NOT click any links or download attached files or APKs.',
            'Never share OTPs, UPI PINs, banking passwords, or identity documents.',
            'Under RBI Directions, recovery agents are strictly prohibited from calling your contacts or using abusive language.',
            'Block and report the sender on WhatsApp or your mobile network.',
            'Preserve full screenshots showing sender number, date, and timestamps for cybercrime reporting.',
            'Report financial cyber fraud immediately to National Cybercrime Helpline 1930 or cybercrime.gov.in.'
        ];

        const scanId = 'MSG-' + crypto.randomBytes(4).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();

        // Store scan record in database
        try {
            await db.prepare(`
                INSERT INTO message_scans (
                    id, user_id, channel, message_text, screenshot_name,
                    classification, risk_score, risk_band, detected_threats,
                    phishing_links, upi_ids, threat_explanation, recommended_actions, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                scanId,
                effectiveUserId,
                channel,
                text.substring(0, 3000),
                screenshotName || null,
                classification,
                finalScore,
                riskBand,
                JSON.stringify(detectedThreats),
                JSON.stringify(extractedUrls),
                JSON.stringify(extractedUpis),
                threatExplanation,
                JSON.stringify(recommendedActions),
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] Could not persist message scan:', dbErr.message);
        }

        res.json({
            scanId,
            channel,
            riskScore: finalScore,
            riskBand,
            classification,
            threatExplanation,
            detectedThreats,
            highlightedPhrases,
            extractedEntities: {
                urls: extractedUrls,
                upiIds: extractedUpis,
                phoneNumbers: extractedPhones
            },
            modelInference: {
                smsModel: mlSmsResult && mlSmsResult.success ? {
                    model: mlSmsResult.model_version,
                    algorithm: mlSmsResult.algorithm,
                    confidence: mlSmsResult.calibrated_confidence,
                    limitations: mlSmsResult.limitations
                } : { status: 'FALLBACK_RULE_ENGINE' },
                urlModel: mlUrlResult && mlUrlResult.success ? {
                    model: mlUrlResult.model_version,
                    algorithm: mlUrlResult.algorithm,
                    confidence: mlUrlResult.calibrated_confidence,
                    riskScore: mlUrlResult.risk_score
                } : null
            },
            recommendedActions,
            officialPortals: [
                { name: 'National Cyber Crime Portal', url: 'https://cybercrime.gov.in', helpline: '1930' },
                { name: 'RBI Sachet Portal (Unregulated Entities)', url: 'https://sachet.rbi.org.in' },
                { name: 'RBI Complaint Management System', url: 'https://cms.rbi.org.in' }
            ],
            createdAt
        });

    } catch (err) {
        res.status(500).json({ error: 'SCAN_FAILED', message: err.message });
    }
});

/**
 * GET /api/messages/history
 * Returns previous message scans for the user.
 */
router.get('/history', async (req, res) => {
    try {
        const userId = req.query.userId || 'guest-user';
        const scans = await db.prepare(`
            SELECT id, channel, classification, risk_score, risk_band, message_text, created_at
            FROM message_scans
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 20
        `).all(userId);
        res.json(scans);
    } catch (err) {
        res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

module.exports = router;

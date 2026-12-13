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
        regex: /\b(?:(?:we\s+will|i\s+will|will|gonna|going\s+to)\s+(?:kill|murder|shoot|stab|beat|harm|hurt|assault|kidnap|finish|destroy|attack)|(?:kill|beat|harm|hurt|shoot|stab|murder|attack)\s+(?:u|you|your|ur|him|her|family|everyone)|break\s+(?:your|ur)\s+(?:legs?|bones?|house)|send\s+(?:goons?|gundas?|boys?|men)\s+(?:to|at)|come\s+to\s+(?:your|ur)\s+(?:house|home|office).{0,25}(?:beat|kill|teach|finish)|destroy\s+(?:your|ur)\s+life)\b|(?:jaan\s+se\s+maar|maar\s+(?:dal|dung|deng|de)|khatam\s+kar)/i,
        threat: 'PHYSICAL_VIOLENCE_DEATH_THREAT',
        category: 'VIOLENCE_OR_DEATH_THREAT',
        severity: 'CRITICAL',
        label: 'Explicit physical violence, death threat, or criminal intimidation',
        floorScore: 95,
        score: 95
    },
    {
        regex: /\b(?:if\s+(?:u|you)\s*(?:won'?t|wont|don'?t|dont|did\s*not|didn'?t|didnt|refuse|fail(?:\s+to)?)\s*(?:to\s*)?take\s*(?:a\s+|our\s+|this\s+)?(?:loan|money|cash)|take\s+(?:a\s+)?(?:loan|cash|money)\s+from\s+us.{0,65}(?:kill|harm|beat|hurt|otherwise|or\s+else|if\s+(?:u|you))|forced?\s+(?:to\s+)?take\s+(?:a\s+)?loan|(?:take|borrow)\s+(?:a\s+loan\s+(?:from\s+us\s+)?(?:of\s+)?)?(?:rs\.?|inr|₹)?\s*\d[\d,.]*k?\s*(?:and|&)?\s*(?:repay|pay\s*back|return)\s+(?:rs\.?|inr|₹)?\s*\d[\d,.]*k?\s*(?:if|or|else|otherwise|within))\b/i,
        threat: 'COERCED_LOAN_EXTORTION',
        category: 'COERCIVE_LOAN_EXTORTION',
        severity: 'CRITICAL',
        label: 'Coerced borrowing or predatory loan demand backed by threat/intimidation',
        floorScore: 92,
        score: 92
    },
    {
        regex: /(?:(?:contact(?:s)?|family|friends|frnds|phonebook|relatives|photos|pics|gallery|nudes|morphed).{0,35}(?:call|msg|message|defame|inform|leak|send|share|viral|shame|blackmail)|(?:call|msg|message|defame|inform|leak|send|share|expose|shame)\s+(?:to\s+)?(?:all\s+)?(?:(?:your|ur|my)\s+)?(?:contact(?:s)?|family|friends|frnds|relatives|phonebook))/i,
        threat: 'HARASSMENT_THREAT_TO_CONTACTS',
        category: 'CONTACT_EXTORTION_HARASSMENT',
        severity: 'CRITICAL',
        label: 'Threatening to contact family/phone contacts or leak personal photos (Illegal under RBI Fair Practices Code)',
        floorScore: 88,
        score: 88
    },
    {
        regex: /(legal\s+notice|arrest\s+warrant|court\s+summons|police\s+complaint|fir\s+registered|advocate\s+notice|cyber\s+cell\s+case)/i,
        threat: 'FAKE_LEGAL_INTIMIDATION',
        category: 'LEGAL_INTIMIDATION',
        severity: 'HIGH',
        label: 'Fabricated legal notice or threat of arrest via informal messaging',
        floorScore: 76,
        score: 76
    },
    {
        regex: /(pay\s+within|2\s+hours|1\s+hour|30\s+mins|today\s+before|urgent\s+settlement)/i,
        threat: 'URGENT_EXTORTION_WINDOW',
        category: 'URGENCY_PRESSURE',
        severity: 'MEDIUM',
        label: 'Artificial urgency and short-window payment/extortion deadline',
        floorScore: 45,
        score: 45
    },
    {
        regex: /(pre-approved|approved|sanctioned)\s+(₹|rs\.?|inr)?\s*([0-9,]+).*no\s+cibil|instant\s+transfer\s+without\s+documents/i,
        threat: 'UNREALISTIC_PRE_APPROVAL',
        category: 'LOAN_SCAM_BAIT',
        severity: 'HIGH',
        label: 'Unrealistic loan approval without KYC/credit checks (Phishing bait)',
        floorScore: 68,
        score: 68
    },
    {
        regex: /(processing\s+fee|file\s+charge|advance\s+fee|security\s+deposit|refundable\s+deposit).*(first|before\s+disbursement|pay\s+now)/i,
        threat: 'ADVANCE_FEE_SCAM',
        category: 'ADVANCE_FEE_FRAUD',
        severity: 'CRITICAL',
        label: 'Demand for advance processing fee before loan disbursement (Classic advance fee fraud)',
        floorScore: 85,
        score: 85
    },
    {
        regex: /(?<!(?:do\s+not|never|don'?t)\s+)(?:share|send|give|enter|forward|provide|tell|reply\s+with)\s+(?:your\s+)?(?:otp|pin|password|cvv)|(?:upi\s+pin|card\s+cvv|netbanking\s+password)/i,
        threat: 'CREDENTIAL_HARVESTING',
        category: 'CREDENTIAL_THEFT',
        severity: 'CRITICAL',
        label: 'Solicitation of confidential OTP or banking credentials',
        floorScore: 90,
        score: 90
    },
    {
        regex: /(7\s*days?|7\s*day\s*loan|weekly\s*repayment|1\s*week\s*tenure)/i,
        threat: 'PREDATORY_SEVEN_DAY_LOAN',
        category: 'PREDATORY_LOAN_TERMS',
        severity: 'HIGH',
        label: 'Predatory 7-day loan cycle with exorbitant rollover penalties',
        floorScore: 78,
        score: 78
    },
    {
        regex: /(?:pre-?approved|sanctioned|ready\s+to\s+disburse|unclaimed\s+(?:loan|credit|limit)|congratulations!?\s+.*loan|instant\s+(?:personal\s+)?loan|emergency\s+loan|zero\s+paperwork).*(?:without\s+(?:cibil|documents|paperwork|kyc|guarantor)|no\s+(?:cibil|documents|visit)|in\s+\d+\s+mins?|whatsapp|click\s+(?:here|link|below)|tap\s+to\s+claim|install\s+app)/i,
        threat: 'UNSOLICITED_INSTANT_LOAN_LURE',
        category: 'UNSOLICITED_LOAN_LURE',
        severity: 'HIGH',
        label: 'Unsolicited instant loan offer with zero-KYC/no-CIBIL bait or unverified link (Typical fake loan app trap)',
        floorScore: 74,
        score: 74
    },
    {
        regex: /(?:download|install)\s+(?:our\s+|this\s+)?(?:app|apk)|\.apk\b/i,
        threat: 'SIDELOAD_APK_SOLICITATION',
        category: 'MALWARE_APK_DISTRIBUTION',
        severity: 'CRITICAL',
        label: 'Solicits downloading or installing an external APK outside verified official stores',
        floorScore: 86,
        score: 86
    },
    {
        regex: /(?:take\s+(?:a\s+)?loan|loan\s+(?:has\s+been\s+)?approved|loan\s+amount\s+(?:is\s+)?waiting|withdraw\s+(?:your\s+)?loan).*(?:reply\s+yes|msg\s+back|whatsapp|link|http|bit\.ly|wa\.me|upi)/i,
        threat: 'UNSOLICITED_LOAN_MESSAGE_BAIT',
        category: 'UNSOLICITED_LOAN_LURE',
        severity: 'HIGH',
        label: 'Unsolicited messaging claiming an unrequested loan awaits claim or withdrawal via chat/link',
        floorScore: 72,
        score: 72
    }
];

function detectPredatoryLoanMultiplier(text) {
    const m = String(text || '').match(/(?:take|borrow)\s+(?:a\s+loan\s+(?:from\s+us\s+)?(?:of\s+)?)?(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(k)?\b.{0,45}\b(?:repay|pay\s*back|return)\s+(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(k)?\b/i);
    if (!m) return null;
    const takeAmt = parseFloat(m[1]) * (m[2] ? 1000 : 1);
    const repayAmt = parseFloat(m[3]) * (m[4] ? 1000 : 1);
    if (!takeAmt || !repayAmt || repayAmt < takeAmt * 1.25) return null;
    const pct = Math.round(((repayAmt - takeAmt) / takeAmt) * 100);
    return { matchedText: m[0], takeAmt, repayAmt, markupPct: pct };
}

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

        // 1. Invoke ALL Relevant Trained ML Models (SMS Scam + Harassment/Extortion + URL Phishing)
        const [mlSmsResult, mlHarassResult, mlUrlResult] = await Promise.all([
            modelInference.evaluateSms(text),
            modelInference.evaluateHarassment(text),
            extractedUrls.length > 0 ? modelInference.evaluateUrl(extractedUrls[0]) : Promise.resolve(null)
        ]);

        let ruleScore = 0;
        let modelMaxScore = 0;
        const detectedThreats = [];
        const highlightedPhrases = [];
        const deterministicEvidence = [];

        // Check deterministic security patterns FIRST (explicit evidence drives explainability)
        for (const pattern of SCAM_PATTERNS) {
            const match = text.match(pattern.regex);
            if (match) {
                const floor = pattern.floorScore || pattern.score || 50;
                ruleScore = ruleScore === 0 ? floor : Math.min(100, Math.max(ruleScore, floor) + 3);
                detectedThreats.push({
                    code: pattern.threat,
                    category: pattern.category || pattern.threat,
                    severity: pattern.severity || 'HIGH',
                    source: 'DETERMINISTIC_RULE',
                    description: pattern.label,
                    matchedText: match[0]
                });
                deterministicEvidence.push(`${pattern.category}: "${match[0]}"`);
                highlightedPhrases.push(match[0]);
            }
        }

        // Check coerced predatory loan repayment markup (e.g. "take 20k repay 30k")
        const markupCheck = detectPredatoryLoanMultiplier(text);
        if (markupCheck) {
            const hasThreatToo = detectedThreats.some(t => t.severity === 'CRITICAL');
            const markupFloor = hasThreatToo ? 95 : 74;
            ruleScore = Math.max(ruleScore, markupFloor);
            detectedThreats.push({
                code: 'PREDATORY_REPAYMENT_MARKUP',
                category: 'PREDATORY_LOAN_TERMS',
                severity: hasThreatToo ? 'CRITICAL' : 'HIGH',
                source: 'DETERMINISTIC_RULE',
                description: `Exorbitant repayment demand (+${markupCheck.markupPct}% markup: take ${markupCheck.takeAmt.toLocaleString('en-IN')}, repay ${markupCheck.repayAmt.toLocaleString('en-IN')}).`,
                matchedText: markupCheck.matchedText
            });
            deterministicEvidence.push(`PREDATORY_REPAYMENT_MARKUP (+${markupCheck.markupPct}%)`);
            highlightedPhrases.push(markupCheck.matchedText);
        }

        const hasSevereRuleThreat = detectedThreats.some(t => t.severity === 'CRITICAL' || t.severity === 'HIGH');

        // Incorporate Trained ML Harassment / Extortion NLP Model Prediction
        if (mlHarassResult && mlHarassResult.success) {
            if (mlHarassResult.is_threat_or_harassment) {
                modelMaxScore = Math.max(modelMaxScore, mlHarassResult.risk_score);
                detectedThreats.push({
                    code: 'ML_HARASSMENT_EXTORTION',
                    category: 'HARASSMENT_EXTORTION_NLP',
                    severity: mlHarassResult.risk_score >= 70 ? 'CRITICAL' : 'HIGH',
                    source: `ML_MODEL:${mlHarassResult.model_version}`,
                    description: `AI Harassment NLP (${mlHarassResult.algorithm}) detected ${mlHarassResult.risk_category} patterns (${(mlHarassResult.calibrated_confidence * 100).toFixed(1)}% confidence).`,
                    matchedText: text.substring(0, 100)
                });
            }
        }

        // Incorporate Trained ML SMS Scam Classifier Prediction
        if (mlSmsResult && mlSmsResult.success) {
            if (mlSmsResult.is_scam) {
                modelMaxScore = Math.max(modelMaxScore, mlSmsResult.risk_score);
                detectedThreats.push({
                    code: 'ML_STATISTICAL_SMISHING',
                    category: 'SMS_SCAM_NLP',
                    severity: mlSmsResult.risk_score >= 70 ? 'HIGH' : 'MEDIUM',
                    source: `ML_MODEL:${mlSmsResult.model_version}`,
                    description: `AI SMS Classifier (${mlSmsResult.algorithm}) classified text as ${mlSmsResult.risk_category} (${(mlSmsResult.calibrated_confidence * 100).toFixed(1)}% confidence).`,
                    matchedText: text.substring(0, 100)
                });
            }
        }

        // Incorporate ML Phishing URL Prediction
        if (mlUrlResult && mlUrlResult.success && mlUrlResult.risk_score >= 50) {
            modelMaxScore = Math.max(modelMaxScore, mlUrlResult.risk_score);
            ruleScore = Math.max(ruleScore, mlUrlResult.risk_score);
            detectedThreats.push({
                code: 'ML_PHISHING_URL_DETECTED',
                category: 'PHISHING_URL',
                severity: mlUrlResult.risk_score >= 75 ? 'CRITICAL' : 'HIGH',
                source: `ML_MODEL:${mlUrlResult.model_version}`,
                description: `Phishing URL Classifier flagged link: ${mlUrlResult.url} (Score: ${mlUrlResult.risk_score}/100).`,
                matchedText: mlUrlResult.url
            });
        }

        let totalRiskScore = Math.max(ruleScore, modelMaxScore);
        if (totalRiskScore === 0 && mlSmsResult && mlSmsResult.success) {
            totalRiskScore = Math.max(mlSmsResult.risk_score || 0, mlHarassResult?.risk_score || 0);
        }

        // Protect legitimate bank transaction alerts and clean EMI reminders ONLY when ZERO severe threat rules fired
        const isLegitBankTransaction = (
            /\b(?:a\/c|account)\s*(?:no\.?|xx|\*+)?\s*\d{2,4}\b.*\b(?:credited|debited|avl\.?\s*bal|avail(?:able)?\s*bal|upi\/\d+|neft|imps|emi\s+due|auto-?debit)\b/i.test(text) ||
            /^\s*(?:your\s+)?(?:bank\s+transaction\s+(?:was\s+)?successful|pay\s+your\s+emi\s+before\s+(?:the\s+)?due\s+date)/i.test(text)
        ) && !/wa\.me|bit\.ly|tinyurl|\.apk|\b(?:0%\s*interest|no\s*cibil|without\s+documents|processing\s+fee.*first|security\s+deposit|kill|murder|harm|beat|contacts|family|friends)\b/i.test(text);

        if (isLegitBankTransaction && !hasSevereRuleThreat && extractedUrls.length === 0 && extractedUpis.length === 0) {
            totalRiskScore = Math.min(totalRiskScore, 15);
        }

        const mentionsUnsolicitedLoanOffer = /\b(?:loan\s+(?:offer|approved|sanctioned|limit|waiting)|instant\s+loan|personal\s+loan|get\s+cash\s+now|rupee\s+loan|quick\s+cash|take\s+(?:a\s+)?loan\s+from\s+us)\b/i.test(text);
        if (mentionsUnsolicitedLoanOffer && !isLegitBankTransaction) {
            if (extractedUrls.length > 0 || extractedPhones.length > 0 || String(channel).toUpperCase() === 'WHATSAPP') {
                totalRiskScore = Math.max(totalRiskScore, String(channel).toUpperCase() === 'WHATSAPP' ? 68 : 56);
                if (!detectedThreats.some(t => /UNSOLICITED|PRE_APPROVAL|ADVANCE_FEE|COERCED/.test(t.code))) {
                    detectedThreats.push({
                        code: 'UNSOLICITED_WHATSAPP_LOAN_OFFER',
                        category: 'UNSOLICITED_LOAN_LURE',
                        severity: String(channel).toUpperCase() === 'WHATSAPP' ? 'HIGH' : 'MEDIUM',
                        source: 'CHANNEL_HEURISTIC',
                        description: 'Unsolicited loan solicitation via messaging/link from an unverified sender — regulated RBI lenders cannot force pre-approved loans via random WhatsApp/SMS links.',
                        matchedText: text.substring(0, 90)
                    });
                }
            }
        }

        if (extractedUrls.length > 0) {
            const hasShortener = extractedUrls.some(u => /bit\.ly|tinyurl|is\.gd|cutt\.ly|t\.me|wa\.me|drive\.google|\.apk|\.xyz|\.top|\.buzz|\.icu/i.test(u));
            if (hasShortener) {
                totalRiskScore = Math.max(totalRiskScore, 68);
                detectedThreats.push({
                    code: 'SUSPICIOUS_LINK_SHORTENER',
                    category: 'PHISHING_URL',
                    severity: 'HIGH',
                    source: 'DETERMINISTIC_RULE',
                    description: 'Shortened URL, high-risk TLD, or direct APK/WhatsApp link commonly used to mask malicious loan scam sites.',
                    matchedText: extractedUrls[0]
                });
            }
        }

        if (extractedUpis.length > 0) {
            totalRiskScore = Math.max(totalRiskScore, 52);
            detectedThreats.push({
                code: 'PERSONAL_UPI_TRANSFER',
                category: 'ADVANCE_FEE_FRAUD',
                severity: 'HIGH',
                source: 'DETERMINISTIC_RULE',
                description: 'Personal UPI identifier specified for collection instead of verified corporate nodal account.',
                matchedText: extractedUpis[0]
            });
        }

        // Clean final score & explainable severity / category / reason
        const finalScore = Math.min(100, Math.max(0, Math.round(totalRiskScore)));
        const hasCritical = detectedThreats.some(t => t.severity === 'CRITICAL') || finalScore >= 80;
        const primaryThreat = detectedThreats[0] || null;

        let severity = 'LOW';
        let threatCategory = 'SAFE_OR_BENIGN_NOTICE';
        let classification = 'SAFE_OR_INFORMATIVE';
        let riskBand = 'LOW';
        let threatExplanation = 'No phishing links, coercive loan extortion, violence threats, or scam patterns were detected in this message.';

        if (finalScore >= 65 || hasCritical || hasSevereRuleThreat) {
            severity = hasCritical ? 'CRITICAL' : 'HIGH';
            threatCategory = primaryThreat?.category || 'SCAM_OR_EXTORTION_THREAT';
            classification = detectedThreats.some(t => /VIOLENCE|EXTORTION|HARASSMENT/.test(t.category || t.code))
                ? 'HIGH_RISK_VIOLENCE_OR_EXTORTION'
                : 'HIGH_RISK_SCAM_EXTORTION';
            riskBand = 'HIGH_RISK';
            threatExplanation = primaryThreat
                ? `Flagged (${severity} — ${threatCategory.replace(/_/g, ' ')}): ${primaryThreat.description}`
                : 'This message exhibits severe characteristics of illegal predatory lending, advance fee fraud, or unlawful harassment.';
        } else if (finalScore >= 30) {
            severity = 'MEDIUM';
            threatCategory = primaryThreat?.category || 'SUSPICIOUS_SOLICITATION';
            classification = 'SUSPICIOUS_PHISHING';
            riskBand = 'CAUTION';
            threatExplanation = primaryThreat
                ? `Caution (${threatCategory.replace(/_/g, ' ')}): ${primaryThreat.description}`
                : 'This message contains unsolicited loan claims, suspicious payment requests, or phishing links warranting caution.';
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
            severity,
            threatCategory,
            classification,
            classificationReason: threatExplanation,
            threatExplanation,
            detectedThreats,
            highlightedPhrases,
            evidenceSignals: {
                deterministicRulesMatched: deterministicEvidence,
                smsModelFlagged: Boolean(mlSmsResult && mlSmsResult.success && mlSmsResult.is_scam),
                harassmentModelFlagged: Boolean(mlHarassResult && mlHarassResult.success && mlHarassResult.is_threat_or_harassment),
                urlModelFlagged: Boolean(mlUrlResult && mlUrlResult.success && mlUrlResult.risk_score >= 50)
            },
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
                    riskScore: mlSmsResult.risk_score,
                    isScam: mlSmsResult.is_scam,
                    limitations: mlSmsResult.limitations
                } : { status: 'FALLBACK_RULE_ENGINE' },
                harassmentModel: mlHarassResult && mlHarassResult.success ? {
                    model: mlHarassResult.model_version,
                    algorithm: mlHarassResult.algorithm,
                    confidence: mlHarassResult.calibrated_confidence,
                    riskScore: mlHarassResult.risk_score,
                    isThreat: mlHarassResult.is_threat_or_harassment,
                    limitations: mlHarassResult.limitations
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

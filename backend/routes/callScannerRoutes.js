const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const modelInference = require('../services/modelInferenceService');
const { optionalAuth } = require('../middleware/auth');

/**
 * Heuristics for suspicious caller behavior, extortion, violence, and harassment patterns.
 * Applied STRICTLY to actual caller speech / conversationNotes entered by the user — NEVER dropdown labels!
 */
const CALL_RISK_TACTICS = [
    {
        pattern: /\b(?:(?:we\s+will|i\s+will|will|gonna|going\s+to)\s+(?:kill|murder|shoot|stab|beat|harm|hurt|assault|kidnap|finish|destroy|attack)|(?:kill|beat|harm|hurt)\s+(?:u|you|your|ur|family)|send\s+(?:goons?|gundas?|boys?)|come\s+to\s+(?:your|ur)\s+(?:house|home|office).{0,25}(?:beat|kill|finish))\b|(?:jaan\s+se\s+maar|maar\s+(?:dal|dung|deng|de))/i,
        code: 'PHYSICAL_VIOLENCE_OR_DEATH_THREAT',
        label: 'Caller issued physical violence or death threats (Criminal intimidation — report immediately to 1930 / police)',
        risk: 'CRITICAL',
        floorScore: 95
    },
    {
        pattern: /(rbi|reserve\s+bank|cbi|police|inspector|crime\s+branch|cyber\s+cell|ed\s+officer|magistrate)/i,
        code: 'REGULATOR_LAW_ENFORCEMENT_IMPERSONATION',
        label: 'Impersonating RBI officials, police officers, or cybercrime authorities',
        risk: 'HIGH',
        floorScore: 75
    },
    {
        pattern: /(advance|file\s+charge|noc\s+fee|stamp\s+duty|disbursement\s+tax|insurance\s+charge|processing\s+fee.*(?:first|before|upi)|security\s+deposit)/i,
        code: 'ADVANCE_PROCESSING_FEE_DEMAND',
        label: 'Demand for upfront fee payment before loan release (Clear indicator of advance fee fraud)',
        risk: 'HIGH',
        floorScore: 80
    },
    {
        pattern: /(arrest|fir|court|warrant|jail|police\s+at\s+door|defame|contacts|family|friends|frnds|morphed|photos|pics|gallery|social\s+media|leak)/i,
        code: 'EXTORTION_AND_HARASSMENT',
        label: 'Abusive extortion, unlawful threats of arrest, photo leakage, or contact-list defamation',
        risk: 'CRITICAL',
        floorScore: 88
    },
    {
        pattern: /(otp|anydesk|teamviewer|rustdesk|quicksupport|screen\s+share|apk\s+download|install\s+.*\.apk)/i,
        code: 'REMOTE_ACCESS_DEVICE_TAKEOVER',
        label: 'Soliciting screen-sharing access, APK sideloading, or confidential OTPs to compromise banking apps',
        risk: 'CRITICAL',
        floorScore: 90
    },
    {
        pattern: /(pre-approved|sanctioned|lottery|pm\s+yojana|instant\s+credit|no\s+cibil|if\s+(?:u|you)\s*(?:won'?t|wont|don'?t|dont)\s*take\s*(?:a\s+)?loan)/i,
        code: 'UNSOLICITED_PRE_APPROVAL_BAIT',
        label: 'Unsolicited cold call offering instant uncollateralized loan or pressuring to accept a loan',
        risk: 'MEDIUM',
        floorScore: 48
    }
];

const CALLER_CLAIM_LABELS = {
    UNSPECIFIED: 'Not specified / Number lookup only',
    RECOVERY_AGENT: 'Recovery / Collection Agent',
    BANK_OFFICIAL: 'Bank or NBFC Executive',
    POLICE_IMPERSONATOR: 'Police / Cyber Cell Officer',
    LEGAL_ADVISOR: 'Advocate / Court Notice Caller',
    LOAN_EXECUTIVE: 'Instant Loan Approval Caller'
};

let cachedCallerIntel = null;
function loadCallerThreatIntel() {
    if (cachedCallerIntel) return cachedCallerIntel;
    const intelMap = new Map();
    const csvPath = path.resolve(__dirname, '../../ml_engine/data/processed/caller_spam/caller_threat_intelligence.csv');
    try {
        if (fs.existsSync(csvPath)) {
            const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
            for (let i = 1; i < lines.length; i++) {
                const cleanCols = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
                if (cleanCols.length < 13) continue;
                const [caller_hash, masked_number, report_category, report_count, first_reported_date, last_reported_date, call_frequency, associated_app_or_lender, evidence_type, verification_status, threat_level, confidence_score, alleged_conduct] = cleanCols;
                if (caller_hash) {
                    intelMap.set(caller_hash.toLowerCase(), {
                        callerHash: caller_hash.toLowerCase(),
                        maskedNumber: masked_number,
                        reportCategory: report_category,
                        reportCount: parseInt(report_count, 10) || 1,
                        firstReportedDate: first_reported_date,
                        lastReportedDate: last_reported_date,
                        callFrequency: call_frequency,
                        associatedAppOrLender: associated_app_or_lender,
                        evidenceType: evidence_type,
                        verificationStatus: verification_status,
                        threatLevel: threat_level,
                        confidenceScore: parseFloat(confidence_score) || 0.5,
                        allegedConduct: alleged_conduct
                    });
                }
            }
        }
    } catch (e) {
        console.warn('[CALL_INTEL_LOAD_WARN]:', e.message);
    }
    cachedCallerIntel = intelMap;
    return intelMap;
}

function normalizePhoneDetails(rawPhone) {
    const clean = String(rawPhone || '').trim();
    const digits = clean.replace(/\D/g, '');
    let tenDigits = null;
    if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
        tenDigits = digits;
    } else if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
        tenDigits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) {
        tenDigits = digits.slice(1);
    }
    const e164 = tenDigits ? `+91${tenDigits}` : (digits ? `+${digits}` : clean);
    const candidateHashes = Array.from(new Set([e164, digits, tenDigits].filter(Boolean))).map(val =>
        crypto.createHash('sha256').update(val).digest('hex')
    );
    const isTraiSeries = /^(?:140|0140|\+?91140|160|0160|\+?91160)/.test(clean.replace(/[\s-]/g, ''));
    const isStandardIndianMobile = Boolean(tenDigits);
    return { clean, digits, tenDigits, e164, candidateHashes, isTraiSeries, isStandardIndianMobile };
}

/**
 * POST /api/calls/check
 * Evaluates a caller number using corroborated threat records + optional conversationNotes ONLY.
 * Never flags a bare mobile number or dropdown role selection alone as HIGH_RISK!
 */
router.post('/check', optionalAuth, async (req, res) => {
    try {
        const {
            phoneNumber,
            callerClaim = 'UNSPECIFIED',
            callCategory = 'NUMBER_CHECK',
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

        const phoneMeta = normalizePhoneDetails(phoneNumber);
        if (phoneMeta.digits.length < 8) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Please provide at least 8 numeric digits in the caller phone number.'
            });
        }

        const notes = String(conversationNotes || '').trim();
        const claimKey = String(callerClaim || 'UNSPECIFIED').toUpperCase();
        const claimLabel = CALLER_CLAIM_LABELS[claimKey] || String(callerClaim);

        const detectedTactics = [];
        const verifiedThreatMatches = [];
        let riskScore = null;
        let hasCorroboratedThreatRecord = false;
        let hasMatchedOfficialDirectoryNumber = false;
        let communityReportCount = 0;

        // 1. Check caller_threat_intelligence registry via privacy-preserving SHA-256 hash
        const intelMap = loadCallerThreatIntel();
        let intelMatch = null;
        for (const h of phoneMeta.candidateHashes) {
            if (intelMap.has(h)) {
                intelMatch = intelMap.get(h);
                break;
            }
        }

        if (intelMatch) {
            if (intelMatch.verificationStatus === 'CORROBORATED' || intelMatch.verificationStatus === 'INDEPENDENTLY_VERIFIED') {
                hasCorroboratedThreatRecord = true;
                const intelScore = Math.round((intelMatch.confidenceScore || 0.85) * 100);
                riskScore = Math.max(riskScore ?? 0, intelScore);
                verifiedThreatMatches.push({
                    source: 'Caller Threat Intelligence Registry',
                    verificationStatus: intelMatch.verificationStatus,
                    reportCount: intelMatch.reportCount,
                    category: intelMatch.reportCategory,
                    associatedEntity: intelMatch.associatedAppOrLender,
                    summary: intelMatch.allegedConduct
                });
                detectedTactics.push({
                    code: `THREAT_INTEL_${intelMatch.reportCategory.toUpperCase()}`,
                    label: `Corroborated Cyber Threat Match (${intelMatch.reportCount} reports): ${intelMatch.allegedConduct}`,
                    severity: intelMatch.threatLevel === 'HIGH_RISK' ? 'CRITICAL' : 'MEDIUM'
                });
            } else {
                detectedTactics.push({
                    code: 'UNVERIFIED_SINGLE_THREAT_REPORT',
                    label: `1 uncorroborated single report on record (${intelMatch.reportCategory}). Single reports do not establish fraud without multi-party corroboration.`,
                    severity: 'INFO'
                });
            }
        }

        // 2. Check user_reports (target_phone / phone_hash) and published RBI DLA grievance contacts in database
        try {
            if (phoneMeta.tenDigits) {
                const candidateHashes = phoneMeta.candidateHashes || [];
                const h1 = candidateHashes[0] || '';
                const h2 = candidateHashes[1] || h1;
                const reportRows = await db.all(`
                    SELECT COUNT(*) as c FROM user_reports
                    WHERE REPLACE(REPLACE(REPLACE(COALESCE(target_phone, ''), '-', ''), ' ', ''), '+', '') LIKE ?
                       OR COALESCE(phone_hash, '') IN (?, ?)
                `, `%${phoneMeta.tenDigits}`, h1, h2);
                communityReportCount = reportRows && reportRows[0] ? Number(reportRows[0].c || 0) : 0;

                if (communityReportCount >= 3) {
                    hasCorroboratedThreatRecord = true;
                    riskScore = Math.max(riskScore ?? 0, 72);
                    verifiedThreatMatches.push({
                        source: 'Corroborated BorrowBeacon User Reports',
                        verificationStatus: 'CORROBORATED_MULTI_REPORT',
                        reportCount: communityReportCount,
                        category: 'COMMUNITY_REPORTED_CALLER',
                        summary: `${communityReportCount} separate community reports filed for this phone number.`
                    });
                    detectedTactics.push({
                        code: 'CORROBORATED_COMMUNITY_REPORTS',
                        label: `${communityReportCount} corroborated community reports flagged this number for suspicious lending/recovery calls.`,
                        severity: 'HIGH'
                    });
                } else if (communityReportCount > 0) {
                    detectedTactics.push({
                        code: 'SINGLE_USER_REPORT_UNVERIFIED',
                        label: `${communityReportCount} uncorroborated user report(s) submitted; awaiting independent corroboration.`,
                        severity: 'INFO'
                    });
                }

                // Check official RBI DLA published grievance numbers (exact 10-digit suffix match)
                const officialMatches = await db.all(`
                    SELECT lender_name, app_name, grievance_phone, grievance_mobile
                    FROM rbi_dla_directory
                    WHERE REPLACE(REPLACE(COALESCE(grievance_phone, ''), '-', ''), ' ', '') LIKE ?
                       OR REPLACE(REPLACE(COALESCE(grievance_mobile, ''), '-', ''), ' ', '') LIKE ?
                    LIMIT 3
                `, `%${phoneMeta.tenDigits}`, `%${phoneMeta.tenDigits}`);
                if (officialMatches && officialMatches.length > 0) {
                    hasMatchedOfficialDirectoryNumber = true;
                    detectedTactics.push({
                        code: 'OFFICIAL_GRIEVANCE_CONTACT_MATCH',
                        label: `Digits match published grievance contact for ${officialMatches[0].app_name || officialMatches[0].lender_name} in RBI DLA records. Caller ID spoofing is still possible—hang up and dial back the official number from the lender portal.`,
                        severity: 'INFO'
                    });
                }
            }
        } catch (dbLookupErr) {
            console.warn('[CALL_DB_LOOKUP_WARN]:', dbLookupErr.message);
        }

        // 3. Number metadata (TRAI 140/160 telemarketing series is strictly informational — NEVER marks legitimate!)
        if (phoneMeta.isTraiSeries) {
            detectedTactics.push({
                code: 'TELEMARKETING_SERIES_HEADER',
                label: 'TRAI 140/160 telemarketing/service numbering series detected. Note: Having a 140/160 header alone does NOT prove the caller is an RBI-authorized lender or safe; verify independently.',
                severity: 'INFO'
            });
        }

        // 4. Analyze conversationNotes ONLY when user actually supplied text (NEVER pass dropdown callerClaim!)
        let mlHarassResult = null;
        if (notes.length >= 5) {
            try {
                mlHarassResult = await modelInference.evaluateHarassment(notes);
            } catch (mlErr) {
                console.warn('[CALL CHECK ML WARNING]:', mlErr.message);
                mlHarassResult = { success: false, fallback: true, limitations: mlErr.message };
            }

            let tacticsScore = 0;
            for (const tactic of CALL_RISK_TACTICS) {
                if (tactic.pattern.test(notes)) {
                    tacticsScore = tacticsScore === 0
                        ? tactic.floorScore
                        : Math.min(100, Math.max(tacticsScore, tactic.floorScore) + 4);
                    detectedTactics.push({
                        code: tactic.code,
                        label: tactic.label,
                        severity: tactic.risk
                    });
                }
            }

            if (mlHarassResult && mlHarassResult.success && mlHarassResult.is_threat_or_harassment) {
                detectedTactics.push({
                    code: 'ML_HARASSMENT_INTIMIDATION',
                    label: `AI Harassment NLP (${mlHarassResult.algorithm}) detected intimidation/coercion in conversation notes (${(mlHarassResult.calibrated_confidence * 100).toFixed(1)}% confidence).`,
                    severity: mlHarassResult.risk_score >= 70 ? 'CRITICAL' : 'HIGH'
                });
                tacticsScore = Math.max(tacticsScore, mlHarassResult.risk_score);
            }

            if (tacticsScore > 0) {
                riskScore = Math.max(riskScore ?? 0, tacticsScore);
            } else {
                // Benign / non-threatening conversation notes provided cleanly
                riskScore = Math.max(riskScore ?? 0, mlHarassResult && mlHarassResult.success ? Math.min(25, mlHarassResult.risk_score) : 8);
            }
        }

        // Informational reminder if user manually selected an unverified caller role without conversation notes
        if (notes.length < 5 && claimKey !== 'UNSPECIFIED') {
            detectedTactics.push({
                code: 'UNVERIFIED_CALLER_CLAIM',
                label: `Caller role claim ("${claimLabel}") is unverified without conversation details or independent callback verification.`,
                severity: 'INFO'
            });
        }

        const finalScore = riskScore === null ? null : Math.min(100, Math.max(0, Math.round(riskScore)));
        const hasCriticalTactic = detectedTactics.some(t => t.severity === 'CRITICAL');
        const hasHighTactic = detectedTactics.some(t => t.severity === 'HIGH');

        let riskLevel = 'INSUFFICIENT_EVIDENCE';
        let effectiveCategory = callCategory;
        let recommendedAction =
            'Insufficient Evidence: No corroborated threat reports exist for this number and no abusive call transcript was provided. Because BorrowBeacon cannot query private telecom KYC or rule out Caller ID (CLI) spoofing, verify any financial caller by hanging up and dialing the lender’s official published helpline.';

        if (finalScore !== null && (finalScore >= 65 || hasCriticalTactic || hasHighTactic)) {
            riskLevel = 'HIGH_RISK';
            effectiveCategory = 'SUSPICIOUS_OR_ABUSIVE_CALL';
            recommendedAction = 'CRITICAL ALERT: Do NOT transfer upfront fees, share OTPs, or install remote-access apps (AnyDesk/TeamViewer). Preserve call screenshots/recordings and report to National Cybercrime Helpline 1930 (cybercrime.gov.in) or RBI Sachet.';
        } else if (finalScore !== null && (finalScore >= 35 || detectedTactics.some(t => t.severity === 'MEDIUM'))) {
            riskLevel = 'SUSPICIOUS';
            effectiveCategory = 'CAUTION_VERIFY_CALLER';
            recommendedAction = 'SUSPICIOUS CALL: Independently verify the caller by dialing the lender’s official website/KFS helpline before sharing documents or making payments. Caller ID spoofing is common.';
        } else if (finalScore !== null && notes.length >= 5) {
            riskLevel = 'LOW';
            effectiveCategory = 'NO_ABUSE_DETECTED_IN_NOTES';
            recommendedAction = 'No harassment, extortion, or advance-fee red flags were detected in the conversation notes entered. Keep RBI guardrails in mind (08:00 AM – 07:00 PM calling hours, zero upfront fees) and beware of Caller ID spoofing.';
        } else {
            effectiveCategory = 'UNVERIFIED_NUMBER';
        }

        const callerIdSpoofingNotice = 'Important: Scammers routinely spoof Caller ID (CLI) to look like legitimate banks, police, or RBI numbers. Number format alone (including TRAI 140/160 telemarketing numbers or standard 10-digit Indian mobiles) never proves authenticity or safety.';

        const scanId = 'CALL-' + crypto.randomBytes(4).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();

        // Persist to call_scans table (canonical existing table preserved)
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
                phoneMeta.clean,
                claimKey,
                effectiveCategory,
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

        return res.json({
            scanId,
            phoneNumber: phoneMeta.clean,
            callerClaim: claimKey,
            callerClaimLabel: claimLabel,
            callCategory: effectiveCategory,
            riskScore: finalScore,
            riskLevel,
            detectedTactics,
            recommendedAction,
            callerIdSpoofingNotice,
            evidenceBreakdown: {
                callerClaimReported: claimLabel,
                conversationNotesProvided: notes.length >= 5,
                numberClassification: phoneMeta.isTraiSeries
                    ? 'TRAI_140_160_COMMERCIAL_SERIES'
                    : (phoneMeta.isStandardIndianMobile ? 'STANDARD_INDIAN_MOBILE_FORMAT' : 'OTHER_CALLER_ID'),
                verifiedThreatMatches,
                communityReportCount,
                matchedPublishedGrievanceNumber: hasMatchedOfficialDirectoryNumber,
                corroboratedThreatFound: hasCorroboratedThreatRecord
            },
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
            modelInference: notes.length < 5 ? {
                status: 'SKIPPED_NO_CONVERSATION_NOTES',
                limitations: 'NLP harassment analysis runs only on caller conversation notes entered by the user; caller role dropdowns and raw phone digits are never scored as threatening speech.'
            } : (mlHarassResult && mlHarassResult.success ? {
                model: mlHarassResult.model_version,
                algorithm: mlHarassResult.algorithm,
                confidence: mlHarassResult.calibrated_confidence,
                riskScore: mlHarassResult.risk_score,
                isThreat: mlHarassResult.is_threat_or_harassment,
                limitations: mlHarassResult.limitations
            } : {
                status: 'FALLBACK_RULE_ENGINE',
                limitations: mlHarassResult?.limitations || 'Heuristic keyword pattern matching only.'
            }),
            createdAt
        });
    } catch (err) {
        return res.status(500).json({ error: 'CALL_CHECK_FAILED', message: err.message });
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
        return res.json(calls);
    } catch (err) {
        return res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

module.exports = router;

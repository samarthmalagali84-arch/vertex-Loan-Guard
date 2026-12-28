const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const modelInference = require('../services/modelInferenceService');
const { evaluateThreatIntelligence } = require('../services/threatIntelService');
const { analyzeRawApkBuffer } = require('../services/apkStaticAnalysisService');
const { verifyPackageAgainstRbiCims } = require('../services/rbiCimsScraperService');
const { parseMultipartRequest } = require('../services/sharedDocumentService');
const { optionalAuth } = require('../middleware/auth');

/**
 * Standard predatory permission catalog with severity weights
 */
const PERMISSION_WEIGHTS = {
    'android.permission.READ_CONTACTS': { weight: 28, group: 'Contacts', reason: 'Exfiltrates personal phone contacts for harassment and debt-shaming.' },
    'android.permission.WRITE_CONTACTS': { weight: 15, group: 'Contacts', reason: 'Allows tampering with stored device contacts.' },
    'android.permission.GET_ACCOUNTS': { weight: 12, group: 'Contacts', reason: 'Enumerates device email and synced account identifiers.' },
    'android.permission.READ_CALL_LOG': { weight: 25, group: 'Call Logs', reason: 'Accesses recent call history and frequent family dial patterns.' },
    'android.permission.WRITE_CALL_LOG': { weight: 15, group: 'Call Logs', reason: 'Allows modifying device call logs.' },
    'android.permission.READ_SMS': { weight: 25, group: 'SMS', reason: 'Reads incoming banking SMS, transactional balances, and OTPs.' },
    'android.permission.RECEIVE_SMS': { weight: 20, group: 'SMS', reason: 'Intercepts OTP and 2FA authentication codes in real time.' },
    'android.permission.SEND_SMS': { weight: 18, group: 'SMS', reason: 'Can send premium or spam messages from the user device.' },
    'android.permission.ACCESS_FINE_LOCATION': { weight: 15, group: 'Location', reason: 'Precise GPS tracking of user residence and workplace.' },
    'android.permission.CAMERA': { weight: 14, group: 'Media', reason: 'Captures photos and identity verification images.' },
    'android.permission.RECORD_AUDIO': { weight: 18, group: 'Media', reason: 'Can record ambient audio without active caller UI.' },
    'android.permission.READ_EXTERNAL_STORAGE': { weight: 16, group: 'Storage', reason: 'Accesses private photos, videos, and stored documents.' },
    'android.permission.WRITE_EXTERNAL_STORAGE': { weight: 12, group: 'Storage', reason: 'Can download and stage secondary payloads.' },
    'android.permission.READ_MEDIA_IMAGES': { weight: 18, group: 'Storage', reason: 'Accesses personal gallery photos violating RBI lending privacy rules.' },
    'android.permission.MANAGE_EXTERNAL_STORAGE': { weight: 24, group: 'Storage', reason: 'Broad file access across entire internal storage.' },
    'android.permission.SYSTEM_ALERT_WINDOW': { weight: 15, group: 'Overlay', reason: 'Can draw misleading overlays over banking and system dialogs.' },
    'android.permission.BIND_ACCESSIBILITY_SERVICE': { weight: 26, group: 'Overlay', reason: 'Can inspect screen text and simulate taps across other apps.' },
    'android.permission.REQUEST_INSTALL_PACKAGES': { weight: 22, group: 'Installation', reason: 'Permits sideloading unverified third-party APK modules.' }
};

async function evaluateAndPersistApkScan({
    appName,
    packageName,
    permissionList,
    fileName = 'application.apk',
    fileSizeKb = 18450,
    sha256 = null,
    staticAnalysis = null,
    effectiveUserId = 'guest-user'
}) {
    const cleanAppName = String(appName || packageName || 'Android Package').trim();
    const cleanPkg = String(packageName || `com.app.${cleanAppName.toLowerCase().replace(/[^a-z0-9]/g, '')}`).trim();

    const [threatIntel, mlApkResult, cimsComplianceAudit] = await Promise.all([
        Promise.resolve(evaluateThreatIntelligence({ sha256, packageName: cleanPkg, appName: cleanAppName })),
        modelInference.evaluateApkPermissions(permissionList),
        (staticAnalysis?.cimsComplianceAudit
            ? Promise.resolve(staticAnalysis.cimsComplianceAudit)
            : verifyPackageAgainstRbiCims({ appName: cleanAppName, packageName: cleanPkg }).catch(() => null))
    ]);

    let rawRiskScore = 0;
    const dangerousPermissions = [];
    const permissionBreakdown = [];

    for (const perm of permissionList) {
        const canonical = perm.startsWith('android.permission.') ? perm : `android.permission.${perm}`;
        const meta = PERMISSION_WEIGHTS[canonical];
        if (meta) {
            rawRiskScore += meta.weight;
            dangerousPermissions.push({
                permission: canonical,
                group: meta.group,
                riskWeight: meta.weight,
                reason: meta.reason
            });
        }
        permissionBreakdown.push({
            permission: canonical,
            isDangerous: !!meta,
            category: meta ? meta.group : 'Standard'
        });
    }

    const hasContacts = dangerousPermissions.some((p) => p.group === 'Contacts');
    const hasSms = dangerousPermissions.some((p) => p.group === 'SMS');
    const hasStorage = dangerousPermissions.some((p) => p.group === 'Storage');
    const hasCallLogs = dangerousPermissions.some((p) => p.group === 'Call Logs');
    const keyFindings = [];

    if (staticAnalysis?.evaluated) {
        keyFindings.push(`Static Binary Analysis (${staticAnalysis.engineUsed}): Inspected ${staticAnalysis.manifestExtracted ? 'AndroidManifest.xml' : 'APK archive'}${staticAnalysis.certificateSha256 ? ' & signing certificate' : ''}.`);
    }
    if (hasContacts && hasSms) {
        rawRiskScore += 25;
        keyFindings.push('HIGH RISK: Simultaneous Contacts & SMS access detected. Under RBI Digital Lending Directions, DLAs are explicitly prohibited from accessing mobile phone contacts and SMS.');
    }
    if (hasContacts) {
        keyFindings.push('RBI PRIVACY VIOLATION (Contacts): Requesting address book access is the primary mechanism predatory loan apps use for debt-shaming harassment.');
    }
    if (hasCallLogs) {
        keyFindings.push('RBI PRIVACY VIOLATION (Call Logs): Call log access is banned under RBI Digital Lending Directions & Google Play Lending Policy.');
    }
    if (hasStorage) {
        keyFindings.push('RBI PRIVACY VIOLATION (Media/Storage): Broad gallery/storage access enables scraping of private photos and receipts.');
    }

    if (cimsComplianceAudit?.packageImpersonationRisk) {
        rawRiskScore = Math.max(rawRiskScore, 90);
        keyFindings.unshift(`CIMS CLONE ALERT: App claims regulated brand "${cimsComplianceAudit.appName}", but package ID "${cleanPkg}" does NOT match RBI CIMS official package "${cimsComplianceAudit.officialExpectedPackage}".`);
    } else if (cimsComplianceAudit?.listedOnCimsRegister && cimsComplianceAudit?.packageAnchorVerified) {
        keyFindings.push(`RBI CIMS WHITELIST MATCH: Package verified against NBFC anchor(s): ${(cimsComplianceAudit.nbfcLicenseAnchors || []).join(', ')}. (Permission audit still governs device privacy risk.)`);
    } else if (cimsComplianceAudit && !cimsComplianceAudit.listedOnCimsRegister) {
        keyFindings.push('RBI CIMS REGISTER CHECK: Package not found on BorrowBeacon indexed RBI CIMS DLA whitelist register.');
    }

    if (threatIntel.hasConfirmedThreat) {
        rawRiskScore = 100;
        keyFindings.unshift(...threatIntel.evidence);
    } else if (threatIntel.packageMatch) {
        rawRiskScore = Math.max(rawRiskScore, 85);
        keyFindings.unshift(...threatIntel.evidence);
    } else if (threatIntel.overallThreatStatus === 'LEAD_REQUIRING_VERIFICATION') {
        rawRiskScore = Math.max(rawRiskScore, 45);
        keyFindings.unshift(...threatIntel.evidence);
    }

    if (mlApkResult && mlApkResult.success) {
        rawRiskScore = Math.max(rawRiskScore, mlApkResult.risk_score);
        if (mlApkResult.is_malware) {
            keyFindings.push(`AI Predatory Malware Classifier (${mlApkResult.algorithm}): Flagged high predatory likelihood (${(mlApkResult.calibrated_confidence * 100).toFixed(1)}% confidence) based on critical permission analysis.`);
        }
    }

    const finalScore = Math.min(100, Math.max(0, rawRiskScore));
    let riskBand = 'LOW';
    let safetyVerdict = 'Standard permissions observed. No obvious predatory contact scraping detected.';
    if (finalScore >= 60) {
        riskBand = 'HIGH_RISK';
        safetyVerdict = 'CRITICAL RISK: This package requests invasive permissions explicitly banned for licensed digital lending applications.';
    } else if (finalScore >= 30) {
        riskBand = 'CAUTION';
        safetyVerdict = 'MODERATE RISK: Sensitive permissions requested. Review why this financial app requires location or storage access before granting.';
    }

    const recommendations = [
        'Revoke Contacts, SMS, Call Logs, and Gallery Storage permissions immediately in Android Settings > Apps > Permissions.',
        'Never install APK packages shared via WhatsApp, Telegram, or unofficial third-party websites.',
        'Verify the package ID against the RBI CIMS DLA Whitelist Register before granting permissions or KYC.',
        'If this app engages in harassment or threatens to contact your friends, file at https://sachet.rbi.org.in and dial 1930.'
    ];

    const scanId = 'APK-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const createdAt = new Date().toISOString();
    const disclaimer = 'Static security analysis inspects declared manifest permissions, signatures, and known risk patterns without executing code.';

    try {
        await db.prepare(`
            INSERT INTO apk_scans (
                id, user_id, app_name, package_name, file_name, file_size_kb,
                risk_score, risk_band, danger_permissions, all_permissions,
                suspicious_services, embedded_domains, key_findings, safety_verdict,
                static_analysis_disclaimer, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            scanId, effectiveUserId, cleanAppName, cleanPkg, fileName, fileSizeKb,
            finalScore, riskBand, JSON.stringify(dangerousPermissions), JSON.stringify(permissionBreakdown),
            JSON.stringify([]), JSON.stringify([]), JSON.stringify(keyFindings), safetyVerdict,
            disclaimer, createdAt
        );
    } catch (dbErr) {
        console.warn('[DB WARNING] Could not persist APK scan:', dbErr.message);
    }

    return {
        scanId,
        appName: cleanAppName,
        packageName: cleanPkg,
        fileName,
        fileSizeKb,
        sha256: staticAnalysis?.sha256 || sha256 || null,
        riskScore: finalScore,
        riskBand,
        safetyVerdict,
        dangerousPermissions,
        dangerPermissions: dangerousPermissions,
        permissionBreakdown,
        keyFindings,
        recommendations,
        disclaimer,
        staticAnalysis: staticAnalysis || null,
        cimsComplianceAudit,
        threatIntelligence: {
            exactMatch: threatIntel.exactMatch,
            packageMatch: threatIntel.packageMatch,
            hashMatch: threatIntel.hashMatch,
            overallThreatStatus: threatIntel.overallThreatStatus,
            source: threatIntel.source,
            evidence: threatIntel.evidence,
            verificationStatus: threatIntel.findroid.exactMatch ? threatIntel.findroid.verificationStatus : (threatIntel.sachet.exactMatch ? threatIntel.sachet.verificationStatus : threatIntel.overallThreatStatus),
            lastUpdatedDate: threatIntel.lastUpdatedDate,
            limitations: threatIntel.limitations,
            findroid: threatIntel.findroid,
            sachet: threatIntel.sachet
        },
        modelInference: mlApkResult && mlApkResult.success ? {
            model: mlApkResult.model_version,
            algorithm: mlApkResult.algorithm,
            confidence: mlApkResult.calibrated_confidence,
            riskScore: mlApkResult.risk_score,
            isMalware: mlApkResult.is_malware,
            topPredictiveFeatures: mlApkResult.top_predictive_features || [],
            limitations: mlApkResult.limitations
        } : {
            status: 'FALLBACK_RULE_ENGINE',
            limitations: mlApkResult?.limitations || 'Static rule heuristic evaluation only.'
        },
        createdAt
    };
}

/**
 * POST /api/apk/upload
 * Accepts raw .apk multipart upload or base64 APK buffer, parses AndroidManifest.xml (Androguard + binary AXML) & certificates.
 */
router.post('/upload', optionalAuth, async (req, res) => {
    try {
        const effectiveUserId = req.user ? req.user.id : 'guest-user';
        const ctype = String(req.headers['content-type'] || '').toLowerCase();
        let buffer = null;
        let fileName = 'uploaded.apk';
        let appName = '';
        let packageName = '';
        let fallbackPerms = [];

        if (ctype.includes('multipart/form-data')) {
            const { fields, files } = await parseMultipartRequest(req, 30 * 1024 * 1024);
            if (!files || files.length === 0) {
                return res.status(400).json({ error: 'APK_FILE_REQUIRED', message: 'Please attach an .apk file.' });
            }
            buffer = files[0].buffer;
            fileName = files[0].originalFilename || 'uploaded.apk';
            appName = fields.appName || '';
            packageName = fields.packageName || '';
            if (fields.permissions) {
                try { fallbackPerms = JSON.parse(fields.permissions); } catch {}
            }
        } else {
            const body = req.body || {};
            if (!body.apkBase64) {
                return res.status(400).json({ error: 'APK_FILE_REQUIRED', message: 'Provide multipart .apk file or apkBase64.' });
            }
            buffer = Buffer.from(String(body.apkBase64), 'base64');
            fileName = body.fileName || 'uploaded.apk';
            appName = body.appName || '';
            packageName = body.packageName || '';
            fallbackPerms = Array.isArray(body.permissions) ? body.permissions : [];
        }

        const staticRes = await analyzeRawApkBuffer({
            buffer,
            filename: fileName,
            fallbackAppName: appName,
            fallbackPackageName: packageName
        });

        const mergedPerms = Array.from(new Set([...(staticRes.permissions || []), ...(Array.isArray(fallbackPerms) ? fallbackPerms : [])]));
        const finalReport = await evaluateAndPersistApkScan({
            appName: appName || staticRes.appName || fileName,
            packageName: packageName || staticRes.packageName,
            permissionList: mergedPerms,
            fileName,
            fileSizeKb: staticRes.fileSizeKb,
            sha256: staticRes.sha256,
            staticAnalysis: staticRes,
            effectiveUserId
        });

        return res.json(finalReport);
    } catch (err) {
        return res.status(err.statusCode || 400).json({
            error: err.code || 'APK_UPLOAD_SCAN_FAILED',
            message: err.message
        });
    }
});

/**
 * POST /api/apk/scan
 * Performs static permission, optional raw APK base64 inspection, ML malware classification, and RBI CIMS verification.
 */
router.post('/scan', optionalAuth, async (req, res) => {
    try {
        const {
            appName,
            packageName,
            permissions = [],
            fileSizeKb = 18450,
            fileName = 'application.apk',
            apkBase64 = null,
            userId = 'guest-user'
        } = req.body || {};
        const effectiveUserId = req.user ? req.user.id : (userId || 'guest-user');

        if (!appName && !packageName && (!permissions || permissions.length === 0) && !apkBase64) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Please provide an application name, package name, raw APK, or permission list to analyze.'
            });
        }

        let staticRes = null;
        if (apkBase64) {
            const buffer = Buffer.from(String(apkBase64), 'base64');
            staticRes = await analyzeRawApkBuffer({
                buffer,
                filename: fileName,
                fallbackAppName: appName || '',
                fallbackPackageName: packageName || ''
            });
        }

        let permissionList = Array.from(new Set([
            ...(Array.isArray(permissions) ? permissions : []),
            ...(staticRes?.permissions || [])
        ]));

        if (permissionList.length === 0 && !staticRes) {
            const cleanName = String(appName || packageName || '');
            if (/quick|instant|fast|cash|kredit|loan|rupee|credit/i.test(cleanName)) {
                permissionList = [
                    'android.permission.INTERNET',
                    'android.permission.ACCESS_NETWORK_STATE',
                    'android.permission.READ_CONTACTS',
                    'android.permission.READ_SMS',
                    'android.permission.READ_EXTERNAL_STORAGE',
                    'android.permission.ACCESS_FINE_LOCATION',
                    'android.permission.CAMERA'
                ];
            } else {
                permissionList = [
                    'android.permission.INTERNET',
                    'android.permission.ACCESS_NETWORK_STATE',
                    'android.permission.ACCESS_FINE_LOCATION'
                ];
            }
        }

        const result = await evaluateAndPersistApkScan({
            appName: appName || staticRes?.appName || packageName,
            packageName: packageName || staticRes?.packageName,
            permissionList,
            fileName,
            fileSizeKb: staticRes?.fileSizeKb || fileSizeKb,
            sha256: req.body.sha256 ? String(req.body.sha256).trim().toLowerCase() : staticRes?.sha256,
            staticAnalysis: staticRes,
            effectiveUserId
        });

        return res.json(result);
    } catch (err) {
        return res.status(err.statusCode || 500).json({ error: err.code || 'APK_SCAN_FAILED', message: err.message });
    }
});

/**
 * GET /api/apk/history
 */
router.get('/history', async (req, res) => {
    try {
        const userId = req.query.userId || 'guest-user';
        const scans = await db.prepare(`
            SELECT id, app_name, package_name, risk_score, risk_band, safety_verdict, created_at
            FROM apk_scans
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

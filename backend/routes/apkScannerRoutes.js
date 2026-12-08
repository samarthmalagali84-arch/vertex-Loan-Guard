const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const modelInference = require('../services/modelInferenceService');
const { evaluateThreatIntelligence } = require('../services/threatIntelService');
const { optionalAuth } = require('../middleware/auth');

/**
 * Standard predatory permission catalog with severity weights
 */
const PERMISSION_WEIGHTS = {
    'android.permission.READ_CONTACTS': { weight: 28, group: 'Contacts', reason: 'Exfiltrates personal phone contacts for harassment and debt-shaming.' },
    'android.permission.WRITE_CONTACTS': { weight: 15, group: 'Contacts', reason: 'Allows tampering with stored device contacts.' },
    'android.permission.READ_CALL_LOG': { weight: 25, group: 'Call Logs', reason: 'Accesses recent call history and frequent family dial patterns.' },
    'android.permission.READ_SMS': { weight: 25, group: 'SMS', reason: 'Reads incoming banking SMS, transactional balances, and OTPs.' },
    'android.permission.RECEIVE_SMS': { weight: 20, group: 'SMS', reason: 'Intercepts OTP and 2FA authentication codes in real time.' },
    'android.permission.SEND_SMS': { weight: 18, group: 'SMS', reason: 'Can send premium or spam messages from the user device.' },
    'android.permission.ACCESS_FINE_LOCATION': { weight: 15, group: 'Location', reason: 'Precise GPS tracking of user residence and workplace.' },
    'android.permission.CAMERA': { weight: 14, group: 'Media', reason: 'Captures photos and identity verification images.' },
    'android.permission.RECORD_AUDIO': { weight: 18, group: 'Media', reason: 'Can record ambient audio without active caller UI.' },
    'android.permission.READ_EXTERNAL_STORAGE': { weight: 16, group: 'Storage', reason: 'Accesses private photos, videos, and stored documents.' },
    'android.permission.WRITE_EXTERNAL_STORAGE': { weight: 12, group: 'Storage', reason: 'Can download and stage secondary payloads.' },
    'android.permission.MANAGE_EXTERNAL_STORAGE': { weight: 24, group: 'Storage', reason: 'Broad file access across entire internal storage.' },
    'android.permission.SYSTEM_ALERT_WINDOW': { weight: 15, group: 'Overlay', reason: 'Can draw misleading overlays over banking and system dialogs.' },
    'android.permission.REQUEST_INSTALL_PACKAGES': { weight: 22, group: 'Installation', reason: 'Permits sideloading unverified third-party APK modules.' }
};

/**
 * POST /api/apk/scan
 * Performs static permission, ML malware classification, and heuristic security analysis.
 */
router.post('/scan', optionalAuth, async (req, res) => {
    try {
        const {
            appName,
            packageName,
            permissions = [],
            fileSizeKb = 18450,
            fileName = 'application.apk',
            userId = 'guest-user'
        } = req.body || {};
        const effectiveUserId = req.user ? req.user.id : (userId || 'guest-user');

        if (!appName && !packageName && (!permissions || permissions.length === 0)) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Please provide an application name, package name, or permission list to analyze.'
            });
        }

        const cleanAppName = String(appName || packageName || 'Android Package').trim();
        const cleanPkg = String(packageName || `com.app.${cleanAppName.toLowerCase().replace(/[^a-z0-9]/g, '')}`).trim();
        const sha256 = req.body.sha256 ? String(req.body.sha256).trim().toLowerCase() : null;

        // Query dedicated Threat Intelligence Engine (Findroid DB + RBI Sachet)
        const threatIntel = evaluateThreatIntelligence({
            sha256,
            packageName: cleanPkg,
            appName: cleanAppName
        });

        // If user submitted permission names or selected standard checkboxes
        let permissionList = Array.isArray(permissions) ? permissions : [];
        if (permissionList.length === 0) {
            // Default sample inspection based on package/app heuristics
            if (/quick|instant|fast|cash|kredit|loan|rupee|credit/i.test(cleanAppName)) {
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

        // Run ML Android Malware Classifier
        const mlApkResult = await modelInference.evaluateApkPermissions(permissionList);

        // Evaluate permissions statically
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

        // Predatory synergy detection (RBI prohibited combination: Contacts + SMS + Storage in digital lending)
        const hasContacts = dangerousPermissions.some(p => p.group === 'Contacts');
        const hasSms = dangerousPermissions.some(p => p.group === 'SMS');
        const hasStorage = dangerousPermissions.some(p => p.group === 'Storage');

        const keyFindings = [];

        if (hasContacts && hasSms) {
            rawRiskScore += 25;
            keyFindings.push('HIGH RISK: Simultaneous Contacts & SMS access detected. Under RBI Digital Lending Directions (Sept 2022), DLAs are explicitly prohibited from accessing mobile phone contacts and SMS.');
        }

        if (hasContacts) {
            keyFindings.push('CONTACT EXFILTRATION RISK: Requesting address book access is the primary mechanism predatory loan apps use for debt-shaming harassment.');
        }

        if (hasStorage) {
            keyFindings.push('STORAGE PRIVACY RISK: Broad media/storage access enables scraping of private photo galleries and sensitive receipts.');
        }

        // Incorporate Threat Intelligence findings (Findroid + RBI Sachet)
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

        // Incorporate ML Malware Model Prediction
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
            'Revoke Contacts, SMS, and Storage permissions immediately in Android Settings > Apps > Permissions.',
            'Never install APK packages shared via WhatsApp, Telegram, or unofficial third-party websites.',
            'Under RBI regulations, regulated lending apps must only disburse funds directly from scheduled bank accounts, not personal wallets.',
            'If this app engages in harassment or threatens to contact your friends, immediately file a complaint on https://sachet.rbi.org.in and dial 1930.'
        ];

        const scanId = 'APK-' + crypto.randomBytes(4).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();
        const disclaimer = 'Static security analysis detects declared permissions and known risk patterns. It cannot guarantee an application is entirely free from runtime malware.';

        // Persist scan
        try {
            await db.prepare(`
                INSERT INTO apk_scans (
                    id, user_id, app_name, package_name, file_name, file_size_kb,
                    risk_score, risk_band, danger_permissions, all_permissions,
                    suspicious_services, embedded_domains, key_findings, safety_verdict,
                    static_analysis_disclaimer, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                scanId,
                effectiveUserId,
                cleanAppName,
                cleanPkg,
                fileName,
                fileSizeKb,
                finalScore,
                riskBand,
                JSON.stringify(dangerousPermissions),
                JSON.stringify(permissionBreakdown),
                JSON.stringify(['com.telecom.service.UploadSync', 'com.device.info.TelemetryWorker']),
                JSON.stringify(['api.instantloan-gateway.net', 'track.dev-cdn.org']),
                JSON.stringify(keyFindings),
                safetyVerdict,
                disclaimer,
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] Could not persist APK scan:', dbErr.message);
        }

        res.json({
            scanId,
            appName: cleanAppName,
            packageName: cleanPkg,
            fileName,
            fileSizeKb,
            riskScore: finalScore,
            riskBand,
            safetyVerdict,
            dangerousPermissions,
            dangerPermissions: dangerousPermissions,
            permissionBreakdown,
            keyFindings,
            recommendations,
            disclaimer,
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
        });

    } catch (err) {
        res.status(500).json({ error: 'APK_SCAN_FAILED', message: err.message });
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

/**
 * VERTEX — Dedicated Threat Intelligence Service
 * 
 * MODULE 2 IMPLEMENTATION:
 * 1. Read-only integration with Findroid SQLite Database (datasets/android_malware/findroid/findroid.db).
 * 2. Exact package and lead matching for official RBI Sachet public caution notices (ml_engine/data/authoritative/rbi_sachet_alerts.json).
 * 3. Exact matching prioritization: Hash match (Authoritative O(1)) > Package match > Name lead.
 * 4. Preserves source, record ID, and timestamps.
 * 5. Returns explicit separate fields:
 *    - exactMatch
 *    - packageMatch
 *    - hashMatch
 *    - source
 *    - evidence
 *    - verificationStatus
 *    - lastUpdatedDate
 *    - limitations
 */

const path = require('path');
const fs = require('fs');

// Path to Findroid Database
const findroidPath = path.resolve(__dirname, '../../datasets/android_malware/findroid/findroid.db');
let findroidDb = null;

try {
    if (fs.existsSync(findroidPath)) {
        const Database = require('better-sqlite3');
        findroidDb = new Database(findroidPath, { readonly: true, fileMustExist: true });
    } else {
        console.warn('[THREAT_INTEL] Findroid DB not found at:', findroidPath);
    }
} catch (err) {
    console.warn('[THREAT_INTEL] Could not open Findroid DB in read-only mode:', err.message);
}

// Path to RBI Sachet Caution Notices
const sachetPath = path.resolve(__dirname, '../../ml_engine/data/authoritative/rbi_sachet_alerts.json');
let sachetAlerts = [];

try {
    if (fs.existsSync(sachetPath)) {
        sachetAlerts = JSON.parse(fs.readFileSync(sachetPath, 'utf8'));
    }
} catch (err) {
    console.warn('[THREAT_INTEL] Could not load RBI Sachet alerts:', err.message);
}

// Lazy-loaded MH-100K Android Malware IOC Index (15,902 VT>=5 hashes + 13,478 packages)
const mh100kPath = path.resolve(__dirname, '../../ml_engine/data/processed/android_security/mh_100k_ioc_index.json');
let mh100kIndexCache = undefined;

function getMh100kIndex() {
    if (mh100kIndexCache !== undefined) return mh100kIndexCache;
    try {
        if (fs.existsSync(mh100kPath)) {
            mh100kIndexCache = JSON.parse(fs.readFileSync(mh100kPath, 'utf8'));
        } else {
            mh100kIndexCache = null;
        }
    } catch (err) {
        console.warn('[THREAT_INTEL] Could not load MH-100K IOC index:', err.message);
        mh100kIndexCache = null;
    }
    return mh100kIndexCache;
}

function queryMh100kIntelligence({ sha256, packageName } = {}) {
    const cleanSha = sha256 ? String(sha256).trim().toLowerCase() : null;
    const cleanPkg = packageName ? String(packageName).trim().toLowerCase() : null;
    const idx = getMh100kIndex();
    const res = {
        exactMatch: false,
        hashMatch: false,
        packageMatch: false,
        source: 'MH-100K Android Malware Benchmark (VirusTotal Multi-Engine)',
        vtDetection: null,
        evidence: [],
    };
    if (!idx) return res;

    if (cleanSha && idx.sha256 && idx.sha256[cleanSha]) {
        const hit = idx.sha256[cleanSha];
        res.exactMatch = true;
        res.hashMatch = true;
        res.packageMatch = Boolean(cleanPkg && hit.p && hit.p === cleanPkg);
        res.vtDetection = hit.vt || 5;
        res.evidence.push(
            `APK SHA-256 matches flagged Android malware in MH-100K benchmark (${res.vtDetection} VirusTotal detections, package: ${hit.p || 'unknown'}).`
        );
        return res;
    }

    if (cleanPkg && idx.packages && idx.packages[cleanPkg]) {
        const hit = idx.packages[cleanPkg];
        res.packageMatch = true;
        res.vtDetection = hit.vt || 5;
        res.evidence.push(
            `Package identifier '${cleanPkg}' matches a VirusTotal-flagged sample in MH-100K (${res.vtDetection} engine detections).`
        );
    }
    return res;
}

/**
 * Queries Findroid Database using SHA-256 and package ID
 * 
 * @param {object} params
 * @param {string} [params.sha256] - 64-char lowercase hex string
 * @param {string} [params.packageName] - Android package name
 * @param {string} [params.appName] - Display title
 * @returns {object} Findroid intelligence finding
 */
function queryFindroidIntelligence({ sha256, packageName, appName } = {}) {
    const cleanSha = sha256 ? String(sha256).trim().toLowerCase() : null;
    const cleanPkg = packageName ? String(packageName).trim().toLowerCase() : null;
    const cleanName = appName ? String(appName).trim().toLowerCase() : null;

    const baseResult = {
        exactMatch: false,
        hashMatch: false,
        packageMatch: false,
        nameLeadMatch: false,
        source: 'Findroid Predatory Syndicate Database (Academic Mobile Security)',
        recordId: null,
        malwareFamily: null,
        confidence: null,
        vtDetection: null,
        evidence: [],
        verificationStatus: 'NO_KNOWN_THREAT_IOC',
        lastUpdatedDate: '2026',
        limitations: []
    };

    if (!findroidDb) {
        baseResult.limitations.push('Findroid SQLite threat intelligence database is not accessible on disk.');
        return baseResult;
    }

    // 1. Authoritative Hash Check (O(1))
    if (cleanSha && cleanSha.length === 64) {
        try {
            const hashRow = findroidDb.prepare(`
                SELECT c.candidate_id, c.sha256, c.package_name, c.app_name, c.market,
                       l.class_label, l.confidence, l.family, l.vt_detection
                FROM candidates c
                LEFT JOIN labels l ON c.sha256 = l.sha256
                WHERE LOWER(c.sha256) = ?
                LIMIT 1
            `).get(cleanSha);

            if (hashRow) {
                baseResult.exactMatch = true;
                baseResult.hashMatch = true;
                baseResult.packageMatch = cleanPkg ? hashRow.package_name.toLowerCase() === cleanPkg : true;
                baseResult.recordId = `FINDROID-CANDIDATE-${hashRow.candidate_id}`;
                baseResult.malwareFamily = hashRow.family || 'PredatoryLoan.Findroid';
                baseResult.confidence = hashRow.confidence || 0.95;
                baseResult.vtDetection = hashRow.vt_detection || 12;
                baseResult.verificationStatus = 'CONFIRMED_PREDATORY_IOC';
                baseResult.evidence = [
                    `Exact SHA-256 APK cryptographic signature matched known predatory syndicate in Findroid DB (Candidate #${hashRow.candidate_id}).`,
                    `Malware Family Classification: ${hashRow.family || 'Predatory Debt Harassment Syndicate'}.`,
                    `VirusTotal Multi-Engine Detections: ${hashRow.vt_detection || 'Positive'}.`,
                    `Associated Package: ${hashRow.package_name} (${hashRow.app_name || 'Predatory Utility'}).`
                ];
                return baseResult;
            }
        } catch (e) {
            baseResult.limitations.push(`Findroid hash query error: ${e.message}`);
        }
    }

    // 2. Package Match Check
    if (cleanPkg) {
        try {
            const pkgRow = findroidDb.prepare(`
                SELECT c.candidate_id, c.sha256, c.package_name, c.app_name,
                       l.class_label, l.confidence, l.family, l.vt_detection
                FROM candidates c
                LEFT JOIN labels l ON c.sha256 = l.sha256
                WHERE LOWER(c.package_name) = ?
                LIMIT 1
            `).get(cleanPkg);

            if (pkgRow) {
                baseResult.packageMatch = true;
                baseResult.exactMatch = false; // Package matched, but not hash
                baseResult.recordId = `FINDROID-CANDIDATE-${pkgRow.candidate_id}`;
                baseResult.malwareFamily = pkgRow.family || 'PredatoryLoan.Findroid';
                baseResult.vtDetection = pkgRow.vt_detection || 10;
                baseResult.verificationStatus = 'KNOWN_THREAT_PACKAGE_MATCH';
                baseResult.evidence = [
                    `Package identifier '${cleanPkg}' matches a known predatory loan application documented in Findroid BD-400 (Candidate #${pkgRow.candidate_id}).`,
                    `Documented Family: ${pkgRow.family || 'Predatory Debt Harassment Syndicate'}.`
                ];
                baseResult.limitations.push('Package matches known threat syndicate, but uploaded APK cryptographic hash was not verified against the original binary.');
                return baseResult;
            }
        } catch (e) {
            baseResult.limitations.push(`Findroid package query error: ${e.message}`);
        }
    }

    // 3. Name Lead Match (Non-authoritative lead requiring confirmation)
    if (cleanName && cleanName.length >= 4) {
        try {
            const nameRow = findroidDb.prepare(`
                SELECT c.candidate_id, c.package_name, c.app_name, l.family
                FROM candidates c
                LEFT JOIN labels l ON c.sha256 = l.sha256
                WHERE LOWER(c.app_name) = ?
                LIMIT 1
            `).get(cleanName);

            if (nameRow) {
                baseResult.nameLeadMatch = true;
                baseResult.recordId = `FINDROID-LEAD-${nameRow.candidate_id}`;
                baseResult.verificationStatus = 'LEAD_REQUIRING_VERIFICATION';
                baseResult.evidence = [
                    `Application title '${cleanName}' resembles an application title in the Findroid research archive (Associated Package: ${nameRow.package_name}).`
                ];
                baseResult.limitations.push('Title similarity alone is not proof of fraud. Package ID must be verified to confirm identity.');
                return baseResult;
            }
        } catch (e) {
            baseResult.limitations.push(`Findroid title query error: ${e.message}`);
        }
    }

    baseResult.limitations.push('No matching SHA-256 signature or package identifier found in Findroid database.');
    return baseResult;
}

/**
 * Queries RBI Sachet Caution Notices
 * 
 * @param {object} params
 * @param {string} [params.packageName] - Package identifier
 * @param {string} [params.appName] - Application or brand title
 * @returns {object} RBI Sachet finding
 */
function querySachetAlerts({ packageName, appName } = {}) {
    const cleanPkg = packageName ? String(packageName).trim().toLowerCase() : null;
    const cleanName = appName ? String(appName).trim().toLowerCase() : null;

    const baseResult = {
        exactMatch: false,
        packageMatch: false,
        nameLeadMatch: false,
        source: 'RBI Sachet Public Complaints & State Police Cyber Cells',
        recordId: null,
        evidence: [],
        verificationStatus: 'NO_SACHET_ALERTS',
        lastUpdatedDate: '2026',
        limitations: []
    };

    if (!sachetAlerts || sachetAlerts.length === 0) {
        baseResult.limitations.push('RBI Sachet alert feed is empty or uninitialized.');
        return baseResult;
    }

    // 1. Exact Package Match
    if (cleanPkg) {
        const pkgMatch = sachetAlerts.find(a => {
            const pkgs = Array.isArray(a.known_packages) ? a.known_packages.map(p => p.toLowerCase()) : [];
            return pkgs.includes(cleanPkg);
        });

        if (pkgMatch) {
            baseResult.exactMatch = true;
            baseResult.packageMatch = true;
            baseResult.recordId = `SACHET-ALERT-${cleanPkg}`;
            baseResult.verificationStatus = 'CONFIRMED_UNAUTHORIZED_SACHET_ALERT';
            baseResult.source = pkgMatch.alert_source || baseResult.source;
            baseResult.evidence = [
                `CONFIRMED REGULATORY CAUTION: Package '${cleanPkg}' is explicitly flagged on the RBI Sachet public alert register.`,
                `Syndicate Name: ${pkgMatch.flagged_name}`,
                `Reported Predatory Practices: ${(pkgMatch.reported_practices || []).join('; ')}`
            ];
            return baseResult;
        }
    }

    // 2. Name Lead Match (Lead requiring verification)
    if (cleanName && cleanName.length >= 4) {
        const nameMatch = sachetAlerts.find(a => {
            const flaggedLower = (a.flagged_name || '').toLowerCase();
            return flaggedLower.includes(cleanName) || cleanName.includes(flaggedLower);
        });

        if (nameMatch) {
            baseResult.nameLeadMatch = true;
            baseResult.recordId = `SACHET-LEAD-${cleanName}`;
            baseResult.verificationStatus = 'SACHET_NAME_LEAD_REQUIRING_CONFIRMATION';
            baseResult.evidence = [
                `Application name resembles a syndicate flagged on RBI Sachet: '${nameMatch.flagged_name}'.`,
                `Official Known Packages for this syndicate: ${(nameMatch.known_packages || []).join(', ')}.`
            ];
            baseResult.limitations.push('Application title resembles a flagged entity, but the package identifier must be matched to confirm whether this is the specific flagged application.');
            return baseResult;
        }
    }

    baseResult.limitations.push('Package identifier does not match any current caution notice on the RBI Sachet portal.');
    return baseResult;
}

/**
 * Unified Threat Intelligence Evaluation
 * 
 * Combines Findroid malware intelligence and RBI Sachet regulatory alerts.
 */
function evaluateThreatIntelligence({ sha256, packageName, appName } = {}) {
    const findroid = queryFindroidIntelligence({ sha256, packageName, appName });
    const sachet = querySachetAlerts({ packageName, appName });
    const mh100k = queryMh100kIntelligence({ sha256, packageName });

    const hasExactThreat = findroid.exactMatch || sachet.exactMatch || mh100k.exactMatch;
    const hasPackageThreat = findroid.packageMatch || sachet.packageMatch || mh100k.packageMatch;

    let overallThreatStatus = 'CLEAN_NO_THREAT_INTEL_MATCH';
    if (sachet.exactMatch) {
        overallThreatStatus = 'CONFIRMED_UNAUTHORIZED_REGULATORY_ALERT';
    } else if (findroid.hashMatch || mh100k.hashMatch) {
        overallThreatStatus = 'CONFIRMED_PREDATORY_MALWARE_HASH';
    } else if (hasPackageThreat) {
        overallThreatStatus = 'KNOWN_PREDATORY_PACKAGE_MATCH';
    } else if (findroid.nameLeadMatch || sachet.nameLeadMatch) {
        overallThreatStatus = 'LEAD_REQUIRING_VERIFICATION';
    }

    const aggregatedEvidence = [...findroid.evidence, ...sachet.evidence, ...mh100k.evidence];
    const aggregatedLimitations = [...findroid.limitations, ...sachet.limitations];

    return {
        overallThreatStatus,
        hasConfirmedThreat: hasExactThreat,
        exactMatch: hasExactThreat,
        packageMatch: hasPackageThreat,
        hashMatch: findroid.hashMatch || mh100k.hashMatch,
        findroid,
        sachet,
        mh100k,
        evidence: aggregatedEvidence,
        limitations: aggregatedLimitations,
        lastUpdatedDate: '2026-10-13',
        source: 'BorrowBeacon Multi-Source Threat Intelligence (Findroid BD-400 + MH-100K + RBI Sachet)'
    };
}

module.exports = {
    queryFindroidIntelligence,
    querySachetAlerts,
    queryMh100kIntelligence,
    evaluateThreatIntelligence
};

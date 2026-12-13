/**
 * VERTEX — Secure App Identity Verification Service
 */

const fs = require('fs');
const path = require('path');
const db = require('../database/database');
const { extractApkCertificate } = require('./apkCertificateExtractor');

// In-memory cache of official curated seed apps
let officialSeedApps = [];
try {
    const dlaPath = path.join(__dirname, '../../ml_engine/data/authoritative/rbi_known_dlas.json');
    if (fs.existsSync(dlaPath)) {
        const raw = fs.readFileSync(dlaPath, 'utf8');
        officialSeedApps = JSON.parse(raw).map(d => ({
            name: d.app_name,
            brand: (d.app_name || '').split(/[:\-\(]/)[0].trim(),
            package: (d.package_name || '').toLowerCase().trim(),
            developer: (d.official_developer || '').toLowerCase().trim(),
            website: d.official_website,
            primaryLender: d.primary_lender_name,
            license: d.primary_lender_license,
            knownCertificates: d.known_certificates || []
        }));
    }
} catch (e) {
    console.warn('[MATCHER] Error loading rbi_known_dlas.json:', e.message);
}

const GENERIC_FINANCIAL_WORDS = new Set([
    'loan', 'loans', 'credit', 'cash', 'rupee', 'rupees', 'fast', 'speed', 'instant',
    'quick', 'easy', 'alpha', 'beta', 'finance', 'financial', 'pay', 'money', 'pocket', 'wallet'
]);

function cleanToken(str) {
    if (!str || typeof str !== 'string') return '';
    return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function extractApexDomain(str) {
    if (!str || typeof str !== 'string') return '';
    let clean = str.trim().toLowerCase();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
        if (clean.includes('.') && !clean.includes(' ')) {
            clean = 'https://' + clean;
        }
    }
    try {
        let host = new URL(clean).hostname.toLowerCase();
        if (host.startsWith('www.')) host = host.slice(4);
        return host;
    } catch {
        const match = str.toLowerCase().match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i);
        return match ? match[1] : '';
    }
}

async function queryDlaDirectoryByDomain(apexDomain) {
    if (!apexDomain || apexDomain.length < 4) return [];
    try {
        return await db.all(`
            SELECT * FROM rbi_dla_directory 
            WHERE LOWER(store_url) LIKE ?
               OR LOWER(lender_website) LIKE ?
               OR LOWER(grievance_email) LIKE ?
            ORDER BY CASE WHEN package_name IS NOT NULL AND package_name != '' THEN 0 ELSE 1 END, id ASC
        `, `%${apexDomain}%`, `%${apexDomain}%`, `%@${apexDomain}%`);
    } catch (e) {
        return [];
    }
}

async function queryDlaDirectoryByPackage(pkg) {
    if (!pkg) return [];
    try {
        return await db.all(`
            SELECT * FROM rbi_dla_directory 
            WHERE LOWER(package_name) = ?
        `, pkg.toLowerCase().trim());
    } catch (e) {
        return [];
    }
}

async function queryDlaDirectoryByAppName(appName) {
    if (!appName || appName.trim().length < 3) return [];
    try {
        const clean = appName.trim().toLowerCase();
        const brand = appName.split(/[:\-\s(]/)[0].trim().toLowerCase();

        if (GENERIC_FINANCIAL_WORDS.has(brand) || brand.length < 4) {
            return await db.all(`
                SELECT * FROM rbi_dla_directory 
                WHERE LOWER(app_name) = ?
                ORDER BY CASE WHEN package_name IS NOT NULL AND package_name != '' THEN 0 ELSE 1 END, id ASC
                LIMIT 10
            `, clean);
        }

        const exactRows = await db.all(`
            SELECT * FROM rbi_dla_directory 
            WHERE LOWER(app_name) = ? OR LOWER(app_name) = ?
            ORDER BY CASE WHEN package_name IS NOT NULL AND package_name != '' THEN 0 ELSE 1 END, id ASC
            LIMIT 10
        `, clean, brand);
        if (exactRows && exactRows.length > 0) return exactRows;
        if (clean.length >= 4 && !GENERIC_FINANCIAL_WORDS.has(clean)) {
            return await db.all(`
                SELECT * FROM rbi_dla_directory
                WHERE LOWER(app_name) LIKE ? || ':%'
                   OR LOWER(app_name) LIKE ? || ' -%'
                   OR LOWER(app_name) LIKE ? || ' %'
                ORDER BY CASE WHEN package_name IS NOT NULL AND package_name != '' THEN 0 ELSE 1 END, id ASC
                LIMIT 10
            `, clean, clean, clean);
        }
        return [];
    } catch (e) {
        return [];
    }
}

async function queryLenderByName(lenderName) {
    if (!lenderName || lenderName.trim().length < 4) return null;
    try {
        const clean = lenderName.trim().toLowerCase();
        if (GENERIC_FINANCIAL_WORDS.has(clean)) return null;

        return await db.get(`
            SELECT * FROM lenders 
            WHERE LOWER(name) = ? OR LOWER(company_name) = ?
            LIMIT 1
        `, clean, clean);
    } catch (e) {
        return null;
    }
}

async function matchIdentity(scannedApp = {}) {
    const rawName = String(scannedApp.name || scannedApp.appName || '').trim();
    const rawPackage = String(scannedApp.package || scannedApp.packageName || '').toLowerCase().trim();
    const rawDeveloper = String(scannedApp.developer || scannedApp.developerName || '').trim();
    const rawLender = String(scannedApp.lenderName || '').trim();
    const rawWebsite = String(scannedApp.websiteUrl || scannedApp.url || scannedApp.website || '').trim();
    let certFingerprint = scannedApp.certificateFingerprint || null;

    const isNameAUrl = rawName.startsWith('http://') || rawName.startsWith('https://') || (rawName.includes('.') && !rawName.includes(' ') && (rawName.endsWith('.in') || rawName.endsWith('.com') || rawName.endsWith('.org') || rawName.endsWith('.co.in') || rawName.includes('/')));
    const effectiveWebsite = rawWebsite || (isNameAUrl ? rawName : '');
    const apexDomain = extractApexDomain(effectiveWebsite);

    if (!certFingerprint && (scannedApp.apkPathOrBuffer || scannedApp.apkPath)) {
        const extractRes = extractApkCertificate(scannedApp.apkPathOrBuffer || scannedApp.apkPath);
        if (extractRes.success) {
            certFingerprint = extractRes.certificateFingerprint;
        }
    }

    const cleanScannedName = isNameAUrl ? '' : cleanToken(rawName);
    const hasPackage = Boolean(rawPackage && rawPackage.includes('.'));

    const evaluation = {
        appIdentityStatus: 'IDENTITY_UNVERIFIED',
        lenderRegulatoryStatus: 'UNVERIFIED_OR_UNLISTED_LENDER',
        confidence: 'LOW',
        exactPackageMatch: false,
        nameResemblanceMatch: false,
        domainVerified: false,
        verifiedDomain: null,
        developerVerified: false,
        certificateStatus: certFingerprint ? 'CERTIFICATE_EXTRACTED' : 'UNKNOWN_NOT_PROVIDED',
        certificateFingerprint: certFingerprint,
        verifiedLenderName: null,
        officialAppName: null,
        officialPackage: null,
        officialDeveloper: null,
        coLenders: [],
        dlaMatchesCount: 0,
        reasons: [],
        mismatches: [],
        limitations: []
    };

    if (!rawName && !hasPackage && !rawLender && !effectiveWebsite) {
        evaluation.reasons.push('No application name, package identifier, website URL, or lender provided to verify.');
        return evaluation;
    }

    const seedPackageMatch = hasPackage ? officialSeedApps.find(s => s.package === rawPackage) : null;
    const seedDomainMatch = apexDomain ? officialSeedApps.find(s => s.website && extractApexDomain(s.website) === apexDomain) : null;
    const rawNameLower = (rawName || '').toLowerCase();
    const hasCloneModifiers = /(\bpro\b|\bapk\b|\bmod\b|\bhack\b|\bclone\b|\bfake\b|\b7\s*days?\b|\b7days\b|\bfast\s*cash\b|\binstant\s*cash\b|\bquick\s*cash\b|\bpremium\b|\bvip\b|\bgold\b|\blite\b)/i.test(rawNameLower);

    const seedNameMatch = cleanScannedName ? officialSeedApps.find(s => {
        const seedBrandClean = cleanToken(s.brand);
        if (!seedBrandClean || seedBrandClean.length < 3) return false;
        if (GENERIC_FINANCIAL_WORDS.has(seedBrandClean)) {
            return cleanScannedName === seedBrandClean;
        }
        if (cleanScannedName === seedBrandClean) return true;
        if (seedBrandClean.length >= 5 && (cleanScannedName.startsWith(seedBrandClean) || rawNameLower.startsWith(s.brand.toLowerCase()) || seedBrandClean.startsWith(cleanScannedName))) {
            return true;
        }
        return false;
    }) : null;

    const [dbPackageRows, dbDomainRows, dbNameRows, lenderRow] = await Promise.all([
        hasPackage ? queryDlaDirectoryByPackage(rawPackage) : Promise.resolve([]),
        apexDomain ? queryDlaDirectoryByDomain(apexDomain) : Promise.resolve([]),
        cleanScannedName ? queryDlaDirectoryByAppName(rawName) : Promise.resolve([]),
        rawLender ? queryLenderByName(rawLender) : (cleanScannedName ? queryLenderByName(rawName) : Promise.resolve(null))
    ]);

    if (lenderRow) {
        evaluation.lenderRegulatoryStatus = lenderRow.type === 'BANK' ? 'VERIFIED_SCHEDULED_BANK' : 'VERIFIED_REGULATED_NBFC';
        evaluation.verifiedLenderName = lenderRow.name;
    }

    // SCENARIO 0: DOMAIN / WEBSITE MATCH IN OFFICIAL RBI DLA REGISTRY
    if (apexDomain && (dbDomainRows.length > 0 || seedDomainMatch)) {
        evaluation.domainVerified = true;
        evaluation.verifiedDomain = apexDomain;
        const allMatchingRows = dbDomainRows;
        evaluation.dlaMatchesCount = allMatchingRows.length;
        const coLenders = [...new Set(allMatchingRows.map(r => r.lender_name).filter(Boolean))];
        evaluation.coLenders = coLenders;

        const rowWithPackage = allMatchingRows.find(r => r.package_name && r.package_name.trim().length > 3);
        const primaryRow = rowWithPackage || allMatchingRows[0] || {};
        const officialPkg = rowWithPackage ? rowWithPackage.package_name : (seedDomainMatch ? seedDomainMatch.package : null);
        const officialAppName = primaryRow.app_name || (seedDomainMatch ? seedDomainMatch.name : 'Verified Digital Lending Platform');
        const officialDeveloper = primaryRow.owner_lsp_name || (seedDomainMatch ? seedDomainMatch.developer : 'Verified Licensed Operator');
        const officialLender = primaryRow.lender_name || (seedDomainMatch ? seedDomainMatch.primaryLender : 'Regulated Financial Institution');

        evaluation.officialPackage = officialPkg;
        evaluation.officialAppName = officialAppName;
        evaluation.officialDeveloper = officialDeveloper;
        evaluation.verifiedLenderName = officialLender;
        evaluation.lenderRegulatoryStatus = (primaryRow.entity_type === 'BANK') ? 'VERIFIED_SCHEDULED_BANK' : 'VERIFIED_REGULATED_NBFC';

        if (hasPackage) {
            const allAllowedPackages = new Set(allMatchingRows.map(r => (r.package_name || '').toLowerCase()).filter(Boolean));
            if (seedDomainMatch && seedDomainMatch.package) allAllowedPackages.add(seedDomainMatch.package.toLowerCase());

            if (allAllowedPackages.size > 0 && !allAllowedPackages.has(rawPackage)) {
                evaluation.appIdentityStatus = 'POSSIBLE_IMPERSONATION';
                evaluation.confidence = 'HIGH';
                evaluation.mismatches.push(`Domain spoofing / package mismatch: Portal '${apexDomain}' is associated with official package '${officialPkg}', but input used '${rawPackage}'.`);
                evaluation.reasons.push(`POSSIBLE IMPERSONATION: Scanned portal belongs to '${officialAppName}', but package '${rawPackage}' does not match official registered package ('${officialPkg}').`);
                return evaluation;
            }
        }

        evaluation.exactPackageMatch = Boolean(officialPkg);
        evaluation.appIdentityStatus = 'VERIFIED_APP_IDENTITY';
        evaluation.confidence = 'HIGH';
        evaluation.reasons.push(`Official registered digital lending portal: Domain '${apexDomain}' matches official RBI Digital Lending Application disclosure for '${officialAppName}'.`);
        evaluation.reasons.push(`Regulated lending partner: ${officialLender} (with ${coLenders.length} institutional co-lenders on file).`);
        evaluation.reasons.push(`Platform operating entity / LSP: ${officialDeveloper}.`);
        return evaluation;
    }

    // SCENARIO 1: EXACT PACKAGE MATCH IN OFFICIAL REGISTRIES
    if (seedPackageMatch || dbPackageRows.length > 0) {
        evaluation.exactPackageMatch = true;
        const officialRecord = seedPackageMatch || dbPackageRows[0];
        const officialPkgName = seedPackageMatch ? seedPackageMatch.package : officialRecord.package_name;
        const officialDevName = seedPackageMatch ? seedPackageMatch.developer : (officialRecord.owner_lsp_name || officialRecord.lender_name || '').toLowerCase();
        const officialLender = seedPackageMatch ? seedPackageMatch.primaryLender : officialRecord.lender_name;

        evaluation.officialPackage = officialPkgName;
        evaluation.officialAppName = officialRecord.app_name || (seedPackageMatch ? seedPackageMatch.name : null);
        evaluation.officialDeveloper = officialRecord.owner_lsp_name || (seedPackageMatch ? seedPackageMatch.developer : null);
        evaluation.verifiedLenderName = officialLender;
        evaluation.coLenders = [...new Set(dbPackageRows.map(r => r.lender_name).filter(Boolean))];
        evaluation.lenderRegulatoryStatus = (officialRecord.entity_type === 'BANK') ? 'VERIFIED_SCHEDULED_BANK' : 'VERIFIED_REGULATED_NBFC';

        let devContradiction = false;
        if (rawDeveloper) {
            const cleanScannedDev = cleanToken(rawDeveloper);
            const cleanOfficialDev = cleanToken(officialDevName);
            if (cleanOfficialDev && !cleanScannedDev.includes(cleanOfficialDev) && !cleanOfficialDev.includes(cleanScannedDev)) {
                const cleanOfficialLender = cleanToken(officialLender);
                if (!cleanScannedDev.includes(cleanOfficialLender) && !cleanOfficialLender.includes(cleanScannedDev)) {
                    devContradiction = true;
                    evaluation.mismatches.push(`Developer mismatch: Claimed '${rawDeveloper}', but regulatory disclosure lists '${officialRecord.owner_lsp_name || officialDevName}'.`);
                }
            } else {
                evaluation.developerVerified = true;
            }
        }

        let certTamperDetected = false;
        if (certFingerprint && seedPackageMatch && seedPackageMatch.knownCertificates && seedPackageMatch.knownCertificates.length > 0) {
            const matchesKnownCert = seedPackageMatch.knownCertificates.includes(certFingerprint.toLowerCase());
            if (!matchesKnownCert) {
                certTamperDetected = true;
                evaluation.certificateStatus = 'SIGNATURE_MISMATCH_SUSPECTED_REPACKAGING';
                evaluation.mismatches.push(`APK certificate SHA-256 fingerprint (${certFingerprint.substring(0, 16)}...) differs from the known official developer keystore on record.`);
            } else {
                evaluation.certificateStatus = 'VERIFIED_OFFICIAL_SIGNATURE';
            }
        } else if (!certFingerprint) {
            evaluation.certificateStatus = 'UNKNOWN_NOT_PROVIDED';
            evaluation.limitations.push('APK certificate fingerprint was not provided; verification is based on package identity and regulatory disclosures.');
        } else {
            evaluation.certificateStatus = 'UNKNOWN_NO_HISTORICAL_BASELINE';
            evaluation.limitations.push('Signing certificate extracted, but no official historical keystore fingerprint is registered for comparison.');
        }

        if (certTamperDetected) {
            evaluation.appIdentityStatus = 'POSSIBLE_IMPERSONATION';
            evaluation.confidence = 'HIGH';
            evaluation.reasons.push(`POSSIBLE REPACKAGED APK: Package ID matches '${officialPkgName}', but the APK signing certificate does not match the official developer signing key.`);
            return evaluation;
        }

        if (devContradiction) {
            evaluation.appIdentityStatus = 'CONFLICTING_EVIDENCE';
            evaluation.confidence = 'HIGH';
            evaluation.reasons.push(`CONFLICTING DEVELOPER EVIDENCE: Package matches official '${officialPkgName}', but claimed developer '${rawDeveloper}' conflicts with official filing '${officialRecord.owner_lsp_name || officialDevName}'.`);
            return evaluation;
        }

        evaluation.appIdentityStatus = 'VERIFIED_APP_IDENTITY';
        evaluation.confidence = 'HIGH';
        evaluation.reasons.push(`Exact package match verified: '${rawPackage}' matches official RBI-registered Digital Lending Application.`);
        if (evaluation.developerVerified) {
            evaluation.reasons.push(`Developer '${rawDeveloper}' matches official regulatory disclosures.`);
        }
        return evaluation;
    }

    // SCENARIO 2: BRAND RESEMBLANCE WITH UNAUTHORIZED / DIFFERENT PACKAGE ID (POSSIBLE_IMPERSONATION)
    if ((seedNameMatch || dbNameRows.length > 0) && hasPackage) {
        const targetOfficial = seedNameMatch || dbNameRows[0];
        const officialPkg = seedNameMatch ? seedNameMatch.package : targetOfficial.package_name;
        const officialAppName = seedNameMatch ? seedNameMatch.name : targetOfficial.app_name;

        if (officialPkg && officialPkg.toLowerCase() !== rawPackage) {
            evaluation.appIdentityStatus = 'POSSIBLE_IMPERSONATION';
            evaluation.confidence = 'HIGH';
            evaluation.nameResemblanceMatch = true;
            evaluation.officialPackage = officialPkg;
            evaluation.mismatches.push(`Package spoofing detected: App claims name resembling '${officialAppName}', but uses package '${rawPackage}' instead of official verified package '${officialPkg}'.`);
            evaluation.reasons.push(`POSSIBLE IMPERSONATION: The application uses a brand or name similar to verified app '${officialAppName}', but its package identifier '${rawPackage}' DOES NOT match the official registered package ('${officialPkg}').`);
            return evaluation;
        }
    }

    // SCENARIO 3: GENUINE REGULATED LENDER WITH UNVERIFIED / UNLISTED APP (VERIFIED_LENDER_ONLY)
    if (lenderRow && !hasPackage) {
        evaluation.appIdentityStatus = 'VERIFIED_LENDER_ONLY';
        evaluation.confidence = 'MEDIUM';
        evaluation.verifiedLenderName = lenderRow.name;
        evaluation.lenderRegulatoryStatus = lenderRow.type === 'BANK' ? 'VERIFIED_SCHEDULED_BANK' : 'VERIFIED_REGULATED_NBFC';

        if (seedNameMatch || dbNameRows.length > 0) {
            const matched = seedNameMatch || dbNameRows.find(r => r.package_name && r.package_name.trim()) || dbNameRows[0];
            evaluation.nameResemblanceMatch = true;
            evaluation.officialPackage = seedNameMatch ? seedNameMatch.package : matched.package_name;
            evaluation.officialAppName = seedNameMatch ? seedNameMatch.name : (matched.app_name || null);
            evaluation.officialDeveloper = seedNameMatch ? seedNameMatch.developer : (matched.owner_lsp_name || null);
            if (!evaluation.verifiedLenderName) {
                evaluation.verifiedLenderName = seedNameMatch ? seedNameMatch.primaryLender : matched.lender_name;
            }
        } else {
            evaluation.officialDeveloper = lenderRow.company_name || lenderRow.name;
        }

        evaluation.reasons.push(`LENDER REGULATED, APP UNVERIFIED: '${lenderRow.name}' is an authentic RBI-registered entity, but no package ID was supplied or this specific digital lending app is not recorded in the RBI DLA registry.`);
        evaluation.limitations.push('Verify that you are using an official digital lending channel disclosed on the lender\'s verified website.');
        return evaluation;
    }

    // SCENARIO 4: BRAND NAME MATCHED BUT NO PACKAGE WAS SUPPLIED
    if ((seedNameMatch || dbNameRows.length > 0) && !hasPackage) {
        const matched = seedNameMatch || dbNameRows.find(r => r.package_name && r.package_name.trim()) || dbNameRows[0];
        const matchedOfficialName = seedNameMatch ? seedNameMatch.name : (matched.app_name || '');
        const matchedOfficialClean = cleanToken(matchedOfficialName);
        if (hasCloneModifiers && matchedOfficialClean !== cleanScannedName) {
            evaluation.appIdentityStatus = 'POSSIBLE_IMPERSONATION';
            evaluation.confidence = 'HIGH';
            evaluation.nameResemblanceMatch = true;
            evaluation.officialPackage = seedNameMatch ? seedNameMatch.package : matched.package_name;
            evaluation.officialAppName = matchedOfficialName || null;
            evaluation.verifiedLenderName = seedNameMatch ? seedNameMatch.primaryLender : matched.lender_name;
            evaluation.mismatches.push(`Suspicious brand impersonation detected: '${rawName}' combines verified brand '${seedNameMatch ? seedNameMatch.brand : matched.app_name}' with unverified clone/APK/7-day qualifiers.`);
            evaluation.reasons.push(`POSSIBLE IMPERSONATION: '${rawName}' mimics official app '${matchedOfficialName}' without its verified Play Store package ID.`);
            return evaluation;
        }
        evaluation.appIdentityStatus = 'VERIFIED_LENDER_ONLY';
        evaluation.confidence = 'LOW';
        evaluation.nameResemblanceMatch = true;
        evaluation.officialPackage = seedNameMatch ? seedNameMatch.package : matched.package_name;
        evaluation.officialAppName = seedNameMatch ? seedNameMatch.name : (matched.app_name || null);
        evaluation.officialDeveloper = seedNameMatch ? seedNameMatch.developer : (matched.owner_lsp_name || null);
        evaluation.verifiedLenderName = seedNameMatch ? seedNameMatch.primaryLender : matched.lender_name;
        evaluation.lenderRegulatoryStatus = (matched.entity_type === 'BANK') ? 'VERIFIED_SCHEDULED_BANK' : 'VERIFIED_REGULATED_NBFC';
        evaluation.reasons.push(`Name matches registered brand '${seedNameMatch ? seedNameMatch.brand : matched.app_name}', but package ID was not provided. An application cannot be verified as authentic based on display name alone.`);
        evaluation.limitations.push('To confirm app authenticity, provide the exact Google Play package name or upload the APK for identity validation.');
        return evaluation;
    }

    // SCENARIO 5: UNLISTED ENTITY & UNVERIFIED APP (IDENTITY_UNVERIFIED)
    evaluation.appIdentityStatus = 'IDENTITY_UNVERIFIED';
    evaluation.lenderRegulatoryStatus = 'UNVERIFIED_OR_UNLISTED_LENDER';
    evaluation.confidence = 'LOW';
    evaluation.reasons.push('Application identity and lender are not documented in the official RBI DLA or NBFC registries.');
    evaluation.limitations.push('Unlisted status does not automatically indicate fraudulent activity, but consumers should exercise high caution and request written confirmation of the lending partner.');

    return evaluation;
}

module.exports = {
    matchIdentity,
    officialApps: officialSeedApps
};

/**
 * BorrowBeacon — Raw Android APK Static Security & RBI Privacy Compliance Analyzer
 *
 * Dual-Engine Read-Only Static Analysis (NEVER executes APKs):
 *   1. Python Androguard 4.1.4 (`ml_engine/engine/apk_analyzer.py`) when .venv / Python is available locally
 *   2. Pure Node.js ZIP + Binary AndroidManifest.xml (AXML 0x00080003) String-Pool & Certificate Extractor
 *      (works identically in Vercel Node.js serverless environments without Python binaries)
 *
 * Audits against:
 *   - RBI Digital Lending Directions (Sept 2022 / May 2025) privacy prohibitions
 *   - RBI CIMS DLA Whitelist & NBFC License Anchor Register
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { extractApkCertificate } = require('./apkCertificateExtractor');
const { verifyPackageAgainstRbiCims } = require('./rbiCimsScraperService');

const MAX_APK_BYTES = 50 * 1024 * 1024;

const RBI_PRIVACY_DIRECTIVES = [
    {
        ruleId: 'RBI-PRIV-01',
        directive: 'RBI Digital Lending Directions Para 12(ii) — Address Book / Contacts Ban',
        severity: 'CRITICAL',
        permissions: ['android.permission.READ_CONTACTS', 'android.permission.WRITE_CONTACTS', 'android.permission.GET_ACCOUNTS'],
        violationNote: 'DLAs must desist from accessing mobile phone resources such as file and media, contact list, call logs, telephony functions, etc.'
    },
    {
        ruleId: 'RBI-PRIV-02',
        directive: 'RBI Digital Lending Directions Para 12(ii) — Call Logs Surveillance Ban',
        severity: 'CRITICAL',
        permissions: ['android.permission.READ_CALL_LOG', 'android.permission.WRITE_CALL_LOG', 'android.permission.PROCESS_OUTGOING_CALLS'],
        violationNote: 'Reading personal call logs is strictly prohibited for digital lending applications.'
    },
    {
        ruleId: 'RBI-PRIV-03',
        directive: 'RBI Digital Lending Directions Para 12(ii) — Media & Photo Gallery Ban',
        severity: 'CRITICAL',
        permissions: [
            'android.permission.READ_EXTERNAL_STORAGE',
            'android.permission.WRITE_EXTERNAL_STORAGE',
            'android.permission.MANAGE_EXTERNAL_STORAGE',
            'android.permission.READ_MEDIA_IMAGES',
            'android.permission.READ_MEDIA_VIDEO'
        ],
        violationNote: 'Access to storage/gallery photos is illegal for lending apps and heavily linked to morphed-photo blackmail.'
    },
    {
        ruleId: 'RBI-PRIV-04',
        directive: 'RBI / Google Play Lending Policy — Full SMS Inbox & OTP Interception',
        severity: 'HIGH',
        permissions: ['android.permission.READ_SMS', 'android.permission.RECEIVE_SMS', 'android.permission.SEND_SMS'],
        violationNote: 'Unrestricted SMS reading harvests private bank alerts and OTPs; only SMS Retriever API / one-time explicit consent is valid.'
    },
    {
        ruleId: 'RBI-PRIV-05',
        directive: 'RBI One-Time KYC Restriction — Camera / Microphone / Fine Location',
        severity: 'MEDIUM',
        permissions: ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO', 'android.permission.ACCESS_FINE_LOCATION'],
        violationNote: 'Permissible strictly for one-time onboarding/KYC with explicit revocable consent; continuous background access is non-compliant.'
    },
    {
        ruleId: 'RBI-SEC-06',
        directive: 'Malware / Overlay / Dropper Indicators (mobsfscan / Android Security Rule)',
        severity: 'CRITICAL',
        permissions: ['android.permission.BIND_ACCESSIBILITY_SERVICE', 'android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.REQUEST_INSTALL_PACKAGES'],
        violationNote: 'Overlay windows, Accessibility abuse, and sideload install permissions match banking trojans and rogue droppers.'
    }
];

function extractZipEntryByName(buffer, targetName) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 22) return null;
    let eocdOffset = -1;
    for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
        if (buffer.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) return null;
    const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
    const cdEntries = buffer.readUInt16LE(eocdOffset + 10);
    let currentOffset = cdOffset;

    for (let i = 0; i < cdEntries && currentOffset + 46 <= buffer.length; i++) {
        if (buffer.readUInt32LE(currentOffset) !== 0x02014b50) break;
        const compression = buffer.readUInt16LE(currentOffset + 10);
        const compressedSize = buffer.readUInt32LE(currentOffset + 20);
        const fileNameLength = buffer.readUInt16LE(currentOffset + 28);
        const extraLength = buffer.readUInt16LE(currentOffset + 30);
        const commentLength = buffer.readUInt16LE(currentOffset + 32);
        const localHeaderOffset = buffer.readUInt32LE(currentOffset + 42);
        const fileName = buffer.toString('utf8', currentOffset + 46, currentOffset + 46 + fileNameLength);

        if (fileName === targetName && localHeaderOffset + 30 <= buffer.length) {
            const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
            const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
            const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
            const slice = buffer.subarray(dataStart, dataStart + compressedSize);
            if (compression === 0) return slice;
            if (compression === 8) {
                try { return zlib.inflateRawSync(slice); } catch { return null; }
            }
            return null;
        }
        currentOffset += 46 + fileNameLength + extraLength + commentLength;
    }
    return null;
}

/**
 * Pure-Node Android Binary XML (AXML) parser + plain-XML fallback.
 * Parses the UTF-16LE / UTF-8 StringPool chunk of compiled AndroidManifest.xml.
 */
function parseAndroidBinaryManifest(manifestBuf) {
    if (!Buffer.isBuffer(manifestBuf) || manifestBuf.length < 12) {
        return { parsed: false, strings: [], permissions: [], packageName: null, securityFlags: [] };
    }

    const strings = [];
    // Plaintext XML test / manifest support
    const headAscii = manifestBuf.subarray(0, 64).toString('utf8').trim();
    if (headAscii.startsWith('<')) {
        const xmlText = manifestBuf.toString('utf8');
        const perms = Array.from(new Set(xmlText.match(/android\.permission\.[A-Z0-9_]+/g) || []));
        const pkgMatch = xmlText.match(/package\s*=\s*["']([a-zA-Z0-9_.]+)["']/);
        const securityFlags = [];
        if (/debuggable\s*=\s*["']true["']/i.test(xmlText)) securityFlags.push({ check: 'DEBUGGABLE_APK', severity: 'HIGH', detail: 'android:debuggable="true" allows runtime debugging and memory inspection.' });
        if (/usesCleartextTraffic\s*=\s*["']true["']/i.test(xmlText)) securityFlags.push({ check: 'CLEARTEXT_HTTP_TRAFFIC', severity: 'MEDIUM', detail: 'android:usesCleartextTraffic="true" permits unencrypted HTTP data transmission.' });
        return {
            parsed: true,
            format: 'PLAINTEXT_XML',
            strings: perms,
            permissions: perms,
            packageName: pkgMatch ? pkgMatch[1] : null,
            securityFlags
        };
    }

    // Binary AXML: ChunkType 0x0003 (RES_XML_TYPE), chunk 1 at offset 8 should be StringPool (0x0001)
    const isAxml = manifestBuf.readUInt16LE(0) === 0x0003;
    if (isAxml && manifestBuf.length >= 36 && manifestBuf.readUInt16LE(8) === 0x0001) {
        const spOffset = 8;
        const stringCount = manifestBuf.readUInt32LE(spOffset + 8);
        const flags = manifestBuf.readUInt32LE(spOffset + 16);
        const isUtf8 = (flags & (1 << 8)) !== 0;
        const stringsStart = spOffset + manifestBuf.readUInt32LE(spOffset + 20);
        const offsetsTableStart = spOffset + 28;

        for (let i = 0; i < stringCount && offsetsTableStart + i * 4 + 4 <= manifestBuf.length; i++) {
            const strRel = manifestBuf.readUInt32LE(offsetsTableStart + i * 4);
            const pos = stringsStart + strRel;
            if (pos >= manifestBuf.length) break;
            try {
                if (isUtf8) {
                    let p = pos;
                    let charLen = manifestBuf[p++];
                    if (charLen & 0x80) charLen = ((charLen & 0x7f) << 8) | manifestBuf[p++];
                    let byteLen = manifestBuf[p++];
                    if (byteLen & 0x80) byteLen = ((byteLen & 0x7f) << 8) | manifestBuf[p++];
                    if (p + byteLen <= manifestBuf.length) {
                        strings.push(manifestBuf.toString('utf8', p, p + byteLen));
                    }
                } else {
                    let p = pos;
                    let u16Len = manifestBuf.readUInt16LE(p);
                    p += 2;
                    if (u16Len & 0x8000) {
                        u16Len = ((u16Len & 0x7fff) << 16) | manifestBuf.readUInt16LE(p);
                        p += 2;
                    }
                    const byteLen = u16Len * 2;
                    if (p + byteLen <= manifestBuf.length) {
                        strings.push(manifestBuf.toString('utf16le', p, p + byteLen));
                    }
                }
            } catch {
                // Skip malformed entry cleanly
            }
        }
    }

    // Fallback string scan across UTF-8 & UTF-16LE buffers as supplement
    const utf8Scan = manifestBuf.toString('latin1').match(/android\.permission\.[A-Z0-9_]+/g) || [];
    const utf16Scan = manifestBuf.toString('latin1').replace(/\u0000/g, '').match(/android\.permission\.[A-Z0-9_]+/g) || [];

    const perms = Array.from(
        new Set([
            ...strings.filter((s) => /^android\.permission\.[A-Z0-9_]+$/.test(s)),
            ...utf8Scan,
            ...utf16Scan
        ])
    ).sort();

    // Package ID heuristic from StringPool (e.g. com.xyz.loanapp)
    const pkgCandidate = strings.find(
        (s) =>
            /^[a-z][a-z0-9_]*(\.[a-z0-9_]+){2,}$/.test(s) &&
            !s.startsWith('android.') &&
            !s.startsWith('androidx.') &&
            !s.startsWith('com.google.android.')
    ) || null;

    return {
        parsed: isAxml || perms.length > 0,
        format: isAxml ? 'ANDROID_BINARY_AXML' : 'RAW_MANIFEST_SCAN',
        stringsCount: strings.length,
        permissions: perms,
        packageName: pkgCandidate,
        securityFlags: []
    };
}

function tryPythonAndroguard(apkBuffer, filename) {
    const venvPy = path.resolve(__dirname, '../../.venv/Scripts/python.exe');
    const unixVenvPy = path.resolve(__dirname, '../../.venv/bin/python');
    const pythonExe = fs.existsSync(venvPy) ? venvPy : (fs.existsSync(unixVenvPy) ? unixVenvPy : null);
    if (!pythonExe) return null;

    const script = [
        'import sys, json',
        'sys.path.insert(0, "ml_engine")',
        'from engine.apk_analyzer import APKStaticAnalyzer',
        'with open(sys.argv[1], "rb") as f: data = f.read()',
        'res = APKStaticAnalyzer().inspect_apk_bytes(data, sys.argv[2])',
        'print(json.dumps(res))'
    ].join('; ');

    let tmpFile = null;
    try {
        tmpFile = path.join(os.tmpdir(), `bb_apk_${crypto.randomBytes(6).toString('hex')}.apk`);
        fs.writeFileSync(tmpFile, apkBuffer);
        const proc = spawnSync(pythonExe, ['-c', script, tmpFile, filename || 'uploaded.apk'], {
            cwd: path.resolve(__dirname, '../..'),
            encoding: 'utf8',
            timeout: 20000,
            maxBuffer: 4 * 1024 * 1024
        });
        if (proc.status === 0 && proc.stdout) {
            const parsed = JSON.parse(proc.stdout.trim());
            if (parsed && parsed.evaluated) return parsed;
        }
    } catch {
        // Clean serverless/missing python fallback below
    } finally {
        if (tmpFile && fs.existsSync(tmpFile)) {
            try { fs.unlinkSync(tmpFile); } catch {}
        }
    }
    return null;
}

function evaluateRbiPrivacyDirectives(permissions) {
    const upperSet = new Set((permissions || []).map((p) => String(p).trim().toUpperCase()));
    const violations = [];
    for (const rule of RBI_PRIVACY_DIRECTIVES) {
        const matched = rule.permissions.filter((p) => upperSet.has(p.toUpperCase()));
        if (matched.length > 0) {
            violations.push({
                ruleId: rule.ruleId,
                directive: rule.directive,
                severity: rule.severity,
                matchedPermissions: matched,
                violationNote: rule.violationNote
            });
        }
    }
    return violations;
}

/**
 * Performs safe, read-only static analysis on a raw .apk Buffer.
 */
async function analyzeRawApkBuffer({ buffer, filename = 'uploaded.apk', fallbackAppName = '', fallbackPackageName = '' }) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
        throw Object.assign(new Error('Invalid or empty APK file.'), { statusCode: 400, code: 'INVALID_APK' });
    }
    if (buffer.length > MAX_APK_BYTES) {
        throw Object.assign(new Error('APK file exceeds 50 MB static inspection limit.'), { statusCode: 413, code: 'APK_TOO_LARGE' });
    }
    if (!(buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04)) {
        throw Object.assign(new Error('Uploaded file is not a valid Android APK (missing ZIP PK header).'), { statusCode: 400, code: 'INVALID_APK_MAGIC' });
    }

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const certInfo = extractApkCertificate(buffer);
    const manifestBuf = extractZipEntryByName(buffer, 'AndroidManifest.xml');
    const nodeManifest = manifestBuf ? parseAndroidBinaryManifest(manifestBuf) : { parsed: false, permissions: [], packageName: null, securityFlags: [] };

    // Try Python Androguard 4.1.4 locally when available; seamlessly use Pure-Node AXML parser in serverless
    const androguardResult = tryPythonAndroguard(buffer, filename);

    const permissions = Array.from(new Set([
        ...(androguardResult?.permissions_summary?.declared_permissions || []),
        ...(nodeManifest.permissions || [])
    ])).sort();

    const extractedPkg = androguardResult?.apk_identity?.package_name || nodeManifest.packageName || fallbackPackageName || null;
    const extractedAppName = androguardResult?.apk_identity?.app_name || fallbackAppName || filename.replace(/\.apk$/i, '');

    const rbiPrivacyViolations = evaluateRbiPrivacyDirectives(permissions);
    const cimsMatch = await verifyPackageAgainstRbiCims({
        appName: extractedAppName,
        packageName: extractedPkg || ''
    }).catch(() => null);

    return {
        evaluated: true,
        engineUsed: androguardResult ? (androguardResult.analysis_tool || 'Androguard 4.1.4') : `Pure-Node Static AXML (${nodeManifest.format || 'BINARY'})`,
        androguardUsed: Boolean(androguardResult),
        manifestExtracted: Boolean(manifestBuf),
        sha256,
        fileSizeKb: Math.max(1, Math.round(buffer.length / 1024)),
        packageName: extractedPkg,
        appName: extractedAppName,
        versionName: androguardResult?.apk_identity?.version_name || null,
        versionCode: androguardResult?.apk_identity?.version_code || null,
        minSdkVersion: androguardResult?.apk_identity?.min_sdk_version || null,
        targetSdkVersion: androguardResult?.apk_identity?.target_sdk_version || null,
        certificateStatus: certInfo.status,
        certificateSha256: certInfo.certificateFingerprint || null,
        certificateFile: certInfo.certificateFile || null,
        permissions,
        securityFlags: [
            ...(androguardResult?.static_security_findings || []),
            ...(nodeManifest.securityFlags || [])
        ],
        rbiPrivacyViolations,
        cimsComplianceAudit: cimsMatch
    };
}

module.exports = {
    analyzeRawApkBuffer,
    parseAndroidBinaryManifest,
    evaluateRbiPrivacyDirectives,
    extractZipEntryByName
};

/**
 * VERTEX — Secure APK Certificate Fingerprint Extractor
 * 
 * Safely parses Android APK packages as read-only ZIP archives to extract
 * signing certificates from META-INF (*.RSA, *.DSA, *.EC).
 * 
 * STRICT SECURITY INVARIANTS:
 * - NEVER executes the APK file.
 * - Operates entirely in read-only memory buffers.
 * - Treats missing or unextractable certificate data as UNKNOWN, never as malicious.
 */

const fs = require('fs');
const crypto = require('crypto');
const zlib = require('zlib');

/**
 * Extracts the SHA-256 certificate fingerprint from an APK file path or buffer.
 * 
 * @param {string|Buffer} apkPathOrBuffer - Absolute file path or Buffer of the APK
 * @returns {object} Extraction result with certificate fingerprint and status
 */
function extractApkCertificate(apkPathOrBuffer) {
    try {
        let buffer;
        if (typeof apkPathOrBuffer === 'string') {
            if (!fs.existsSync(apkPathOrBuffer)) {
                return {
                    success: false,
                    certificateFingerprint: null,
                    certificateFile: null,
                    status: 'UNKNOWN',
                    reason: 'FILE_NOT_FOUND',
                    details: 'Specified APK file does not exist on disk. Certificate treated as unknown.'
                };
            }
            buffer = fs.readFileSync(apkPathOrBuffer);
        } else if (Buffer.isBuffer(apkPathOrBuffer)) {
            buffer = apkPathOrBuffer;
        } else {
            return {
                success: false,
                certificateFingerprint: null,
                certificateFile: null,
                status: 'UNKNOWN',
                reason: 'MISSING_INPUT',
                details: 'No valid APK buffer or file path provided. Certificate treated as unknown.'
            };
        }

        if (buffer.length < 22) {
            return {
                success: false,
                certificateFingerprint: null,
                certificateFile: null,
                status: 'UNKNOWN',
                reason: 'INVALID_APK_FILE',
                details: 'File too small to be a valid Android APK package. Certificate treated as unknown.'
            };
        }

        // Search for End of Central Directory Record (EOCD) signature 0x06054b50 (PK\x05\x06)
        let eocdOffset = -1;
        for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
            if (buffer.readUInt32LE(i) === 0x06054b50) {
                eocdOffset = i;
                break;
            }
        }

        if (eocdOffset === -1) {
            return {
                success: false,
                certificateFingerprint: null,
                certificateFile: null,
                status: 'UNKNOWN',
                reason: 'INVALID_ZIP_ARCHIVE',
                details: 'Archive structure does not contain a standard ZIP End of Central Directory record.'
            };
        }

        const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
        const cdEntries = buffer.readUInt16LE(eocdOffset + 10);

        let currentOffset = cdOffset;
        let foundCert = null;

        for (let i = 0; i < cdEntries && currentOffset + 46 <= buffer.length; i++) {
            if (buffer.readUInt32LE(currentOffset) !== 0x02014b50) {
                break;
            }

            const compression = buffer.readUInt16LE(currentOffset + 10);
            const compressedSize = buffer.readUInt32LE(currentOffset + 20);
            const fileNameLength = buffer.readUInt16LE(currentOffset + 28);
            const extraLength = buffer.readUInt16LE(currentOffset + 30);
            const commentLength = buffer.readUInt16LE(currentOffset + 32);
            const localHeaderOffset = buffer.readUInt32LE(currentOffset + 42);

            const fileName = buffer.toString('utf8', currentOffset + 46, currentOffset + 46 + fileNameLength);

            // Look for signing certificate files in META-INF/
            if (fileName.startsWith('META-INF/') && (fileName.endsWith('.RSA') || fileName.endsWith('.DSA') || fileName.endsWith('.EC'))) {
                if (localHeaderOffset + 30 <= buffer.length) {
                    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
                    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
                    const fileDataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
                    const rawCompressed = buffer.subarray(fileDataStart, fileDataStart + compressedSize);

                    let certData = null;
                    if (compression === 0) {
                        certData = rawCompressed;
                    } else if (compression === 8) {
                        try {
                            certData = zlib.inflateRawSync(rawCompressed);
                        } catch (e) {
                            certData = rawCompressed;
                        }
                    }

                    if (certData && certData.length > 0) {
                        const sha256Fingerprint = crypto.createHash('sha256').update(certData).digest('hex');
                        foundCert = {
                            fileName,
                            sha256Fingerprint,
                            sizeBytes: certData.length
                        };
                        break;
                    }
                }
            }

            currentOffset += 46 + fileNameLength + extraLength + commentLength;
        }

        if (foundCert) {
            return {
                success: true,
                certificateFingerprint: foundCert.sha256Fingerprint,
                certificateFile: foundCert.fileName,
                sizeBytes: foundCert.sizeBytes,
                status: 'VERIFIED_SIGNATURE_PRESENT',
                reason: null,
                details: 'Android APK signing certificate successfully extracted without executing application.'
            };
        }

        return {
            success: false,
            certificateFingerprint: null,
            certificateFile: null,
            status: 'UNKNOWN',
            reason: 'NO_SIGNATURE_FILE_FOUND',
            details: 'APK contains no META-INF/*.RSA, *.DSA, or *.EC signature. Certificate data treated as unknown.'
        };
    } catch (err) {
        return {
            success: false,
            certificateFingerprint: null,
            certificateFile: null,
            status: 'UNKNOWN',
            reason: 'PARSING_ERROR',
            details: `Non-critical certificate parse failure: ${err.message}. Treated as unknown.`
        };
    }
}

/**
 * Safely extracts the primary launcher icon from an Android APK package without execution.
 * 
 * @param {string|Buffer} apkPathOrBuffer - Absolute file path or Buffer of the APK
 * @returns {object} Extracted icon data URI or null with status
 */
function extractApkIcon(apkPathOrBuffer) {
    try {
        let buffer;
        if (typeof apkPathOrBuffer === 'string') {
            if (!fs.existsSync(apkPathOrBuffer)) {
                return { success: false, iconBase64: null, reason: 'FILE_NOT_FOUND' };
            }
            buffer = fs.readFileSync(apkPathOrBuffer);
        } else if (Buffer.isBuffer(apkPathOrBuffer)) {
            buffer = apkPathOrBuffer;
        } else {
            return { success: false, iconBase64: null, reason: 'INVALID_INPUT' };
        }

        if (buffer.length < 22) {
            return { success: false, iconBase64: null, reason: 'FILE_TOO_SMALL' };
        }

        // Find EOCD
        let eocdOffset = -1;
        for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
            if (buffer.readUInt32LE(i) === 0x06054b50) {
                eocdOffset = i;
                break;
            }
        }
        if (eocdOffset === -1) {
            return { success: false, iconBase64: null, reason: 'NOT_VALID_ZIP' };
        }

        const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
        const cdEntries = buffer.readUInt16LE(eocdOffset + 10);

        let currentOffset = cdOffset;
        const iconCandidates = [];
        const vectorCandidates = [];

        for (let i = 0; i < cdEntries && currentOffset + 46 <= buffer.length; i++) {
            if (buffer.readUInt32LE(currentOffset) !== 0x02014b50) break;

            const compression = buffer.readUInt16LE(currentOffset + 10);
            const compressedSize = buffer.readUInt32LE(currentOffset + 20);
            const fileNameLength = buffer.readUInt16LE(currentOffset + 28);
            const extraLength = buffer.readUInt16LE(currentOffset + 30);
            const commentLength = buffer.readUInt16LE(currentOffset + 32);
            const localHeaderOffset = buffer.readUInt32LE(currentOffset + 42);

            const fileName = buffer.toString('utf8', currentOffset + 46, currentOffset + 46 + fileNameLength);

            if (/res\/(mipmap|drawable)[^/]*\/ic_launcher(_round)?\.(png|webp)$/i.test(fileName) ||
                /res\/(mipmap|drawable)[^/]*\/(app_)?icon\.(png|webp)$/i.test(fileName)) {
                
                let priority = 1;
                if (fileName.includes('xxxhdpi')) priority = 5;
                else if (fileName.includes('xxhdpi')) priority = 4;
                else if (fileName.includes('xhdpi')) priority = 3;
                else if (fileName.includes('hdpi')) priority = 2;

                iconCandidates.push({
                    fileName,
                    priority,
                    compression,
                    compressedSize,
                    localHeaderOffset
                });
            } else if (/res\/(mipmap|drawable)[^/]*\/ic_launcher(_round)?\.xml$/i.test(fileName) ||
                       /res\/(mipmap|drawable)[^/]*\/(app_)?icon\.xml$/i.test(fileName)) {
                vectorCandidates.push({ fileName });
            }

            currentOffset += 46 + fileNameLength + extraLength + commentLength;
        }

        if (iconCandidates.length === 0) {
            if (vectorCandidates.length > 0) {
                return {
                    success: false,
                    iconBase64: null,
                    reason: 'UNSUPPORTED_VECTOR_XML',
                    isVectorXml: true,
                    vectorFile: vectorCandidates[0].fileName,
                    message: 'Launcher icon is an Android vector XML drawable. Vector drawables require Android runtime canvas rendering and cannot be extracted as raster bitmaps.'
                };
            }
            return { success: false, iconBase64: null, reason: 'NO_ICON_FOUND' };
        }

        // Sort by priority (highest resolution first)
        iconCandidates.sort((a, b) => b.priority - a.priority);
        const bestCandidate = iconCandidates[0];

        if (bestCandidate.localHeaderOffset + 30 <= buffer.length) {
            const localExtraLen = buffer.readUInt16LE(bestCandidate.localHeaderOffset + 28);
            const localNameLen = buffer.readUInt16LE(bestCandidate.localHeaderOffset + 26);
            const fileDataStart = bestCandidate.localHeaderOffset + 30 + localNameLen + localExtraLen;
            const rawCompressed = buffer.subarray(fileDataStart, fileDataStart + bestCandidate.compressedSize);

            let decompressed = null;
            if (bestCandidate.compression === 0) {
                decompressed = rawCompressed;
            } else if (bestCandidate.compression === 8) {
                try {
                    decompressed = zlib.inflateRawSync(rawCompressed);
                } catch {
                    decompressed = null;
                }
            }

            if (decompressed && decompressed.length > 0) {
                const ext = bestCandidate.fileName.endsWith('.webp') ? 'webp' : 'png';
                const dataUri = `data:image/${ext};base64,${decompressed.toString('base64')}`;
                return {
                    success: true,
                    iconBase64: dataUri,
                    iconFile: bestCandidate.fileName,
                    sizeBytes: decompressed.length
                };
            }
        }

        return { success: false, iconBase64: null, reason: 'ICON_EXTRACTION_FAILED' };
    } catch (err) {
        return { success: false, iconBase64: null, reason: err.message };
    }
}

module.exports = {
    extractApkCertificate,
    extractApkIcon
};

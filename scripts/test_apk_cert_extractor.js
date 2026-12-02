const fs = require('fs');
const crypto = require('crypto');
const zlib = require('zlib');

/**
 * Pure Node.js read-only ZIP/APK parser to extract signing certificates from META-INF.
 * Safely parses ZIP headers without executing any code.
 */
function extractApkCertificate(apkPathOrBuffer) {
    try {
        let buffer;
        if (typeof apkPathOrBuffer === 'string') {
            if (!fs.existsSync(apkPathOrBuffer)) {
                return {
                    success: false,
                    certificateFingerprint: null,
                    reason: 'FILE_NOT_FOUND',
                    details: 'Specified APK file does not exist on disk.'
                };
            }
            buffer = fs.readFileSync(apkPathOrBuffer);
        } else if (Buffer.isBuffer(apkPathOrBuffer)) {
            buffer = apkPathOrBuffer;
        } else {
            return {
                success: false,
                certificateFingerprint: null,
                reason: 'MISSING_CERTIFICATE_DATA',
                details: 'No valid APK buffer or path provided; certificate treated as unknown.'
            };
        }

        if (buffer.length < 22) {
            return {
                success: false,
                certificateFingerprint: null,
                reason: 'INVALID_APK_FILE',
                details: 'File too small to be a valid Android APK package.'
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
                reason: 'INVALID_ZIP_ARCHIVE',
                details: 'APK archive structure does not contain a valid End of Central Directory record.'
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
            const uncompressedSize = buffer.readUInt32LE(currentOffset + 24);
            const fileNameLength = buffer.readUInt16LE(currentOffset + 28);
            const extraLength = buffer.readUInt16LE(currentOffset + 30);
            const commentLength = buffer.readUInt16LE(currentOffset + 32);
            const localHeaderOffset = buffer.readUInt32LE(currentOffset + 42);

            const fileName = buffer.toString('utf8', currentOffset + 46, currentOffset + 46 + fileNameLength);

            // Look for signing certificate files in META-INF/
            if (fileName.startsWith('META-INF/') && (fileName.endsWith('.RSA') || fileName.endsWith('.DSA') || fileName.endsWith('.EC'))) {
                // Read from local file header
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
                            certificateSizeBytes: certData.length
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
                sizeBytes: foundCert.certificateSizeBytes,
                status: 'CERTIFICATE_EXTRACTED',
                reason: null,
                details: 'Android APK signing certificate successfully extracted without executing application.'
            };
        }

        return {
            success: false,
            certificateFingerprint: null,
            status: 'CERTIFICATE_NOT_PRESENT',
            reason: 'NO_SIGNATURE_BLOCK_FOUND',
            details: 'APK contains no META-INF/*.RSA or DSA certificate. Certificate data treated as unknown.'
        };
    } catch (err) {
        return {
            success: false,
            certificateFingerprint: null,
            reason: 'PARSING_ERROR',
            details: `Non-critical certificate parse failure: ${err.message}. Treated as unknown.`
        };
    }
}

// Test with a mock zip buffer containing META-INF/CERT.RSA
const mockCertData = Buffer.from('MOCK_X509_CERTIFICATE_BYTES_FOR_TESTING');
const certSha = crypto.createHash('sha256').update(mockCertData).digest('hex');
console.log('Expected mock cert SHA256:', certSha);

// Build minimal ZIP in memory
const fileName = 'META-INF/CERT.RSA';
const fnBuf = Buffer.from(fileName);
const localHeader = Buffer.alloc(30 + fnBuf.length);
localHeader.writeUInt32LE(0x04034b50, 0); // local sig
localHeader.writeUInt16LE(10, 4); // version
localHeader.writeUInt16LE(0, 6); // flags
localHeader.writeUInt16LE(0, 8); // compression = store
localHeader.writeUInt16LE(0, 10); // time
localHeader.writeUInt16LE(0, 12); // date
localHeader.writeUInt32LE(0, 14); // crc32
localHeader.writeUInt32LE(mockCertData.length, 18); // comp
localHeader.writeUInt32LE(mockCertData.length, 22); // uncomp
localHeader.writeUInt16LE(fnBuf.length, 26); // name len
localHeader.writeUInt16LE(0, 28); // extra len
fnBuf.copy(localHeader, 30);

const filePayload = Buffer.concat([localHeader, mockCertData]);
const cdOffset = filePayload.length;

const cdHeader = Buffer.alloc(46 + fnBuf.length);
cdHeader.writeUInt32LE(0x02014b50, 0); // cd sig
cdHeader.writeUInt16LE(10, 4); // version made by
cdHeader.writeUInt16LE(10, 6); // version needed
cdHeader.writeUInt16LE(0, 8); // flags
cdHeader.writeUInt16LE(0, 10); // compression = store
cdHeader.writeUInt16LE(0, 12); // time
cdHeader.writeUInt16LE(0, 14); // date
cdHeader.writeUInt32LE(0, 16); // crc32
cdHeader.writeUInt32LE(mockCertData.length, 20); // comp
cdHeader.writeUInt32LE(mockCertData.length, 24); // uncomp
cdHeader.writeUInt16LE(fnBuf.length, 28); // name len
cdHeader.writeUInt16LE(0, 30); // extra len
cdHeader.writeUInt16LE(0, 32); // comment len
cdHeader.writeUInt16LE(0, 34); // disk num
cdHeader.writeUInt16LE(0, 36); // int attr
cdHeader.writeUInt32LE(0, 38); // ext attr
cdHeader.writeUInt32LE(0, 42); // local header rel offset
fnBuf.copy(cdHeader, 46);

const cdPayload = Buffer.concat([filePayload, cdHeader]);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0); // eocd sig
eocd.writeUInt16LE(0, 4); // disk
eocd.writeUInt16LE(0, 6); // start disk
eocd.writeUInt16LE(1, 8); // entries on disk
eocd.writeUInt16LE(1, 10); // total entries
eocd.writeUInt32LE(cdHeader.length, 12); // cd size
eocd.writeUInt32LE(cdOffset, 16); // cd offset
eocd.writeUInt16LE(0, 20); // comment len

const fullZip = Buffer.concat([cdPayload, eocd]);
const result = extractApkCertificate(fullZip);
console.log('Result:', result);
console.log('Match?', result.certificateFingerprint === certSha);

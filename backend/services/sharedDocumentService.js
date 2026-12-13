/**
 * BorrowBeacon AI Expansion — Shared Private Document Ingestion, Validation & Vault Service
 *
 * Security guarantees:
 *  - Stored strictly under <repo>/storage/private_docs/<safeUserId>/ (NEVER public/)
 *  - Validates file size (<= 12 MB), MIME type, extension, AND magic-byte signatures
 *  - Zero-dependency RFC 7578 multipart parser compatible with Express & Next.js buffer bridge
 *  - Enforces strict account ownership (HTTP 403 + security_audit_logs on cross-user access)
 *  - Ephemeral temp handling for anonymous live trials (deleted immediately after extraction)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const db = require('../database/database');
const { recordAuditLog } = require('./auditAndQuotaService');
const { extractDocumentInNode, renderPdfInNode } = require('./nodeDocumentService');

let blobClientCache = null;
function getVercelBlobClient() {
    if (!blobClientCache) {
        blobClientCache = globalThis.__BORROWBEACON_NODE_PACKAGES__?.vercelBlob || require('@vercel/blob');
    }
    return blobClientCache;
}

const ROOT_DIR = path.resolve(__dirname, '../..');
const PRIVATE_STORAGE_ROOT = path.join(ROOT_DIR, 'storage', 'private_docs');
const VENV_PYTHON_PATH = path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe');
const PYTHON_EXE = fs.existsSync(VENV_PYTHON_PATH) ? VENV_PYTHON_PATH : 'python';
const DOC_PROCESSOR_SCRIPT = path.join(ROOT_DIR, 'ml_engine', 'document_processor.py');

function isVercelServerless() {
    return String(process.env.VERCEL || '') === '1' || String(process.env.VERCEL_ENV || '').length > 0;
}

function isBlobStorageActive() {
    return Boolean(process.env.BLOB_READ_WRITE_TOKEN && String(process.env.BLOB_READ_WRITE_TOKEN).trim().length > 10);
}

function shouldUseLocalPythonProcessor() {
    if (isVercelServerless()) return false;
    return fs.existsSync(VENV_PYTHON_PATH) && fs.existsSync(DOC_PROCESSOR_SCRIPT);
}

async function readStreamToBuffer(readableStream) {
    return Buffer.from(await new Response(readableStream).arrayBuffer());
}

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB
const RETENTION_DAYS = 90;

const ALLOWED_TYPES = {
    'application/pdf': { ext: '.pdf', sig: 'PDF' },
    'image/png': { ext: '.png', sig: 'PNG' },
    'image/jpeg': { ext: '.jpg', sig: 'JPEG' },
    'image/webp': { ext: '.webp', sig: 'WEBP' },
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: '.docx', sig: 'DOCX' },
    'text/plain': { ext: '.txt', sig: 'TEXT' },
    'text/markdown': { ext: '.md', sig: 'TEXT' }
};

class DocumentValidationError extends Error {
    constructor(message, code = 'INVALID_DOCUMENT', statusCode = 400) {
        super(message);
        this.name = 'DocumentValidationError';
        this.code = code;
        this.statusCode = statusCode;
    }
}

function sanitizeSafeSegment(val) {
    return String(val || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'unknown';
}

const AUDIO_TYPES = {
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/ogg': '.ogg',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/aac': '.aac',
    'audio/flac': '.flac'
};

function inspectMagicSignature(buf, declaredMime = '', filename = '', options = {}) {
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
        throw new DocumentValidationError('Uploaded file is empty.', 'EMPTY_FILE', 400);
    }
    if (buf.length > MAX_UPLOAD_BYTES) {
        throw new DocumentValidationError('File exceeds maximum allowed size of 12 MB.', 'FILE_TOO_LARGE', 413);
    }

    const head = buf.subarray(0, 16);
    const ext = path.extname(String(filename || '')).toLowerCase();
    const allowVaultMedia = Boolean(options.allowVaultMedia);

    // Reject PE/ELF executables & binary blobs claiming to be documents
    if ((head[0] === 0x4D && head[1] === 0x5A) || (head[0] === 0x7F && head.subarray(1, 4).toString('ascii') === 'ELF')) {
        throw new DocumentValidationError('Executable binaries are strictly rejected.', 'UNSAFE_FILE_TYPE', 400);
    }

    // PDF: %PDF-
    if (head.subarray(0, 5).toString('ascii') === '%PDF-') {
        return { canonicalMime: 'application/pdf', canonicalExt: '.pdf', mediaKind: 'DOCUMENT' };
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) {
        return { canonicalMime: 'image/png', canonicalExt: '.png', mediaKind: 'IMAGE' };
    }
    // JPEG: FF D8 FF
    if (head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) {
        return { canonicalMime: 'image/jpeg', canonicalExt: '.jpg', mediaKind: 'IMAGE' };
    }
    // WEBP: RIFF....WEBP
    if (head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP') {
        return { canonicalMime: 'image/webp', canonicalExt: '.webp', mediaKind: 'IMAGE' };
    }
    // ZIP-based: DOCX or APK (APK allowed ONLY inside Evidence Vault static storage, never executed)
    if (head[0] === 0x50 && head[1] === 0x4B && head[2] === 0x03 && head[3] === 0x04) {
        if (ext === '.docx' || declaredMime.includes('wordprocessingml')) {
            return { canonicalMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', canonicalExt: '.docx', mediaKind: 'DOCUMENT' };
        }
        if (allowVaultMedia && (ext === '.apk' || declaredMime.includes('android.package-archive'))) {
            return { canonicalMime: 'application/vnd.android.package-archive', canonicalExt: '.apk', mediaKind: 'APK' };
        }
        throw new DocumentValidationError('Arbitrary ZIP archives are not accepted; upload PDF, DOCX, PNG, JPG, or TXT.', 'INVALID_FILE_SIGNATURE', 400);
    }

    // Audio formats allowed ONLY inside Evidence Vault (e.g. lawful user call recordings)
    if (allowVaultMedia) {
        // WAV: RIFF....WAVE
        if (head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WAVE') {
            return { canonicalMime: 'audio/wav', canonicalExt: '.wav', mediaKind: 'AUDIO' };
        }
        // MP3: ID3 tag or MPEG sync frame (0xFF 0xFB/0xF3/0xF2)
        if (
            head.subarray(0, 3).toString('ascii') === 'ID3' ||
            (head[0] === 0xFF && (head[1] & 0xE0) === 0xE0)
        ) {
            if (ext === '.aac') {
                return { canonicalMime: 'audio/aac', canonicalExt: '.aac', mediaKind: 'AUDIO' };
            }
            return { canonicalMime: 'audio/mpeg', canonicalExt: '.mp3', mediaKind: 'AUDIO' };
        }
        // OGG
        if (head.subarray(0, 4).toString('ascii') === 'OggS') {
            return { canonicalMime: 'audio/ogg', canonicalExt: '.ogg', mediaKind: 'AUDIO' };
        }
        // FLAC
        if (head.subarray(0, 4).toString('ascii') === 'fLaC') {
            return { canonicalMime: 'audio/flac', canonicalExt: '.flac', mediaKind: 'AUDIO' };
        }
        // M4A / MP4 audio: ....ftyp
        if (head.subarray(4, 8).toString('ascii') === 'ftyp') {
            return { canonicalMime: 'audio/mp4', canonicalExt: '.m4a', mediaKind: 'AUDIO' };
        }
    }

    // Plain text / markdown / log / JSON evidence
    if (['.txt', '.md', '.csv', '.log'].includes(ext) || ['text/plain', 'text/markdown', 'text/csv'].includes(String(declaredMime).toLowerCase())) {
        const sample = buf.subarray(0, Math.min(buf.length, 4096));
        const hasNullBytes = sample.includes(0x00);
        if (!hasNullBytes) {
            return { canonicalMime: 'text/plain', canonicalExt: ext === '.csv' ? '.csv' : '.txt', mediaKind: 'TEXT' };
        }
    }

    throw new DocumentValidationError(
        `Unsupported or unrecognized file format (${ext || declaredMime || 'unknown'}).`,
        'INVALID_FILE_SIGNATURE',
        400
    );
}

/**
 * Pure Node RFC 7578 multipart/form-data parser with early size protection.
 */
function parseMultipartRequest(req, maxBytes = MAX_UPLOAD_BYTES + 2 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
        const ctype = String(req.headers['content-type'] || '');
        const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(ctype);
        if (!match) {
            return reject(new DocumentValidationError('Missing multipart boundary in Content-Type header.', 'INVALID_MULTIPART', 400));
        }
        const boundary = match[1] || match[2];
        const chunks = [];
        let total = 0;
        let aborted = false;

        req.on('data', (chunk) => {
            if (aborted) return;
            total += chunk.length;
            if (total > maxBytes) {
                aborted = true;
                req.pause();
                return reject(new DocumentValidationError('Upload payload exceeds maximum allowed size (12 MB).', 'FILE_TOO_LARGE', 413));
            }
            chunks.push(chunk);
        });

        req.on('error', (err) => {
            if (!aborted) reject(new DocumentValidationError(`Upload stream failed: ${err.message}`, 'UPLOAD_ERROR', 400));
        });

        req.on('end', () => {
            if (aborted) return;
            try {
                const body = Buffer.concat(chunks);
                const delim = Buffer.from(`--${boundary}`);
                const fields = {};
                const files = [];

                let pos = body.indexOf(delim);
                while (pos !== -1) {
                    pos += delim.length;
                    if (body[pos] === 0x2D && body[pos + 1] === 0x2D) break; // closing '--'
                    if (body[pos] === 0x0D && body[pos + 1] === 0x0A) pos += 2;

                    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), pos);
                    if (headerEnd === -1) break;

                    const rawHeaders = body.subarray(pos, headerEnd).toString('utf8');
                    const contentStart = headerEnd + 4;
                    const nextDelim = body.indexOf(delim, contentStart);
                    if (nextDelim === -1) break;

                    // Trim trailing CRLF right before next boundary
                    let contentEnd = nextDelim;
                    if (contentEnd >= 2 && body[contentEnd - 2] === 0x0D && body[contentEnd - 1] === 0x0A) {
                        contentEnd -= 2;
                    }
                    const contentBuf = body.subarray(contentStart, contentEnd);

                    const nameMatch = /name="([^"]+)"/i.exec(rawHeaders);
                    const fileMatch = /filename="([^"]*)"/i.exec(rawHeaders);
                    const mimeMatch = /content-type:\s*([^\r\n;]+)/i.exec(rawHeaders);

                    if (nameMatch) {
                        const fieldName = nameMatch[1];
                        if (fileMatch) {
                            files.push({
                                fieldName,
                                originalFilename: path.basename(fileMatch[1] || 'document'),
                                mimeType: (mimeMatch ? mimeMatch[1] : 'application/octet-stream').trim().toLowerCase(),
                                buffer: Buffer.from(contentBuf)
                            });
                        } else {
                            fields[fieldName] = contentBuf.toString('utf8');
                        }
                    }
                    pos = nextDelim;
                }

                resolve({ fields, files });
            } catch (err) {
                reject(new DocumentValidationError(`Failed to parse multipart form: ${err.message}`, 'INVALID_MULTIPART', 400));
            }
        });
    });
}

function runPythonProcessor(payload, timeoutMs = 60000) {
    return new Promise((resolve, reject) => {
        const proc = spawn(PYTHON_EXE, [DOC_PROCESSOR_SCRIPT], { stdio: ['pipe', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        let timedOut = false;

        const timer = setTimeout(() => {
            timedOut = true;
            try { proc.kill('SIGKILL'); } catch {}
            reject(new Error('Document processor timed out'));
        }, timeoutMs);

        proc.stdout.on('data', (d) => { stdout += d.toString(); });
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('error', (err) => {
            clearTimeout(timer);
            reject(err);
        });
        proc.on('close', () => {
            clearTimeout(timer);
            if (timedOut) return;
            try {
                resolve(JSON.parse(stdout.trim()));
            } catch {
                reject(new Error(`Document processor invalid output: ${stderr || stdout}`));
            }
        });

        proc.stdin.write(JSON.stringify(payload));
        proc.stdin.end();
    });
}

async function extractFromBufferWithFallback({ buffer, mimeType, originalFilename, localFilePath = null }) {
    if (shouldUseLocalPythonProcessor() && localFilePath && fs.existsSync(localFilePath)) {
        try {
            const pyRes = await runPythonProcessor({
                action: 'extract',
                filePath: localFilePath,
                mimeType,
                originalFilename
            });
            if (pyRes && (pyRes.ok || pyRes.code === 'ENCRYPTED_PDF' || pyRes.code === 'EMPTY_PDF' || pyRes.code === 'NO_READABLE_TEXT')) {
                return pyRes;
            }
        } catch (pyErr) {
            console.warn('[DOC_EXTRACT_FALLBACK] Local Python processor failed cleanly, switching to Node extractor:', pyErr.message);
        }
    }

    const nodeRes = await extractDocumentInNode({ buffer, mimeType, originalFilename });
    if (nodeRes && nodeRes.ok) {
        nodeRes.sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
        nodeRes.fileSize = buffer.length;
    }
    return nodeRes;
}

async function storePrivateFile({ userId, relPath, buffer, contentType }) {
    if (isBlobStorageActive()) {
        const { put } = getVercelBlobClient();
        const blobPathname = `borrowbeacon-private/${relPath}`;
        const putRes = await put(blobPathname, buffer, {
            access: 'private',
            contentType,
            addRandomSuffix: false
        });
        return {
            storageProvider: 'VERCEL_BLOB',
            storageRelPath: putRes.pathname || blobPathname
        };
    }

    if (isVercelServerless()) {
        throw new DocumentValidationError(
            'Persistent private object storage (BLOB_READ_WRITE_TOKEN) is not configured in this serverless environment.',
            'STORAGE_UNAVAILABLE',
            503
        );
    }

    const fullPath = path.resolve(PRIVATE_STORAGE_ROOT, relPath);
    if (!fullPath.startsWith(PRIVATE_STORAGE_ROOT)) {
        throw new DocumentValidationError('Invalid storage path.', 'INVALID_PATH', 400);
    }
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, buffer);
    return {
        storageProvider: 'LOCAL_DISK',
        storageRelPath: relPath
    };
}

/**
 * Extracts text & validates uploaded buffer; stores privately in Vercel Private Blob
 * on production or <repo>/storage/private_docs/ locally ONLY when userId is authenticated.
 */
async function ingestUploadedDocument({
    userId = null,
    module = 'AGREEMENT_ANALYZER',
    originalFilename = 'document.pdf',
    declaredMime = '',
    buffer,
    ip = null
}) {
    const sig = inspectMagicSignature(buffer, declaredMime, originalFilename);
    const cleanOrigName = path.basename(String(originalFilename || `document${sig.canonicalExt}`)).slice(0, 140);
    const isAuthenticated = Boolean(userId && userId !== 'anonymous' && userId !== 'guest-user');
    const docId = `DOC-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const storedName = `${docId}-${crypto.randomBytes(4).toString('hex')}${sig.canonicalExt}`;
    const safeUserDir = sanitizeSafeSegment(userId);
    const relPath = `${safeUserDir}/${storedName}`;

    let tmpExtractPath = null;
    let extracted;
    try {
        if (shouldUseLocalPythonProcessor()) {
            tmpExtractPath = path.join(os.tmpdir(), `bb_extract_${storedName}`);
            fs.writeFileSync(tmpExtractPath, buffer);
        }
        extracted = await extractFromBufferWithFallback({
            buffer,
            mimeType: sig.canonicalMime,
            originalFilename: cleanOrigName,
            localFilePath: tmpExtractPath
        });
    } finally {
        if (tmpExtractPath) {
            try { if (fs.existsSync(tmpExtractPath)) fs.unlinkSync(tmpExtractPath); } catch {}
        }
    }

    if (!extracted || !extracted.ok) {
        throw new DocumentValidationError(
            extracted?.message || 'Failed to extract readable text from document.',
            extracted?.code || 'EXTRACTION_FAILED',
            422
        );
    }

    const fileSha256 = extracted.sha256 || crypto.createHash('sha256').update(buffer).digest('hex');

    if (isAuthenticated) {
        const stored = await storePrivateFile({
            userId,
            relPath,
            buffer,
            contentType: sig.canonicalMime
        });

        await db.initialize();
        const now = new Date();
        const expiresAt = new Date(now.getTime() + RETENTION_DAYS * 86400 * 1000).toISOString();
        await db.run(
            `INSERT INTO user_documents (
                id, user_id, module, original_filename, stored_filename, storage_relpath,
                mime_type, file_size, sha256_hash, page_count, extraction_method, ocr_used,
                extracted_text, metadata_json, retention_expires_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            docId,
            String(userId),
            module,
            cleanOrigName,
            storedName,
            stored.storageRelPath,
            sig.canonicalMime,
            buffer.length,
            fileSha256,
            extracted.pageCount || 1,
            extracted.extractionMethod,
            extracted.ocrUsed ? 1 : 0,
            extracted.fullText,
            JSON.stringify({ ocrPagesCount: extracted.ocrPagesCount || 0, storageProvider: stored.storageProvider }),
            expiresAt,
            now.toISOString()
        );
        await recordAuditLog({
            userId,
            module,
            action: 'UPLOAD_DOCUMENT',
            resourceId: docId,
            details: { filename: cleanOrigName, sha256: fileSha256, ocrUsed: Boolean(extracted.ocrUsed), storageProvider: stored.storageProvider },
            ip
        });
    }

    return {
        documentId: isAuthenticated ? docId : null,
        persisted: isAuthenticated,
        originalFilename: cleanOrigName,
        mimeType: sig.canonicalMime,
        fileSize: buffer.length,
        sha256: fileSha256,
        pageCount: extracted.pageCount || 1,
        ocrUsed: Boolean(extracted.ocrUsed),
        extractionMethod: extracted.extractionMethod,
        pages: extracted.pages || [],
        fullText: extracted.fullText
    };
}

async function getPrivateDocumentForUser(docId, userId, ip = null) {
    await db.initialize();
    const row = await db.get('SELECT * FROM user_documents WHERE id = ? AND deleted_at IS NULL', docId);
    if (!row) {
        return { status: 404, error: 'NOT_FOUND', message: 'Document record not found.' };
    }
    if (String(row.user_id) !== String(userId)) {
        await recordAuditLog({
            userId,
            module: row.module || 'PRIVATE_VAULT',
            action: 'ACCESS_DENIED',
            resourceId: docId,
            details: { attemptedResourceOwner: 'REDACTED', reason: 'CROSS_USER_DOCUMENT_ACCESS' },
            ip
        });
        return { status: 403, error: 'FORBIDDEN', message: 'You do not have permission to access this private document.' };
    }

    let meta = {};
    try { meta = JSON.parse(row.metadata_json || '{}'); } catch {}

    if (meta.storageProvider === 'VERCEL_BLOB') {
        if (!isBlobStorageActive()) {
            return { status: 503, error: 'STORAGE_UNAVAILABLE', message: 'Private Blob storage token is unavailable.' };
        }
        try {
            const { get } = getVercelBlobClient();
            const blobRes = await get(row.storage_relpath, { access: 'private' });
            if (!blobRes || blobRes.statusCode !== 200 || !blobRes.stream) {
                return { status: 404, error: 'FILE_MISSING', message: 'Stored file could not be retrieved from private storage.' };
            }
            const buffer = await readStreamToBuffer(blobRes.stream);
            return { status: 200, doc: row, buffer, fullPath: null };
        } catch (err) {
            return { status: 404, error: 'FILE_MISSING', message: `Private storage lookup failed: ${err.message}` };
        }
    }

    const fullPath = path.resolve(PRIVATE_STORAGE_ROOT, row.storage_relpath);
    if (!fullPath.startsWith(PRIVATE_STORAGE_ROOT) || !fs.existsSync(fullPath)) {
        return { status: 404, error: 'FILE_MISSING', message: 'Stored file is no longer available on disk.' };
    }
    const buffer = fs.readFileSync(fullPath);
    return { status: 200, doc: row, buffer, fullPath };
}

async function deletePrivateDocumentForUser(docId, userId, ip = null) {
    await db.initialize();
    const row = await db.get('SELECT * FROM user_documents WHERE id = ? AND deleted_at IS NULL', docId);
    if (!row) return { status: 404, error: 'NOT_FOUND' };
    if (String(row.user_id) !== String(userId)) {
        await recordAuditLog({ userId, module: row.module, action: 'ACCESS_DENIED', resourceId: docId, ip });
        return { status: 403, error: 'FORBIDDEN' };
    }

    let meta = {};
    try { meta = JSON.parse(row.metadata_json || '{}'); } catch {}

    if (meta.storageProvider === 'VERCEL_BLOB' && isBlobStorageActive()) {
        try {
            const { del } = getVercelBlobClient();
            await del(row.storage_relpath);
        } catch (delErr) {
            console.warn('[BLOB_DELETE_WARN]', delErr.message);
        }
    } else {
        const fullPath = path.resolve(PRIVATE_STORAGE_ROOT, row.storage_relpath);
        if (fullPath.startsWith(PRIVATE_STORAGE_ROOT) && fs.existsSync(fullPath)) {
            try { fs.unlinkSync(fullPath); } catch {}
        }
    }

    const now = new Date().toISOString();
    await db.run('UPDATE user_documents SET deleted_at = ?, extracted_text = NULL WHERE id = ?', now, docId);
    await recordAuditLog({ userId, module: row.module, action: 'DELETE_DOCUMENT', resourceId: docId, ip });
    return { status: 200, deleted: true };
}

async function generateReportPdfBuffer(reportType, analysis) {
    if (shouldUseLocalPythonProcessor()) {
        const tmpPath = path.join(os.tmpdir(), `bb_report_${crypto.randomBytes(8).toString('hex')}.pdf`);
        try {
            const res = await runPythonProcessor({
                action: 'render_pdf',
                reportType,
                outputPath: tmpPath,
                analysis
            }, 45000);
            if (res?.ok && fs.existsSync(tmpPath)) {
                return fs.readFileSync(tmpPath);
            }
        } catch (pyErr) {
            console.warn('[PDF_RENDER_FALLBACK] Using pure-Node PDFKit renderer:', pyErr.message);
        } finally {
            try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
        }
    }
    return await renderPdfInNode(reportType, analysis);
}

async function ingestVaultFile({
    userId,
    originalFilename = 'evidence.bin',
    declaredMime = '',
    buffer,
    ip = null
}) {
    if (!userId || userId === 'anonymous' || userId === 'guest-user') {
        throw new DocumentValidationError('Authentication is required to store private evidence.', 'AUTH_REQUIRED', 401);
    }
    const sig = inspectMagicSignature(buffer, declaredMime, originalFilename, { allowVaultMedia: true });
    const cleanOrigName = path.basename(String(originalFilename || `evidence${sig.canonicalExt}`)).slice(0, 140);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    const docId = `DOC-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const storedName = `${docId}-${crypto.randomBytes(4).toString('hex')}${sig.canonicalExt}`;
    const safeUserDir = sanitizeSafeSegment(userId);
    const relPath = `${safeUserDir}/${storedName}`;

    const stored = await storePrivateFile({
        userId,
        relPath,
        buffer,
        contentType: sig.canonicalMime
    });

    let extractedText = null;
    let pageCount = 1;
    let ocrUsed = false;
    let extractionMethod = sig.mediaKind;

    // Attempt safe text/OCR extraction only for text/document/image types; do not fail if image is a non-text photo
    if (['DOCUMENT', 'IMAGE', 'TEXT'].includes(sig.mediaKind)) {
        let tmpPath = null;
        try {
            if (shouldUseLocalPythonProcessor()) {
                tmpPath = path.join(os.tmpdir(), `bb_vault_ext_${storedName}`);
                fs.writeFileSync(tmpPath, buffer);
            }
            const extRes = await extractFromBufferWithFallback({
                buffer,
                mimeType: sig.canonicalMime,
                originalFilename: cleanOrigName,
                localFilePath: tmpPath
            });
            if (extRes?.ok) {
                extractedText = String(extRes.fullText || '').slice(0, 60000);
                pageCount = extRes.pageCount || 1;
                ocrUsed = Boolean(extRes.ocrUsed);
                extractionMethod = extRes.extractionMethod || sig.mediaKind;
            }
        } catch {
            // Preserve binary upload even when an image/scan contains no readable text
        } finally {
            if (tmpPath) {
                try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
            }
        }
    }

    await db.initialize();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 365 * 86400 * 1000).toISOString();
    await db.run(
        `INSERT INTO user_documents (
            id, user_id, module, original_filename, stored_filename, storage_relpath,
            mime_type, file_size, sha256_hash, page_count, extraction_method, ocr_used,
            extracted_text, metadata_json, retention_expires_at, created_at
        ) VALUES (?, ?, 'EVIDENCE_VAULT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        docId,
        String(userId),
        cleanOrigName,
        storedName,
        stored.storageRelPath,
        sig.canonicalMime,
        buffer.length,
        sha256,
        pageCount,
        extractionMethod,
        ocrUsed ? 1 : 0,
        extractedText,
        JSON.stringify({ mediaKind: sig.mediaKind, storageProvider: stored.storageProvider }),
        expiresAt,
        now.toISOString()
    );
    await recordAuditLog({
        userId,
        module: 'EVIDENCE_VAULT',
        action: 'UPLOAD_EVIDENCE_FILE',
        resourceId: docId,
        details: { filename: cleanOrigName, mimeType: sig.canonicalMime, sha256, storageProvider: stored.storageProvider },
        ip
    });

    return {
        documentId: docId,
        originalFilename: cleanOrigName,
        mimeType: sig.canonicalMime,
        mediaKind: sig.mediaKind,
        fileSize: buffer.length,
        sha256,
        extractedText,
        ocrUsed,
        storageProvider: stored.storageProvider
    };
}

module.exports = {
    MAX_UPLOAD_BYTES,
    ALLOWED_TYPES,
    AUDIO_TYPES,
    PRIVATE_STORAGE_ROOT,
    DocumentValidationError,
    inspectMagicSignature,
    parseMultipartRequest,
    runPythonProcessor,
    ingestUploadedDocument,
    ingestVaultFile,
    getPrivateDocumentForUser,
    deletePrivateDocumentForUser,
    generateReportPdfBuffer
};

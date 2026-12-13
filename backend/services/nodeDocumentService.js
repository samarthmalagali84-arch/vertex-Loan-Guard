/**
 * BorrowBeacon — Serverless-Compatible Pure Node.js Document Extraction & PDF Report Engine
 *
 * Used automatically when running in Vercel Node.js serverless (or whenever local Python
 * PyMuPDF/RapidOCR/ReportLab is unavailable):
 *   - Digital PDF text extraction via `pdf-parse` v2 (`PDFParse`)
 *   - DOCX extraction via `mammoth`
 *   - Image & scanned PDF OCR via centralized Gemini Multimodal (`llmService.extractTextViaGeminiMultimodal`)
 *   - Production A4 PDF generation for all 7 BorrowBeacon report types via `pdfkit`
 */

const nodePkgs = globalThis.__BORROWBEACON_NODE_PACKAGES__ || {};
const mammoth = nodePkgs.mammoth?.default || nodePkgs.mammoth || require('mammoth');
const PDFDocument = nodePkgs.PDFDocument?.default || nodePkgs.PDFDocument || require('pdfkit');
const llmService = require('./llmService');

function ensurePdfDomPolyfills() {
    if (!globalThis.DOMMatrix) {
        globalThis.DOMMatrix = class MinimalDOMMatrix {
            constructor(init) {
                const a = Array.isArray(init) ? init : [1, 0, 0, 1, 0, 0];
                this.a = a[0] ?? 1;
                this.b = a[1] ?? 0;
                this.c = a[2] ?? 0;
                this.d = a[3] ?? 1;
                this.e = a[4] ?? 0;
                this.f = a[5] ?? 0;
            }
            multiply() {
                return new globalThis.DOMMatrix();
            }
            translate(tx = 0, ty = 0) {
                return new globalThis.DOMMatrix([this.a, this.b, this.c, this.d, this.e + tx, this.f + ty]);
            }
            scale(sx = 1, sy = sx) {
                return new globalThis.DOMMatrix([this.a * sx, this.b, this.c, this.d * sy, this.e, this.f]);
            }
        };
    }
    if (!globalThis.ImageData) {
        globalThis.ImageData = class MinimalImageData {
            constructor(width = 0, height = 0) {
                this.width = width;
                this.height = height;
                this.data = new Uint8ClampedArray(Math.max(0, width * height * 4));
            }
        };
    }
    if (!globalThis.Path2D) {
        globalThis.Path2D = class MinimalPath2D {};
    }
}

async function getPdfParseClass() {
    ensurePdfDomPolyfills();
    let mod = null;
    if (typeof nodePkgs.loadPdfParse === 'function') {
        mod = await nodePkgs.loadPdfParse();
    } else if (nodePkgs.pdfParse) {
        mod = nodePkgs.pdfParse;
    } else {
        mod = require('pdf-parse');
    }
    return mod?.PDFParse || mod?.default?.PDFParse || mod;
}

function splitTextIntoPages(text, pagesArray = null) {
    if (Array.isArray(pagesArray) && pagesArray.length > 0) {
        const mapped = pagesArray
            .map((p, idx) => ({
                pageNumber: Number(p.num || idx + 1),
                text: String(p.text || '').trim(),
                charCount: String(p.text || '').trim().length,
                method: 'NODE_PDF_PARSE'
            }))
            .filter((p) => p.text.length > 0);
        if (mapped.length > 0) return mapped;
    }

    const clean = String(text || '').trim();
    const markerChunks = clean.split(/\[Page\s+(\d+)\]/i);
    if (markerChunks.length >= 3) {
        const out = [];
        for (let i = 1; i < markerChunks.length; i += 2) {
            const pNum = Number(markerChunks[i]) || (out.length + 1);
            const body = String(markerChunks[i + 1] || '').trim();
            if (body) {
                out.push({ pageNumber: pNum, text: body, charCount: body.length, method: 'NODE_OCR_PAGE' });
            }
        }
        if (out.length > 0) return out;
    }

    return [{ pageNumber: 1, text: clean, charCount: clean.length, method: 'NODE_EXTRACT' }];
}

async function extractDocumentInNode({ buffer, mimeType = '', originalFilename = 'document' }) {
    const cleanMime = String(mimeType || '').toLowerCase();

    if (cleanMime === 'application/pdf') {
        let extractedText = '';
        let pageCount = 1;
        let pages = [];

        try {
            const PDFParse = await getPdfParseClass();
            const parser = new PDFParse({ data: buffer });
            const res = await parser.getText();
            await parser.destroy();
            extractedText = String(res?.text || '').replace(/\n--\s*\d+\s+of\s+\d+\s*--\s*$/gm, '').trim();
            pageCount = Number(res?.total || res?.pages?.length || 1) || 1;
            pages = splitTextIntoPages(extractedText, res?.pages);
        } catch (pdfErr) {
            // Encrypted or malformed check
            if (/password|encrypt/i.test(String(pdfErr?.message || ''))) {
                return { ok: false, code: 'ENCRYPTED_PDF', message: 'PDF is password-protected or encrypted.' };
            }
        }

        if (extractedText.length >= 25) {
            const fullText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
            return {
                ok: true,
                pageCount,
                ocrUsed: false,
                ocrPagesCount: 0,
                extractionMethod: 'NODE_PDF_PARSE',
                pages,
                fullText
            };
        }

        // Scanned / image-only PDF: fall back honestly to Gemini Multimodal OCR
        try {
            const ocrRes = await llmService.extractTextViaGeminiMultimodal({
                buffer,
                mimeType: 'application/pdf',
                originalFilename
            });
            const ocrPages = splitTextIntoPages(ocrRes.text);
            const fullText = ocrPages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
            return {
                ok: true,
                pageCount: Math.max(pageCount, ocrPages.length),
                ocrUsed: true,
                ocrPagesCount: Math.max(pageCount, ocrPages.length),
                extractionMethod: 'GEMINI_MULTIMODAL_OCR_PDF',
                pages: ocrPages.map((p) => ({ ...p, method: 'GEMINI_MULTIMODAL_OCR_PDF' })),
                fullText
            };
        } catch (ocrErr) {
            return {
                ok: false,
                code: 'NO_READABLE_TEXT',
                message: `Scanned PDF text could not be extracted (${ocrErr.message}). Upload a clearer scan or paste text directly.`
            };
        }
    }

    if (cleanMime.startsWith('image/')) {
        try {
            const ocrRes = await llmService.extractTextViaGeminiMultimodal({
                buffer,
                mimeType: cleanMime,
                originalFilename
            });
            const ocrPages = splitTextIntoPages(ocrRes.text);
            const fullText = ocrPages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
            return {
                ok: true,
                pageCount: 1,
                ocrUsed: true,
                ocrPagesCount: 1,
                extractionMethod: 'GEMINI_MULTIMODAL_OCR_IMAGE',
                pages: ocrPages.map((p) => ({ ...p, method: 'GEMINI_MULTIMODAL_OCR_IMAGE' })),
                fullText
            };
        } catch (ocrErr) {
            return {
                ok: false,
                code: 'NO_READABLE_TEXT',
                message: `Image OCR could not extract readable text (${ocrErr.message}).`
            };
        }
    }

    if (cleanMime.includes('wordprocessingml') || String(originalFilename || '').toLowerCase().endsWith('.docx')) {
        const res = await mammoth.extractRawText({ buffer });
        const text = String(res?.value || '').trim();
        if (text.length < 15) {
            return { ok: false, code: 'NO_READABLE_TEXT', message: 'DOCX document contains insufficient readable text.' };
        }
        return {
            ok: true,
            pageCount: 1,
            ocrUsed: false,
            ocrPagesCount: 0,
            extractionMethod: 'MAMMOTH_DOCX',
            pages: [{ pageNumber: 1, text, charCount: text.length, method: 'MAMMOTH_DOCX' }],
            fullText: `[Page 1]\n${text}`
        };
    }

    const plain = buffer.toString('utf8').trim();
    if (plain.length < 15) {
        return { ok: false, code: 'NO_READABLE_TEXT', message: 'Text document contains insufficient readable text.' };
    }
    return {
        ok: true,
        pageCount: 1,
        ocrUsed: false,
        ocrPagesCount: 0,
        extractionMethod: 'PLAIN_TEXT',
        pages: [{ pageNumber: 1, text: plain, charCount: plain.length, method: 'PLAIN_TEXT' }],
        fullText: `[Page 1]\n${plain}`
    };
}

function renderPdfInNode(reportType, analysis = {}) {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ size: 'A4', margin: 45 });
            const chunks = [];
            doc.on('data', (c) => chunks.push(c));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            const headings = {
                AGREEMENT_ANALYSIS: 'BorrowBeacon — Loan Agreement Analysis Report',
                PRIVACY_ANALYSIS: 'BorrowBeacon — Privacy Policy Detective Report',
                EVIDENCE_REPORT: 'BorrowBeacon — Evidence Vault Summary & SHA-256 Manifest',
                THREAT_HISTORY_REPORT: 'BorrowBeacon — Personal Threat History Report',
                EMERGENCY_INCIDENT_REPORT: 'BorrowBeacon — Emergency Incident & Evidence Dossier',
                GRAPH_REPORT: 'BorrowBeacon — Loan App Relationship Graph Summary',
                AWARENESS_CERTIFICATE: 'BorrowBeacon — Digital Lending Safety Completion Certificate'
            };

            const safeLine = (v) => String(v === undefined || v === null ? '' : v).replace(/\u0000/g, '').trim();

            doc.font('Helvetica-Bold').fontSize(16).fillColor('#4c1d95').text(headings[reportType] || 'BorrowBeacon Safety Report');
            doc.moveDown(0.35);

            if (reportType === 'AWARENESS_CERTIFICATE') {
                const cert = analysis || {};
                doc.font('Helvetica').fontSize(9.5).fillColor('#4b5563')
                    .text(`Certificate ID: ${safeLine(cert.certificateCode || 'N/A')} | Issued: ${safeLine(cert.issuedAt || 'N/A')}`);
                doc.moveDown(0.8);
                doc.font('Helvetica').fontSize(11).fillColor('#111827')
                    .text(`This certifies that ${safeLine(cert.recipientName || 'Borrower')} has completed the BorrowBeacon Scam Awareness Training curriculum (${safeLine(cert.completedCount || 0)} verified modules, average quiz score ${safeLine(cert.averageScore || 0)}%).`);
                doc.moveDown(0.8);
                doc.font('Helvetica-Bold').fontSize(11).text('Completed Modules:');
                doc.moveDown(0.3);
                for (const m of (cert.modules || [])) {
                    doc.font('Helvetica').fontSize(9.5).fillColor('#1f2937')
                        .text(`• ${safeLine(m.title || m.moduleId)} [${safeLine(m.difficulty || 'STANDARD')}] — Score: ${safeLine(m.scorePct || 0)}% (${safeLine(m.completedAt).slice(0, 19)})`);
                }
                doc.moveDown(1);
                doc.font('Helvetica').fontSize(8.5).fillColor('#4b5563')
                    .text('Note: Educational completion certificate verifying completion of BorrowBeacon borrower safety training only.');
                doc.end();
                return;
            }

            if (['EVIDENCE_REPORT', 'THREAT_HISTORY_REPORT', 'EMERGENCY_INCIDENT_REPORT', 'GRAPH_REPORT'].includes(reportType)) {
                doc.font('Helvetica').fontSize(9.5).fillColor('#4b5563')
                    .text(`Report ID: ${safeLine(analysis.id || 'N/A')} | Generated: ${safeLine(analysis.generatedAt || new Date().toISOString())} | Scope: Authenticated User`);
                doc.moveDown(0.6);
                if (analysis.summary) {
                    doc.font('Helvetica').fontSize(10).fillColor('#111827').text(safeLine(analysis.summary));
                    doc.moveDown(0.5);
                }
                const rows = Array.isArray(analysis.summaryRows) ? analysis.summaryRows : [];
                if (rows.length > 0) {
                    doc.font('Helvetica-Bold').fontSize(11).fillColor('#3b0764').text('Summary Details');
                    doc.moveDown(0.25);
                    for (const row of rows.slice(1)) {
                        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1f2937').text(`${safeLine(row[0])}: `, { continued: true });
                        doc.font('Helvetica').text(safeLine(row[1]));
                    }
                    doc.moveDown(0.6);
                }
                for (const sec of (analysis.sections || [])) {
                    doc.font('Helvetica-Bold').fontSize(11).fillColor('#3b0764').text(safeLine(sec.heading || 'Details'));
                    doc.moveDown(0.2);
                    for (const item of (sec.items || [])) {
                        doc.font('Helvetica').fontSize(9.2).fillColor('#1f2937').text(`• ${safeLine(item)}`);
                    }
                    doc.moveDown(0.5);
                }
                doc.moveDown(0.5);
                doc.font('Helvetica').fontSize(8.5).fillColor('#4b5563')
                    .text('Notice: Timestamps and SHA-256 hashes reflect upload-time server records supporting cybercrime/RBI complaints (1930, cybercrime.gov.in, cms.rbi.org.in). Not a standalone statutory forensic certificate under Section 63 BSA / Section 65B Evidence Act.');
                doc.end();
                return;
            }

            // AGREEMENT_ANALYSIS or PRIVACY_ANALYSIS
            doc.font('Helvetica').fontSize(9.5).fillColor('#4b5563')
                .text(`Report ID: ${safeLine(analysis.id || 'N/A')} | Title: ${safeLine(analysis.title || 'Document')} | Risk Score: ${safeLine(analysis.overallRiskScore ?? 'N/A')}/100 (${safeLine(analysis.riskBand || 'N/A')})`);
            doc.moveDown(0.7);

            doc.font('Helvetica-Bold').fontSize(11).fillColor('#3b0764').text('Key Extracted Details');
            doc.moveDown(0.25);
            if (reportType === 'AGREEMENT_ANALYSIS') {
                const fin = analysis.financialSummary || {};
                const pairs = [
                    ['Lender Name', fin.lenderName || 'Not explicitly stated'],
                    ['Borrower Name', fin.borrowerName || 'Not explicitly stated'],
                    ['Principal Amount', fin.principalDisplay || 'Not disclosed'],
                    ['Nominal Interest Rate', fin.interestRateDisplay || 'Not disclosed'],
                    ['APR', fin.aprDisplay || 'Missing / Not disclosed'],
                    ['Processing Fees', fin.processingFeeDisplay || 'Not explicitly specified'],
                    ['Penal / Late Charges', fin.penalChargesDisplay || 'Not explicitly specified'],
                    ['Prepayment / Foreclosure', fin.foreclosureDisplay || 'Not disclosed'],
                    ['Repayment Schedule', fin.repaymentScheduleDisplay || 'Not clearly stated'],
                    ['Cooling-Off Period', fin.coolingOffDisplay || 'Missing / Not disclosed'],
                    ['Grievance Officer', fin.grievanceDisplay || 'Missing / Not disclosed']
                ];
                for (const [k, v] of pairs) {
                    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1f2937').text(`${k}: `, { continued: true });
                    doc.font('Helvetica').text(safeLine(v));
                }
            } else {
                const disc = analysis.disclosures || {};
                const pairs = [
                    ['Source Type', analysis.sourceType || 'TEXT'],
                    ['Source / App', analysis.sourceUrl || analysis.appName || analysis.title || 'Submitted Policy'],
                    ['Personal Data Collection', disc.personalDataStatus || 'Review findings'],
                    ['Sensitive Device Resources', disc.devicePermissionsStatus || 'Review findings'],
                    ['Third-Party Sharing', disc.thirdPartySharingStatus || 'Review findings'],
                    ['Retention & Deletion', disc.retentionDeletionStatus || 'Review findings'],
                    ['Consent Withdrawal', disc.consentWithdrawalStatus || 'Review findings']
                ];
                for (const [k, v] of pairs) {
                    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#1f2937').text(`${k}: `, { continued: true });
                    doc.font('Helvetica').text(safeLine(v));
                }
            }

            doc.moveDown(0.7);
            const findings = analysis.findings || [];
            doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#3b0764').text(`Evidence-Backed Findings (${findings.length})`);
            doc.moveDown(0.3);
            findings.forEach((f, idx) => {
                doc.font('Helvetica-Bold').fontSize(9.8).fillColor('#111827')
                    .text(`${idx + 1}. [${safeLine(f.severity || 'INFO')}] ${safeLine(f.title || f.category)}`);
                if (f.explanation) {
                    doc.font('Helvetica').fontSize(9.2).fillColor('#1f2937').text(safeLine(f.explanation));
                }
                const excerpt = f.supportingText || f.supportingQuote;
                if (excerpt) {
                    doc.font('Helvetica-Oblique').fontSize(8.5).fillColor('#374151').text(`Evidence: "${safeLine(excerpt).slice(0, 420)}"`);
                }
                if (f.recommendedAction) {
                    doc.font('Helvetica').fontSize(9).fillColor('#111827').text(`Next Action: ${safeLine(f.recommendedAction)}`);
                }
                doc.moveDown(0.35);
            });

            if (Array.isArray(analysis.uncertaintyNotes) && analysis.uncertaintyNotes.length > 0) {
                doc.font('Helvetica-Bold').fontSize(11).fillColor('#3b0764').text('Unknowns & Limitations');
                doc.moveDown(0.2);
                for (const u of analysis.uncertaintyNotes) {
                    doc.font('Helvetica').fontSize(9).fillColor('#1f2937').text(`• ${safeLine(u)}`);
                }
                doc.moveDown(0.4);
            }

            doc.font('Helvetica').fontSize(8.3).fillColor('#4b5563')
                .text('Disclaimer: Automated disclosure review grounded strictly in provided text/metadata and RBI Digital Lending Directions. Not legal or financial advice.');
            doc.end();
        } catch (err) {
            reject(err);
        }
    });
}

module.exports = {
    extractDocumentInNode,
    renderPdfInNode
};

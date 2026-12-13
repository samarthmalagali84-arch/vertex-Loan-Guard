"""
BorrowBeacon AI Expansion — Shared Document Ingestion, OCR & PDF Report Generator

Commands (JSON on stdin -> JSON on stdout):
  extract     -> Extracts text with page boundaries from Digital PDF, Scanned PDF (via RapidOCR),
                 Images (PNG/JPG/WebP via RapidOCR), DOCX, or plain text.
  render_pdf  -> Generates downloadable Audit Report PDF via ReportLab.
"""

import hashlib
import io
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

import fitz  # PyMuPDF
from PIL import Image
from docx import Document as DocxDocument
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

_OCR_ENGINE = None


def get_ocr_engine():
    global _OCR_ENGINE
    if _OCR_ENGINE is None:
        from rapidocr_onnxruntime import RapidOCR
        _OCR_ENGINE = RapidOCR()
    return _OCR_ENGINE


def ocr_image_bytes(img_bytes: bytes) -> str:
    engine = get_ocr_engine()
    res, _ = engine(img_bytes)
    if not res:
        return ""
    lines = []
    for item in res:
        # RapidOCR returns [box, text, confidence]
        if isinstance(item, (list, tuple)) and len(item) >= 2 and str(item[1]).strip():
            lines.append(str(item[1]).strip())
    return "\n".join(lines).strip()


def extract_pdf(file_path: Path) -> Dict[str, Any]:
    doc = fitz.open(str(file_path))
    if doc.is_encrypted and not doc.authenticate(""):
        doc.close()
        return {"ok": False, "code": "ENCRYPTED_PDF", "message": "PDF is password-protected or encrypted."}

    page_count = len(doc)
    if page_count == 0:
        doc.close()
        return {"ok": False, "code": "EMPTY_PDF", "message": "Uploaded PDF contains 0 pages."}

    max_ocr_pages = min(page_count, 20)
    pages: List[Dict[str, Any]] = []
    ocr_pages = 0
    digital_pages = 0

    for idx in range(page_count):
        page = doc[idx]
        text = (page.get_text("text") or "").strip()
        method = "DIGITAL_PDF"
        # Trigger offline OCR if digital text is sparse (< 40 chars) on scanned pages
        if len(text) < 40 and idx < max_ocr_pages:
            try:
                pix = page.get_pixmap(dpi=200, alpha=False)
                ocr_txt = ocr_image_bytes(pix.tobytes("png"))
                if len(ocr_txt) > len(text):
                    text = ocr_txt
                    method = "OCR_RENDERED_PDF"
                    ocr_pages += 1
                elif text:
                    digital_pages += 1
            except Exception:
                if text:
                    digital_pages += 1
        elif text:
            digital_pages += 1

        pages.append({
            "pageNumber": idx + 1,
            "text": text,
            "charCount": len(text),
            "method": method,
        })

    doc.close()
    full_text = "\n\n".join(f"[Page {p['pageNumber']}]\n{p['text']}" for p in pages if p["text"]).strip()
    if len(full_text) < 15:
        return {
            "ok": False,
            "code": "NO_READABLE_TEXT",
            "message": "Could not extract readable text from this PDF via digital extraction or OCR.",
            "pageCount": page_count,
        }

    overall_method = (
        "HYBRID_PDF_AND_OCR"
        if ocr_pages > 0 and digital_pages > 0
        else ("OCR_RENDERED_PDF" if ocr_pages > 0 else "DIGITAL_PDF")
    )
    return {
        "ok": True,
        "pageCount": page_count,
        "ocrUsed": ocr_pages > 0,
        "ocrPagesCount": ocr_pages,
        "extractionMethod": overall_method,
        "pages": pages,
        "fullText": full_text,
    }


def extract_image(file_path: Path) -> Dict[str, Any]:
    raw = file_path.read_bytes()
    # Validate readable image via PIL before OCR
    with Image.open(io.BytesIO(raw)) as img:
        img.verify()
    text = ocr_image_bytes(raw)
    if len(text) < 10:
        return {
            "ok": False,
            "code": "NO_READABLE_TEXT",
            "message": "OCR did not detect readable document text in this image. Try uploading a sharper, well-lit scan.",
        }
    pages = [{"pageNumber": 1, "text": text, "charCount": len(text), "method": "OCR_IMAGE"}]
    return {
        "ok": True,
        "pageCount": 1,
        "ocrUsed": True,
        "ocrPagesCount": 1,
        "extractionMethod": "OCR_IMAGE",
        "pages": pages,
        "fullText": f"[Page 1]\n{text}",
    }


def extract_docx(file_path: Path) -> Dict[str, Any]:
    doc = DocxDocument(str(file_path))
    parts = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    for tbl in doc.tables:
        for row in tbl.rows:
            cells = [c.text.strip() for c in row.cells if c.text and c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    full_text = "\n".join(parts).strip()
    if len(full_text) < 15:
        return {"ok": False, "code": "NO_READABLE_TEXT", "message": "DOCX document contains no readable text."}
    pages = [{"pageNumber": 1, "text": full_text, "charCount": len(full_text), "method": "DOCX"}]
    return {
        "ok": True,
        "pageCount": 1,
        "ocrUsed": False,
        "ocrPagesCount": 0,
        "extractionMethod": "DOCX",
        "pages": pages,
        "fullText": f"[Page 1]\n{full_text}",
    }


def handle_extract(payload: Dict[str, Any]) -> Dict[str, Any]:
    file_path = Path(payload.get("filePath", ""))
    mime_type = str(payload.get("mimeType", "")).lower()
    if not file_path.exists() or not file_path.is_file():
        return {"ok": False, "code": "FILE_NOT_FOUND", "message": "Uploaded document could not be located on server."}

    raw = file_path.read_bytes()
    sha256 = hashlib.sha256(raw).hexdigest()

    try:
        if mime_type == "application/pdf" or file_path.suffix.lower() == ".pdf":
            res = extract_pdf(file_path)
        elif mime_type.startswith("image/") or file_path.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
            res = extract_image(file_path)
        elif "wordprocessingml" in mime_type or file_path.suffix.lower() == ".docx":
            res = extract_docx(file_path)
        else:
            text = raw.decode("utf-8", errors="replace").strip()
            if len(text) < 15:
                return {"ok": False, "code": "NO_READABLE_TEXT", "message": "Text file contains insufficient readable text."}
            res = {
                "ok": True,
                "pageCount": 1,
                "ocrUsed": False,
                "ocrPagesCount": 0,
                "extractionMethod": "PLAIN_TEXT",
                "pages": [{"pageNumber": 1, "text": text, "charCount": len(text), "method": "PLAIN_TEXT"}],
                "fullText": f"[Page 1]\n{text}",
            }
        res["sha256"] = sha256
        res["fileSize"] = len(raw)
        return res
    except Exception as exc:
        return {"ok": False, "code": "CORRUPT_OR_MALFORMED_FILE", "message": f"Unable to parse document cleanly: {exc}"}


def esc_xml(text: Any) -> str:
    s = str(text if text is not None else "")
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def handle_render_pdf(payload: Dict[str, Any]) -> Dict[str, Any]:
    out_path = Path(payload.get("outputPath", ""))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    report_type = payload.get("reportType", "AGREEMENT_ANALYSIS")
    analysis = payload.get("analysis", {})

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BBTitle", parent=styles["Heading1"], fontSize=16, textColor=colors.HexColor("#4c1d95"), spaceAfter=6
    )
    sub_style = ParagraphStyle(
        "BBSub", parent=styles["Normal"], fontSize=9.5, textColor=colors.HexColor("#4b5563"), spaceAfter=10
    )
    h2_style = ParagraphStyle(
        "BBH2", parent=styles["Heading2"], fontSize=12, textColor=colors.HexColor("#1f2937"), spaceBefore=10, spaceAfter=5
    )
    body_style = ParagraphStyle("BBBody", parent=styles["Normal"], fontSize=9.5, leading=13, spaceAfter=4)
    quote_style = ParagraphStyle(
        "BBQuote", parent=styles["Normal"], fontSize=8.5, leading=11.5, textColor=colors.HexColor("#374151"), leftIndent=8
    )

    story = []
    heading_map = {
        "AGREEMENT_ANALYSIS": "BorrowBeacon — Loan Agreement Analysis Report",
        "PRIVACY_ANALYSIS": "BorrowBeacon — Privacy Policy Detective Report",
        "EVIDENCE_REPORT": "BorrowBeacon — Evidence Vault Summary & SHA-256 Manifest",
        "THREAT_HISTORY_REPORT": "BorrowBeacon — Personal Threat History Report",
        "EMERGENCY_INCIDENT_REPORT": "BorrowBeacon — Emergency Incident & Evidence Dossier",
        "GRAPH_REPORT": "BorrowBeacon — Loan App Relationship Graph Summary",
        "AWARENESS_CERTIFICATE": "BorrowBeacon — Digital Lending Safety Completion Certificate",
    }
    heading = heading_map.get(report_type, "BorrowBeacon — Safety & Threat Intelligence Report")
    story.append(Paragraph(esc_xml(heading), title_style))

    if report_type == "AWARENESS_CERTIFICATE":
        cert = analysis or {}
        story.append(Paragraph(f"Certificate ID: {esc_xml(cert.get('certificateCode', 'N/A'))} | Issued: {esc_xml(cert.get('issuedAt', 'N/A'))}", sub_style))
        story.append(Spacer(1, 8))
        story.append(Paragraph(f"This certifies that <b>{esc_xml(cert.get('recipientName', 'Borrower'))}</b> has completed the BorrowBeacon Scam Awareness Training curriculum ({esc_xml(cert.get('completedCount', 0))} verified modules with average quiz score {esc_xml(cert.get('averageScore', 0))}%).", body_style))
        story.append(Spacer(1, 8))
        rows = [["Module Completed", "Difficulty", "Best Score", "Completed On"]]
        for m in (cert.get("modules") or []):
            rows.append([
                str(m.get("title") or m.get("moduleId") or ""),
                str(m.get("difficulty") or "STANDARD"),
                f"{m.get('scorePct', 0)}%",
                str(m.get("completedAt") or "")[:19],
            ])
        tbl = Table(rows, colWidths=[75 * mm, 32 * mm, 28 * mm, 41 * mm])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ede9fe")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#3b0764")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
        ]))
        story.append(tbl)
        story.append(Spacer(1, 10))
        story.append(Paragraph("Note: This educational completion certificate verifies completion of BorrowBeacon's borrower safety training curriculum only and is not a government or regulatory accreditation.", sub_style))
        doc.build(story)
        return {"ok": True, "outputPath": str(out_path), "fileSize": out_path.stat().st_size}

    if report_type in ("EVIDENCE_REPORT", "THREAT_HISTORY_REPORT", "EMERGENCY_INCIDENT_REPORT", "GRAPH_REPORT"):
        meta_line = (
            f"Report ID: {esc_xml(analysis.get('id', 'N/A'))} | "
            f"Generated: {esc_xml(analysis.get('generatedAt', 'N/A'))} | "
            f"Scope: Authenticated User Account"
        )
        story.append(Paragraph(meta_line, sub_style))
        if analysis.get("summary"):
            story.append(Paragraph(esc_xml(analysis["summary"]), body_style))
        rows = analysis.get("summaryRows") or [["Field", "Details"]]
        if len(rows) > 1:
            tbl = Table([[esc_xml(c) for c in r] for r in rows], colWidths=[56 * mm, 120 * mm])
            tbl.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ede9fe")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#3b0764")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(tbl)
            story.append(Spacer(1, 8))

        sections = analysis.get("sections") or []
        for sec in sections:
            story.append(Paragraph(esc_xml(sec.get("heading", "Details")), h2_style))
            for item in (sec.get("items") or []):
                story.append(Paragraph(f"• {esc_xml(item)}", body_style))
            story.append(Spacer(1, 4))

        story.append(Spacer(1, 8))
        story.append(Paragraph(
            "<b>Notice:</b> Timestamps and SHA-256 checksums reflect server-recorded upload hashes at submission time and support cybercrime/RBI complaints (1930, cybercrime.gov.in, cms.rbi.org.in). This report is not a statutory forensic certificate under Section 63 BSA / Section 65B Evidence Act unless separately notarized.",
            sub_style,
        ))
        doc.build(story)
        return {"ok": True, "outputPath": str(out_path), "fileSize": out_path.stat().st_size}

    meta_line = (
        f"Report ID: {esc_xml(analysis.get('id', 'N/A'))} | "
        f"Title: {esc_xml(analysis.get('title', 'Document'))} | "
        f"Risk Score: {esc_xml(analysis.get('overallRiskScore', 'N/A'))}/100 ({esc_xml(analysis.get('riskBand', 'N/A'))})"
    )
    story.append(Paragraph(meta_line, sub_style))

    # Summary Table
    rows = [["Metric / Field", "Extracted / Observed Value"]]
    if report_type == "AGREEMENT_ANALYSIS":
        fin = analysis.get("financialSummary") or {}
        rows.extend([
            ["Lender Name", str(fin.get("lenderName") or "Not explicitly stated")],
            ["Borrower Name", str(fin.get("borrowerName") or "Not explicitly stated")],
            ["Principal Amount", str(fin.get("principalDisplay") or "Not disclosed")],
            ["Nominal Interest Rate", str(fin.get("interestRateDisplay") or "Not disclosed")],
            ["Annual Percentage Rate (APR)", str(fin.get("aprDisplay") or "Missing / Not disclosed")],
            ["Processing Fees", str(fin.get("processingFeeDisplay") or "Not explicitly specified")],
            ["Penal / Late Charges", str(fin.get("penalChargesDisplay") or "Not explicitly specified")],
            ["Prepayment / Foreclosure", str(fin.get("foreclosureDisplay") or "Not disclosed")],
            ["Repayment Schedule", str(fin.get("repaymentScheduleDisplay") or "Not clearly stated")],
            ["Cooling-Off / Look-up Period", str(fin.get("coolingOffDisplay") or "Missing / Not disclosed")],
            ["Grievance Redressal Officer", str(fin.get("grievanceDisplay") or "Missing / Not disclosed")],
        ])
    else:
        disc = analysis.get("disclosures") or {}
        rows.extend([
            ["Source Type", str(analysis.get("sourceType") or "TEXT")],
            ["Source URL / Filename", str(analysis.get("sourceUrl") or analysis.get("title") or "Submitted text")],
            ["App / Package", str(analysis.get("appName") or analysis.get("packageName") or "Not specified")],
            ["Personal Data Collection", str(disc.get("personalDataStatus") or "Review findings")],
            ["Sensitive Device Resources", str(disc.get("devicePermissionsStatus") or "Review findings")],
            ["Third-Party Data Sharing", str(disc.get("thirdPartySharingStatus") or "Review findings")],
            ["Data Retention & Deletion", str(disc.get("retentionDeletionStatus") or "Review findings")],
            ["Consent Withdrawal", str(disc.get("consentWithdrawalStatus") or "Review findings")],
        ])

    tbl = Table(rows, colWidths=[58 * mm, 118 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ede9fe")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#3b0764")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 8))

    findings = analysis.get("findings") or []
    story.append(Paragraph(f"Evidence-Backed Findings ({len(findings)})", h2_style))
    for idx, f in enumerate(findings, start=1):
        title = f.get("title") or f.get("category") or f"Finding {idx}"
        sev = f.get("severity") or "INFO"
        story.append(Paragraph(f"<b>{idx}. [{esc_xml(sev)}] {esc_xml(title)}</b>", body_style))
        if f.get("explanation"):
            story.append(Paragraph(esc_xml(f["explanation"]), body_style))
        cite_bits = []
        if f.get("pageNumber"):
            cite_bits.append(f"Page {f['pageNumber']}")
        if f.get("clauseReference") or f.get("sectionReference"):
            cite_bits.append(str(f.get("clauseReference") or f.get("sectionReference")))
        if f.get("regulatoryReference"):
            cite_bits.append(f"Ref: {f['regulatoryReference']}")
        if f.get("confidence"):
            cite_bits.append(f"Confidence: {f['confidence']}")
        if cite_bits:
            story.append(Paragraph(f"<i>{' | '.join(esc_xml(b) for b in cite_bits)}</i>", quote_style))
        excerpt = f.get("supportingText") or f.get("supportingQuote")
        if excerpt:
            story.append(Paragraph(f"Evidence: \"{esc_xml(excerpt[:450])}\"", quote_style))
        if f.get("recommendedAction"):
            story.append(Paragraph(f"Next Action: {esc_xml(f['recommendedAction'])}", body_style))
        story.append(Spacer(1, 4))

    uncertainties = analysis.get("uncertaintyNotes") or []
    if uncertainties:
        story.append(Paragraph("Unknowns, Limitations & Verification Notice", h2_style))
        for u in uncertainties:
            story.append(Paragraph(f"• {esc_xml(u)}", body_style))

    story.append(Spacer(1, 8))
    story.append(Paragraph(
        "<b>Disclaimer:</b> This report is an automated safety and disclosure review grounded strictly in the provided text/metadata and RBI Digital Lending Directions. It is NOT a substitute for qualified legal or financial advice.",
        sub_style,
    ))

    doc.build(story)
    return {"ok": True, "outputPath": str(out_path), "fileSize": out_path.stat().st_size}


def main():
    raw_in = sys.stdin.read()
    try:
        payload = json.loads(raw_in)
    except Exception as exc:
        print(json.dumps({"ok": False, "code": "INVALID_INPUT", "message": str(exc)}))
        return
    action = payload.get("action")
    if action == "extract":
        out = handle_extract(payload)
    elif action == "render_pdf":
        out = handle_render_pdf(payload)
    else:
        out = {"ok": False, "code": "UNKNOWN_ACTION", "message": f"Unsupported action: {action}"}
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()

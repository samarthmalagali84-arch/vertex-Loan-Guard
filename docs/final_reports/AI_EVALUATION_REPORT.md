# AI Evaluation & Retrieval Report

## 1. PrivacyQA Chunk Retrieval Benchmark (`scripts/evaluate_phase1_rag_and_privacyqa.py`)
Measured on MIT-licensed `PrivacyQA_EMNLP` (`policy_test_data.csv`) without training on test queries:
- **Baseline Lexical Overlap (120 valid queries slice):**
  - `Recall@5`: `0.5667`
  - `MRR`: `0.3734`
- **Upgraded BM25 (`k1=1.5, b=0.75`) + Light Stemming + General Privacy Domain Synonyms (`retrieveRelevantChunksBM25`):**
  - **120-query baseline slice:** `Recall@5 = 0.5750` (+0.0083), `MRR = 0.4148` (+0.0414 / +11.1% relative improvement)
  - **Full 366 valid test queries:** `Recall@5 = 0.6366`, `MRR = 0.4632`

## 2. Agreement Analyzer & Privacy Detective Deterministic + OCR Evaluations
- **Agreement Evaluation Set (`phase1_security_and_eval.test.js`):** `6/6` scenarios passing (Compliant RBI KFS, Missing APR/Cooling-off trap, Compounded penalty + unilateral terms, Third-party LSP payment + contact harassment, Scanned Image-only PDF via RapidOCR, Untrusted Prompt Injection defense).
- **Phase 1 Improvements (`ai_expansion_complete.test.js`):**
  - Verified `"Principal Amount: Rs 25,000"` extracts numeric `25000` cleanly.
  - Verified flat-rate disclosure triggers `FIN-FLAT-VS-REDUCING` warning explaining reducing-balance APR impact.
  - Verified e-NACH / auto-debit dishonour language triggers `FIN-NACH-MANDATE-CHARGES`.
- **Privacy Evaluation Set (`phase1_security_and_eval.test.js`):** `5/5` scenarios passing (Minimal RBI 2025 policy, Invasive Contacts/SMS harvesting, Contradictory claims + Ad SDK tracking, Manifest vs Policy permission discrepancy, PrivacyQA-style biometric/tracking check).

## 3. Gemini Provider Health Verification
- Live `GET /api/health?verify=1` and direct Express `http://127.0.0.1:3050/api/health`:
  - `aiConfigured: true`, `aiAuthenticated: true`, `aiAuthStatus: "authenticated"`
  - Status message observed: `"Gemini authentication succeeded (50 models accessible)."`

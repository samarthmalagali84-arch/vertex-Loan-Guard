# Security Audit Report (AI Expansion Modules 1–8)

## Key Security Controls Verified
1. **Strict Account Isolation & Ownership Checks (`HTTP 401` / `HTTP 403`)**
   - Protected routes (`/api/evidence/*`, `/api/threat-history/*`, `/api/scam-watch/watchlist/*`, `/api/scam-watch/subscriptions`, `/api/emergency/incidents/*`, `/api/awareness/quiz/*`, `/api/awareness/certificate/*`, `/api/agreements/*`, `/api/privacy/*`) require JWT auth (`requireAuth`) and enforce `row.user_id === req.user.id`.
   - Verified via integration tests (`ai_expansion_complete.test.js` & `phase1_security_and_eval.test.js`): User B attempting to read, download, attach, verify, update status, or delete User A records receives `HTTP 403`, and every violation attempt is written to `security_audit_logs`.
   - `entity_graph_edges` filters strictly on `(user_id IS NULL OR user_id = ?)` so private edges (`user_id != NULL`) are never exposed to anonymous or other users.

2. **Private File Storage & Magic-Byte Upload Validation (`sharedDocumentService.js`)**
   - All authenticated binary files are stored under `<repo>/storage/private_docs/<safeUserId>/` using generated IDs—NEVER inside `public/`.
   - Magic-byte inspection (`inspectMagicSignature`) validates file headers (`%PDF-`, PNG, JPEG, WEBP, DOCX ZIP vs APK ZIP inside Vault only, WAV/MP3/OGG/FLAC/M4A audio inside Vault only) and rejects MZ/ELF executables (`HTTP 400`) even when renamed with `.pdf`.
   - Vault file downloads force `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox`, and `Content-Disposition: attachment` for APK uploads so no uploaded file can execute in browser/server contexts.

3. **SSRF, Path Traversal & Prompt-Injection Hardening**
   - `ssrfSafeFetcher.js` blocks `localhost`, `127.0.0.1`, RFC1918 private ranges, and cloud metadata endpoints (`169.254.169.254`).
   - `wrapUntrustedContent` isolates uploaded/fetched policy and loan text passed to Gemini and verifies returned quotes against document pages (`verifyQuoteAnchored`) while sanitizing regulatory citations (`sanitizeRegulatoryReference`).

4. **Anti-Deception & Honesty Controls**
   - Certificates (`awareness_certificates`) cannot be claimed via API spoofing before passing all 6 modules at >= 70% (`HTTP 400`).
   - Quiz answers (`correctIndex`) are stripped from `GET /api/awareness/curriculum`.
   - Evidence Vault reports explicitly state that upload checksums/timestamps are server upload records and not standalone statutory forensic certificates.

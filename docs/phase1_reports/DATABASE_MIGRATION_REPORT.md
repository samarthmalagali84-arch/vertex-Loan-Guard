# BorrowBeacon Phase 1 — Database Migration & Integrity Report

**Canonical Database:** [loanguard.db](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/data/loanguard.db) (`LOCAL_SQLITE_DEV`)  
**Migration Script:** [003_ai_expansion_phase1.js](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/backend/database/migrations/003_ai_expansion_phase1.js) (registered in [migrator.js](file:///c:/Users/Samarthsm/OneDrive/Documents/Desktop/LoanGuard-AI/backend/database/migrator.js))

## 1. Pre-Migration Backup Verification
- Backup verified prior to applying migration `003`:
  `C:\Users\Samarthsm\.gemini\antigravity\brain\a6c55b21-ba90-4b2b-a918-60a20e1a1044\scratch\db_backups\loanguard_20261213_195712.db`
- Backup SHA-256: `87193e848e2455bd1d51846e24016b89ec63170a949140caa4ecb5ea37224684`
- Backup `PRAGMA integrity_check`: `[('ok',)]`

## 2. Additive Tables Added (`003_ai_expansion_phase1`)
Zero existing tables, columns, or records were altered or dropped. Five new dual-dialect (`SQLite` & `PostgreSQL`) tables were created:
1. `user_documents` — Shared private document vault metadata, SHA-256 digest, extraction/OCR flags, retention expiry, and soft/physical deletion timestamp (shared across Agreement Analyzer, Privacy Detective, and future Evidence Vault).
2. `agreement_analyses` — Persisted Module 1 extracted financial terms, clause matrix JSON, cited findings, RBI comparison, AI provider metadata, and timestamps indexed by `user_id`.
3. `privacy_analyses` — Persisted Module 2 disclosures, permission comparison JSON, findings, and timestamps indexed by `user_id` and `package_name`.
4. `security_audit_logs` — Shared immutable security event ledger (`UPLOAD_DOCUMENT`, `ANALYZE_AGREEMENT`, `ANALYZE_PRIVACY`, `DOWNLOAD_REPORT_PDF`, `DOWNLOAD_DOCUMENT`, `DELETE_ANALYSIS`, `DELETE_DOCUMENT`, `ACCESS_DENIED`).
5. `platform_usage_quotas` — Shared per-user daily quota enforcement table.

## 3. Post-Migration & Post-Test Verification
- Applied migrations recorded in `schema_migrations`: `('001', 'initial_schema')`, `('002', 'sync_legacy_and_columns')`, `('003', 'ai_expansion_phase1')`.
- Total tables: `43` (up from `38`).
- Post-test `PRAGMA integrity_check`: `[('ok',)]`.
- Canonical DB size & digest after Phase 1 verification (`9,781,248` bytes, SHA-256 `13f5cafdf489f91bd492539f6d131c72ecf95a68fda1b0b0dd8ad4fa446c3619`); existing users (`10`) and prior scans preserved intact.

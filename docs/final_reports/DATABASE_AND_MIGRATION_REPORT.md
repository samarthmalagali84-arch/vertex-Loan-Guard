# Database & Migration Report

## Canonical Database State (`data/loanguard.db`)
- **Pre-Expansion Verified Backup:** `C:\Users\Samarthsm\.gemini\antigravity\brain\a6c55b21-ba90-4b2b-a918-60a20e1a1044\scratch\db_backups\loanguard_pre_expansion_20261213_213548.db` (`9,781,248` bytes, `SHA-256: 79b4c82896ea1840bd1889976fd3760e0fd07c5ae30382471d65a00b39b65811`, `PRAGMA integrity_check: [('ok',)]`).
- **Final Canonical Verification:**
  - `PRAGMA integrity_check`: `[ { integrity_check: 'ok' } ]`
  - Total Tables: `52`
  - Existing records preserved: `10 users`, `10 student_loan_applications`, `4 personal_loan_applications`, `446 scans` (no deletions or resets).

## Additive Migrations Registered
1. `001_initial_schema.js` — Base schema
2. `002_sync_legacy_and_columns.js` — Legacy compatibility sync
3. `003_ai_expansion_phase1.js` — Added `user_documents`, `agreement_analyses`, `privacy_analyses`, `security_audit_logs`, `platform_usage_quotas`
4. `004_ai_expansion_complete.js` — Added 9 additive, indexed tables for Features 3–8:
   - `evidence_vault_items` (indexed by `user_id`, `(user_id, sha256_hash)`, `incident_id`, `linked_scan_id`)
   - `threat_incident_states` (indexed by `user_id`)
   - `scam_watch_subscriptions` (indexed by `user_id`)
   - `scam_watch_watchlist` (indexed by `user_id`)
   - `scam_watch_feed_items` (indexed by `category`, `published_at`)
   - `entity_graph_edges` (indexed by `(source_type, source_key)`, `(target_type, target_key)`, `user_id`)
   - `emergency_incidents` (indexed by `user_id`, `created_at`)
   - `awareness_quiz_attempts` (indexed by `user_id`, `(user_id, module_slug)`)
   - `awareness_certificates` (indexed by `user_id`, unique `certificate_code`)

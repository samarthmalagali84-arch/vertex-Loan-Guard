/**
 * Migration 004: BorrowBeacon Complete AI Expansion Schema (Features 3–8)
 *
 * Strictly additive & idempotent across SQLite and PostgreSQL.
 * Preserves all existing users, scans, evidence, and Phase 1 records.
 */

async function up(tx) {
    await tx.exec(`
        -- Feature 3: Evidence Vault
        CREATE TABLE IF NOT EXISTS evidence_vault_items (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            document_id TEXT,
            incident_id TEXT,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            evidence_type TEXT NOT NULL,
            source_module TEXT,
            linked_scan_id TEXT,
            sha256_hash TEXT NOT NULL,
            is_duplicate_of TEXT,
            integrity_status TEXT DEFAULT 'VERIFIED_AT_UPLOAD',
            last_verified_at TEXT,
            original_filename TEXT,
            mime_type TEXT,
            file_size INTEGER DEFAULT 0,
            content_excerpt TEXT,
            user_notes TEXT,
            tags_json TEXT,
            metadata_json TEXT,
            deleted_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_evd_user ON evidence_vault_items(user_id);
        CREATE INDEX IF NOT EXISTS idx_evd_hash ON evidence_vault_items(user_id, sha256_hash);
        CREATE INDEX IF NOT EXISTS idx_evd_incident ON evidence_vault_items(incident_id);
        CREATE INDEX IF NOT EXISTS idx_evd_scan ON evidence_vault_items(linked_scan_id);

        -- Feature 4: Personal Threat History state overlay (non-duplicating)
        CREATE TABLE IF NOT EXISTS threat_incident_states (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            item_id TEXT NOT NULL,
            item_type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'OPEN',
            user_notes TEXT,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_tis_user ON threat_incident_states(user_id);

        -- Feature 5: Scam Watch Watchlist, Subscriptions & Feed Cache
        CREATE TABLE IF NOT EXISTS scam_watch_subscriptions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            category TEXT NOT NULL,
            channel_preference TEXT DEFAULT 'IN_APP',
            enabled INTEGER DEFAULT 1,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sw_sub_user ON scam_watch_subscriptions(user_id);

        CREATE TABLE IF NOT EXISTS scam_watch_watchlist (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_value TEXT NOT NULL,
            notes TEXT,
            last_checked_at TEXT,
            latest_status TEXT,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sw_watch_user ON scam_watch_watchlist(user_id);

        CREATE TABLE IF NOT EXISTS scam_watch_feed_items (
            id TEXT PRIMARY KEY,
            source_name TEXT NOT NULL,
            source_url TEXT,
            source_reliability TEXT NOT NULL,
            confidence_level TEXT NOT NULL,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            entity_identifier TEXT,
            published_at TEXT NOT NULL,
            last_verified_at TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sw_feed_cat ON scam_watch_feed_items(category);
        CREATE INDEX IF NOT EXISTS idx_sw_feed_pub ON scam_watch_feed_items(published_at);

        -- Feature 6: Relationship Graph Evidence-Backed Edges
        CREATE TABLE IF NOT EXISTS entity_graph_edges (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            source_type TEXT NOT NULL,
            source_key TEXT NOT NULL,
            source_label TEXT NOT NULL,
            relationship TEXT NOT NULL,
            target_type TEXT NOT NULL,
            target_key TEXT NOT NULL,
            target_label TEXT NOT NULL,
            attribution_mode TEXT NOT NULL,
            confidence REAL DEFAULT 0.75,
            evidence_ref TEXT NOT NULL,
            observed_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_graph_src ON entity_graph_edges(source_type, source_key);
        CREATE INDEX IF NOT EXISTS idx_graph_tgt ON entity_graph_edges(target_type, target_key);
        CREATE INDEX IF NOT EXISTS idx_graph_user ON entity_graph_edges(user_id);

        -- Feature 7: Emergency Assistant Incidents
        CREATE TABLE IF NOT EXISTS emergency_incidents (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            incident_type TEXT NOT NULL,
            physical_danger INTEGER DEFAULT 0,
            title TEXT NOT NULL,
            narrative TEXT,
            suspected_entity TEXT,
            suspected_phone TEXT,
            suspected_url TEXT,
            amount_lost REAL DEFAULT 0,
            checklist_progress_json TEXT,
            attached_evidence_ids_json TEXT,
            status TEXT DEFAULT 'OPEN',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_emg_user ON emergency_incidents(user_id);
        CREATE INDEX IF NOT EXISTS idx_emg_created ON emergency_incidents(created_at);

        -- Feature 8: Scam Awareness Training Quiz Attempts & Certificates
        CREATE TABLE IF NOT EXISTS awareness_quiz_attempts (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            module_slug TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            score INTEGER NOT NULL,
            total_questions INTEGER NOT NULL,
            accuracy_pct REAL NOT NULL,
            passed INTEGER DEFAULT 0,
            wrong_topics_json TEXT,
            answers_json TEXT,
            completed_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_awa_user ON awareness_quiz_attempts(user_id);
        CREATE INDEX IF NOT EXISTS idx_awa_mod ON awareness_quiz_attempts(user_id, module_slug);

        CREATE TABLE IF NOT EXISTS awareness_certificates (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            certificate_code TEXT UNIQUE NOT NULL,
            holder_name TEXT NOT NULL,
            modules_completed_json TEXT NOT NULL,
            overall_accuracy_pct REAL NOT NULL,
            issued_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_cert_user ON awareness_certificates(user_id);
    `);
}

module.exports = {
    version: '004',
    name: 'ai_expansion_complete',
    up
};

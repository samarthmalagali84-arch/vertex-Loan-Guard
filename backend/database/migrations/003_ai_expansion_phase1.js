/**
 * Migration 003: BorrowBeacon AI Expansion — Phase 1 Additive Schema
 *
 * Adds isolated tables for:
 *   1. user_documents         (Shared private document vault storage for Phase 1 & future Vault)
 *   2. agreement_analyses     (Module 1: AI Loan Agreement Analyzer findings & extracted terms)
 *   3. privacy_analyses       (Module 2: AI Privacy Detective disclosures & permission comparisons)
 *   4. security_audit_logs    (Shared immutable activity audit log for all security modules)
 *   5. platform_usage_quotas  (Shared rate-limit & AI quota tracking)
 *
 * Strictly additive: NEVER drops, truncates, or modifies existing user/scan/lender records.
 */

async function up(tx) {
    await tx.exec(`
        CREATE TABLE IF NOT EXISTS user_documents (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            module TEXT NOT NULL,
            original_filename TEXT NOT NULL,
            stored_filename TEXT NOT NULL,
            storage_relpath TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            sha256_hash TEXT NOT NULL,
            page_count INTEGER DEFAULT 0,
            extraction_method TEXT,
            ocr_used INTEGER DEFAULT 0,
            extracted_text TEXT,
            metadata_json TEXT,
            retention_expires_at TEXT,
            deleted_at TEXT,
            created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_user_documents_user ON user_documents(user_id);
        CREATE INDEX IF NOT EXISTS idx_user_documents_module ON user_documents(module);
        CREATE INDEX IF NOT EXISTS idx_user_documents_hash ON user_documents(sha256_hash);

        CREATE TABLE IF NOT EXISTS agreement_analyses (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            document_id TEXT,
            title TEXT NOT NULL,
            lender_name TEXT,
            borrower_name TEXT,
            principal_amount REAL,
            interest_rate_annual REAL,
            apr_annual REAL,
            processing_fee_amount REAL,
            processing_fee_pct REAL,
            overall_risk_score INTEGER,
            risk_band TEXT,
            status TEXT NOT NULL DEFAULT 'COMPLETED',
            financial_summary_json TEXT,
            clauses_json TEXT,
            findings_json TEXT,
            regulatory_comparison_json TEXT,
            uncertainty_notes_json TEXT,
            ai_provider_used TEXT,
            ai_model_used TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_agreement_analyses_user ON agreement_analyses(user_id);
        CREATE INDEX IF NOT EXISTS idx_agreement_analyses_created ON agreement_analyses(created_at);

        CREATE TABLE IF NOT EXISTS privacy_analyses (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            document_id TEXT,
            source_type TEXT NOT NULL,
            source_url TEXT,
            app_name TEXT,
            package_name TEXT,
            title TEXT NOT NULL,
            overall_risk_score INTEGER,
            risk_band TEXT,
            status TEXT NOT NULL DEFAULT 'COMPLETED',
            disclosures_json TEXT,
            permissions_comparison_json TEXT,
            findings_json TEXT,
            uncertainty_notes_json TEXT,
            ai_provider_used TEXT,
            ai_model_used TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_privacy_analyses_user ON privacy_analyses(user_id);
        CREATE INDEX IF NOT EXISTS idx_privacy_analyses_pkg ON privacy_analyses(package_name);
        CREATE INDEX IF NOT EXISTS idx_privacy_analyses_created ON privacy_analyses(created_at);

        CREATE TABLE IF NOT EXISTS security_audit_logs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            module TEXT NOT NULL,
            action TEXT NOT NULL,
            resource_id TEXT,
            details_json TEXT,
            ip_hash TEXT,
            created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_security_audit_user ON security_audit_logs(user_id);
        CREATE INDEX IF NOT EXISTS idx_security_audit_module ON security_audit_logs(module);
        CREATE INDEX IF NOT EXISTS idx_security_audit_created ON security_audit_logs(created_at);

        CREATE TABLE IF NOT EXISTS platform_usage_quotas (
            quota_key TEXT PRIMARY KEY,
            usage_count INTEGER DEFAULT 0,
            updated_at TEXT NOT NULL
        );
    `);
}

module.exports = {
    version: '003',
    name: 'ai_expansion_phase1',
    up
};

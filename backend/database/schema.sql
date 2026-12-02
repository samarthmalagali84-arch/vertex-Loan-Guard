CREATE TABLE IF NOT EXISTS lenders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT,
    rbi_status TEXT,
    registration_number TEXT,
    verification_date TEXT,
    source TEXT,
    grievance_email TEXT,
    grievance_phone TEXT
);

CREATE TABLE IF NOT EXISTS loan_apps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_name TEXT NOT NULL,
    app_logo TEXT,
    app_banner TEXT,
    description TEXT,
    category TEXT,
    package_name TEXT,
    developer TEXT,
    developer_website TEXT,
    developer_contact TEXT,
    platform TEXT,
    official_website TEXT,
    app_store_url TEXT,
    claimed_lender TEXT,
    verified_lender_id INTEGER,
    risk_score INTEGER,
    risk_status TEXT,
    verification_status TEXT,
    verification_source TEXT,
    last_verified TEXT,
    pros TEXT,
    cons TEXT,
    FOREIGN KEY(verified_lender_id) REFERENCES lenders(id)
);

CREATE TABLE IF NOT EXISTS partner_offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    partner_name TEXT NOT NULL,
    app_name TEXT,
    logo TEXT,
    actual_lender TEXT,
    regulatory_status TEXT,
    verification_source TEXT,
    verification_date TEXT,
    min_credit_score INTEGER,
    max_credit_score INTEGER,
    min_loan_amount INTEGER,
    max_loan_amount INTEGER,
    tenure_min INTEGER,
    tenure_max INTEGER,
    apr_min REAL,
    apr_max REAL,
    processing_fee TEXT,
    other_charges TEXT,
    pros TEXT,
    cons TEXT,
    customer_experience TEXT,
    grievance_url TEXT,
    official_url TEXT,
    status TEXT DEFAULT 'VERIFIED'
);

CREATE TABLE IF NOT EXISTS scam_reports (
    id TEXT PRIMARY KEY,
    app_name TEXT,
    developer TEXT,
    website TEXT,
    lender TEXT,
    reason TEXT,
    amount_involved REAL,
    report_date TEXT,
    harassment INTEGER,
    description TEXT
);

CREATE TABLE IF NOT EXISTS customer_reports (
    report_id TEXT PRIMARY KEY,
    app_name TEXT,
    category TEXT,
    description TEXT,
    date TEXT,
    amount REAL,
    additional_payment_requested INTEGER,
    source_type TEXT,
    verification_status TEXT,
    created_at TEXT
);

CREATE TABLE IF NOT EXISTS student_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id TEXT,
    name TEXT,
    age INTEGER,
    college TEXT,
    course TEXT,
    semester TEXT,
    student_id_file TEXT,
    requested_amount REAL,
    purpose TEXT,
    reason TEXT,
    status TEXT,
    created_at TEXT,
    reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS loan_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id TEXT UNIQUE,
    applicant_name TEXT,
    age INTEGER,
    phone_hash TEXT,
    credit_score INTEGER,
    requested_amount REAL,
    course_name TEXT,
    institution_name TEXT,
    purpose TEXT,
    partner_name TEXT,
    actual_lender TEXT,
    status TEXT DEFAULT 'SUBMITTED',
    consent_recorded INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_loan_applications_application_id ON loan_applications(application_id);

CREATE TABLE IF NOT EXISTS research_cache (
    cache_id TEXT PRIMARY KEY,
    normalized_app_identifier TEXT,
    package_id TEXT,
    input_url TEXT,
    app_name TEXT,
    report_json TEXT,
    evidence_json TEXT,
    sources_json TEXT,
    research_provider TEXT,
    researched_at TEXT,
    expires_at TEXT,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS gemini_usage (
    date TEXT PRIMARY KEY,
    model TEXT,
    request_count INTEGER DEFAULT 0,
    success_count INTEGER DEFAULT 0,
    count_429 INTEGER DEFAULT 0,
    count_503 INTEGER DEFAULT 0,
    last_request_at TEXT
);

CREATE TABLE IF NOT EXISTS external_evidence_cache (
    id TEXT PRIMARY KEY,
    provider TEXT,
    target TEXT,
    target_type TEXT,
    result_json TEXT,
    status TEXT,
    checked_at TEXT,
    expires_at TEXT,
    created_at TEXT,
    updated_at TEXT
);
CREATE TABLE IF NOT EXISTS provider_usage (
    provider TEXT PRIMARY KEY,
    count_429 INTEGER DEFAULT 0,
    last_429_at TEXT,
    last_request_at TEXT
);

CREATE TABLE IF NOT EXISTS analysis_history (
    id TEXT PRIMARY KEY,
    request_id TEXT,
    query TEXT NOT NULL,
    normalized_identifier TEXT NOT NULL,
    app_name TEXT NOT NULL,
    package_name TEXT,
    developer TEXT,
    claimed_lender TEXT,
    identified_lender TEXT,
    regulatory_status TEXT NOT NULL,
    overall_risk_category TEXT NOT NULL,
    explanation TEXT,
    analysis_json TEXT NOT NULL,
    model_versions_json TEXT NOT NULL,
    is_cache_hit INTEGER DEFAULT 0,
    analyzed_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_analysis_pkg ON analysis_history(package_name);
CREATE INDEX IF NOT EXISTS idx_analysis_norm ON analysis_history(normalized_identifier);
CREATE INDEX IF NOT EXISTS idx_analysis_date ON analysis_history(created_at);
CREATE INDEX IF NOT EXISTS idx_research_cache_pkg ON research_cache(package_id);
CREATE INDEX IF NOT EXISTS idx_research_cache_norm ON research_cache(normalized_app_identifier);
CREATE INDEX IF NOT EXISTS idx_loan_apps_pkg ON loan_apps(package_name);
CREATE INDEX IF NOT EXISTS idx_lenders_name ON lenders(name);

-- Authoritative RBI Digital Lending App (DLA) Directory (2,930 records)
CREATE TABLE IF NOT EXISTS rbi_dla_directory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sr_no INTEGER,
    lender_name TEXT NOT NULL,
    lender_website TEXT,
    entity_type TEXT,
    app_name TEXT,
    owner_lsp_name TEXT,
    is_self_owned INTEGER DEFAULT 0,
    platform TEXT,
    store_url TEXT,
    package_name TEXT,
    grievance_officer TEXT,
    grievance_email TEXT,
    grievance_phone TEXT,
    grievance_mobile TEXT,
    source TEXT,
    source_type TEXT,
    imported_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_rbi_dla_pkg ON rbi_dla_directory(package_name);
CREATE INDEX IF NOT EXISTS idx_rbi_dla_lender ON rbi_dla_directory(lender_name);
CREATE INDEX IF NOT EXISTS idx_rbi_dla_app ON rbi_dla_directory(app_name);

-- Authoritative Data Sources Registry & Freshness Tracking
CREATE TABLE IF NOT EXISTS data_sources_registry (
    id TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    official_url TEXT NOT NULL,
    info_type TEXT NOT NULL,
    retrieval_type TEXT NOT NULL,
    record_count INTEGER,
    last_checked_at TEXT,
    status TEXT NOT NULL,
    freshness_threshold_days INTEGER DEFAULT 30,
    description TEXT
);

-- User Scam & Suspicious App Reports (Accountability & Evidence Logging)
CREATE TABLE IF NOT EXISTS user_reports (
    id TEXT PRIMARY KEY,
    app_name TEXT NOT NULL,
    package_name TEXT,
    store_url TEXT,
    concern_type TEXT NOT NULL,
    amount_involved REAL DEFAULT 0,
    is_harassment INTEGER DEFAULT 0,
    description TEXT,
    evidence_text TEXT,
    status TEXT DEFAULT 'UNVERIFIED_PENDING_REVIEW',
    report_date TEXT NOT NULL,
    ip_hash TEXT,
    phone_hash TEXT,
    evidence_type TEXT DEFAULT 'UNSPECIFIED',
    duplicate_count INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_reports_pkg ON user_reports(package_name);
CREATE INDEX IF NOT EXISTS idx_user_reports_status ON user_reports(status);
CREATE INDEX IF NOT EXISTS idx_user_reports_phone ON user_reports(phone_hash);

-- Correction & Dispute Requests
CREATE TABLE IF NOT EXISTS correction_requests (
    id TEXT PRIMARY KEY,
    target_type TEXT NOT NULL,
    target_identifier TEXT NOT NULL,
    requester_email TEXT,
    organization TEXT,
    correction_type TEXT NOT NULL,
    details TEXT NOT NULL,
    evidence_url TEXT,
    status TEXT DEFAULT 'PENDING_REVIEW',
    created_at TEXT NOT NULL
);

-- User Data Privacy Deletion Workflow
CREATE TABLE IF NOT EXISTS privacy_deletion_requests (
    id TEXT PRIMARY KEY,
    identifier_type TEXT NOT NULL,
    identifier_value TEXT NOT NULL,
    reason TEXT,
    status TEXT DEFAULT 'PROCESSED',
    submitted_at TEXT NOT NULL,
    completed_at TEXT
);

-- App-Centric Threat Evidence Linking Layer
CREATE TABLE IF NOT EXISTS app_evidence_links (
    id TEXT PRIMARY KEY,
    app_identifier TEXT NOT NULL,
    package_name TEXT,
    evidence_type TEXT NOT NULL,
    evidence_id TEXT,
    target_value TEXT,
    attribution_status TEXT NOT NULL,
    attribution_reason TEXT,
    confidence REAL DEFAULT 0.5,
    source_origin TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_evidence_links_app ON app_evidence_links(app_identifier);
CREATE INDEX IF NOT EXISTS idx_evidence_links_pkg ON app_evidence_links(package_name);
CREATE INDEX IF NOT EXISTS idx_evidence_links_target ON app_evidence_links(target_value);


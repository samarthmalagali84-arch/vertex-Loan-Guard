const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH 
    ? path.resolve(process.env.DB_PATH) 
    : path.resolve(__dirname, '../../data/loanguard.db');
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);


const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');
db.exec(schema);

function ensureColumn(tableName, columnName, definition) {
    try {
        const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
        if (!columns.some(column => column.name === columnName)) {
            db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
        }
    } catch (err) {
        console.warn(`[DB MIGRATION WARNING] ${tableName}.${columnName}: ${err.message}`);
    }
}

// Ensure columns on existing legacy tables before index creation
ensureColumn('student_requests', 'college', 'TEXT');
ensureColumn('lenders', 'cin', 'TEXT');
ensureColumn('lenders', 'official_website', 'TEXT');
ensureColumn('lenders', 'company_name', 'TEXT');

ensureColumn('scans', 'user_id', 'TEXT DEFAULT "guest-user"');
ensureColumn('user_reports', 'user_id', 'TEXT DEFAULT "guest-user"');
ensureColumn('user_reports', 'category', 'TEXT');
ensureColumn('user_reports', 'target_name', 'TEXT');
ensureColumn('user_reports', 'target_phone', 'TEXT');
ensureColumn('user_reports', 'target_url', 'TEXT');
ensureColumn('user_reports', 'narrative', 'TEXT');
ensureColumn('user_reports', 'evidence_items', 'TEXT');
ensureColumn('user_reports', 'dossier_summary', 'TEXT');
ensureColumn('user_reports', 'official_portal', 'TEXT');
ensureColumn('user_reports', 'portal_url', 'TEXT');
ensureColumn('user_reports', 'status', 'TEXT DEFAULT "DOSSIER_PREPARED"');
ensureColumn('user_reports', 'created_at', 'TEXT');

ensureColumn('loan_applications', 'user_id', 'TEXT DEFAULT "guest-user"');
ensureColumn('loan_applications', 'email', 'TEXT');
ensureColumn('loan_applications', 'phone', 'TEXT');
ensureColumn('loan_applications', 'loan_type', 'TEXT DEFAULT "GENERAL"');
ensureColumn('loan_applications', 'tenure_months', 'INTEGER DEFAULT 12');
ensureColumn('loan_applications', 'monthly_income', 'REAL');
ensureColumn('loan_applications', 'existing_obligations', 'REAL');
ensureColumn('loan_applications', 'education_level', 'TEXT');
ensureColumn('loan_applications', 'eligibility_score', 'INTEGER DEFAULT 75');
ensureColumn('loan_applications', 'affordability_band', 'TEXT');

// Migration: Ensure scans table exists
db.exec(`
CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    app_name TEXT NOT NULL,
    package_name TEXT,
    input_query TEXT,
    input_type TEXT,
    company_and_lender_details TEXT,
    risk_score INTEGER NOT NULL,
    risk_band TEXT,
    risk_classification TEXT,
    risk_factor_breakdown TEXT,
    verification_status TEXT NOT NULL,
    evidence_coverage INTEGER DEFAULT 0,
    evidence_and_source_urls TEXT,
    loan_offer_analysis TEXT,
    recommendation TEXT NOT NULL,
    recommendation_details TEXT,
    scan_timestamp TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scans_app ON scans(app_name);
CREATE INDEX IF NOT EXISTS idx_scans_pkg ON scans(package_name);
CREATE INDEX IF NOT EXISTS idx_scans_created ON scans(created_at);

-- Consumer Transformation Tables for ScamScope / VERTEX
CREATE TABLE IF NOT EXISTS message_scans (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT 'guest-user',
    channel TEXT NOT NULL, -- 'WHATSAPP', 'SMS', 'TELEGRAM', etc.
    message_text TEXT NOT NULL,
    screenshot_name TEXT,
    classification TEXT NOT NULL, -- 'HIGH_RISK_SCAM', 'SUSPICIOUS_PHISHING', 'RECOVERY_HARASSMENT', 'SAFE'
    risk_score INTEGER NOT NULL,
    risk_band TEXT NOT NULL,
    detected_threats TEXT, -- JSON array of detected threat labels
    phishing_links TEXT, -- JSON array of suspicious URLs
    upi_ids TEXT, -- JSON array of extracted UPI IDs
    threat_explanation TEXT,
    recommended_actions TEXT, -- JSON array of safety steps
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_message_scans_user ON message_scans(user_id);
CREATE INDEX IF NOT EXISTS idx_message_scans_created ON message_scans(created_at);

CREATE TABLE IF NOT EXISTS apk_scans (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT 'guest-user',
    app_name TEXT NOT NULL,
    package_name TEXT NOT NULL,
    file_name TEXT,
    file_size_kb INTEGER,
    risk_score INTEGER NOT NULL,
    risk_band TEXT NOT NULL,
    danger_permissions TEXT, -- JSON array
    all_permissions TEXT, -- JSON array
    suspicious_services TEXT, -- JSON array
    embedded_domains TEXT, -- JSON array
    key_findings TEXT, -- JSON array
    safety_verdict TEXT NOT NULL,
    static_analysis_disclaimer TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_apk_scans_user ON apk_scans(user_id);
CREATE INDEX IF NOT EXISTS idx_apk_scans_pkg ON apk_scans(package_name);

CREATE TABLE IF NOT EXISTS call_scans (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT 'guest-user',
    phone_number TEXT NOT NULL,
    caller_claim TEXT, -- 'BANK_OFFICIAL', 'RECOVERY_AGENT', 'POLICE_IMPERSONATOR', 'LOAN_EXECUTIVE'
    call_category TEXT NOT NULL, -- 'HARASSMENT_EXTORTION', 'ADVANCE_FEE_FRAUD', 'FAKE_LEGAL_NOTICE', 'ROBOCALL'
    risk_level TEXT NOT NULL, -- 'HIGH_RISK', 'SUSPICIOUS', 'UNKNOWN'
    conversation_notes TEXT,
    detected_tactics TEXT, -- JSON array
    recommended_action TEXT,
    official_portal_link TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_call_scans_user ON call_scans(user_id);
CREATE INDEX IF NOT EXISTS idx_call_scans_phone ON call_scans(phone_number);

CREATE TABLE IF NOT EXISTS user_reports (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT 'guest-user',
    category TEXT NOT NULL, -- 'FAKE_APP', 'WHATSAPP_HARASSMENT', 'SMS_FRAUD', 'CALL_EXTORTION', 'ADVANCE_FEE'
    target_name TEXT NOT NULL,
    target_phone TEXT,
    target_url TEXT,
    narrative TEXT NOT NULL,
    evidence_items TEXT, -- JSON array
    dossier_summary TEXT,
    official_portal TEXT NOT NULL, -- '1930 / cybercrime.gov.in', 'sachet.rbi.org.in', 'cms.rbi.org.in'
    portal_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DOSSIER_PREPARED',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_reports_user ON user_reports(user_id);

CREATE TABLE IF NOT EXISTS loan_applications (
    application_id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT 'guest-user',
    applicant_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    loan_type TEXT NOT NULL DEFAULT 'GENERAL', -- 'STUDENT', 'PERSONAL', 'GENERAL'
    age INTEGER,
    credit_score INTEGER,
    requested_amount REAL NOT NULL,
    tenure_months INTEGER DEFAULT 12,
    monthly_income REAL,
    existing_obligations REAL,
    course_name TEXT,
    institution_name TEXT,
    education_level TEXT,
    purpose TEXT,
    partner_name TEXT,
    actual_lender TEXT,
    eligibility_score INTEGER DEFAULT 75,
    affordability_band TEXT,
    status TEXT NOT NULL DEFAULT 'SUBMITTED',
    consent_recorded INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_loan_apps_user ON loan_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_apps_type ON loan_applications(loan_type);

CREATE TABLE IF NOT EXISTS user_accounts (
    user_id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    notification_preferences TEXT,
    created_at TEXT NOT NULL
);

-- Core Authentication & User Tables
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL,
    middle_name TEXT,
    last_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    mobile_number TEXT,
    age INTEGER,
    occupation TEXT,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS user_sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);

-- Dedicated Student Loan Applications Table
CREATE TABLE IF NOT EXISTS student_loan_applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    applicant_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    age INTEGER,
    college TEXT NOT NULL,
    course_name TEXT NOT NULL,
    semester TEXT,
    requested_amount REAL NOT NULL,
    purpose TEXT,
    partner_name TEXT,
    actual_lender TEXT,
    status TEXT NOT NULL DEFAULT 'Enquiry Submitted',
    eligibility_score INTEGER DEFAULT 75,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_student_loans_user ON student_loan_applications(user_id);

-- Dedicated Personal Loan Applications Table
CREATE TABLE IF NOT EXISTS personal_loan_applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    applicant_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    monthly_income REAL NOT NULL,
    existing_obligations REAL DEFAULT 0,
    credit_score INTEGER,
    requested_amount REAL NOT NULL,
    tenure_months INTEGER DEFAULT 12,
    purpose TEXT,
    partner_name TEXT,
    actual_lender TEXT,
    debt_to_income_ratio INTEGER,
    affordability_band TEXT,
    status TEXT NOT NULL DEFAULT 'Enquiry Submitted',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_personal_loans_user ON personal_loan_applications(user_id);

-- Scan Evidence Table
CREATE TABLE IF NOT EXISTS scan_evidence (
    id TEXT PRIMARY KEY,
    scan_id TEXT NOT NULL,
    evidence_type TEXT,
    source_title TEXT,
    source_url TEXT,
    summary TEXT,
    verified INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scan_evidence_scan ON scan_evidence(scan_id);

-- Fraud Reports Table
CREATE TABLE IF NOT EXISTS fraud_reports (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    category TEXT NOT NULL,
    target_name TEXT NOT NULL,
    target_phone TEXT,
    target_url TEXT,
    narrative TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'REPORT_SUBMITTED',
    official_portal TEXT NOT NULL DEFAULT '1930 / cybercrime.gov.in',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fraud_reports_user ON fraud_reports(user_id);

`);

// Consistent Source of Truth Synchronization (without deleting any historical records)
try {
    const unSyncedStudents = db.prepare(`
        SELECT * FROM loan_applications 
        WHERE loan_type = 'STUDENT' 
          AND application_id NOT IN (SELECT id FROM student_loan_applications)
    `).all();
    for (const r of unSyncedStudents) {
        db.prepare(`
            INSERT OR IGNORE INTO student_loan_applications (
                id, user_id, applicant_name, email, phone, age,
                college, course_name, semester, requested_amount,
                purpose, partner_name, actual_lender, status,
                eligibility_score, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '1', ?, ?, ?, ?, ?, ?, ?)
        `).run(
            r.application_id,
            r.user_id || 'guest-user',
            r.applicant_name,
            r.email,
            r.phone,
            r.age || 21,
            r.institution_name || 'Educational Institution',
            r.course_name || 'General Degree',
            r.requested_amount,
            r.purpose || 'Education',
            r.partner_name || 'Verified Banking Consortium',
            r.actual_lender || 'Scheduled Commercial Bank',
            r.status === 'SUBMITTED' ? 'Enquiry Submitted' : r.status,
            r.eligibility_score || 75,
            r.created_at
        );
    }

    const unSyncedPersonals = db.prepare(`
        SELECT * FROM loan_applications 
        WHERE loan_type = 'PERSONAL' 
          AND application_id NOT IN (SELECT id FROM personal_loan_applications)
    `).all();
    for (const r of unSyncedPersonals) {
        db.prepare(`
            INSERT OR IGNORE INTO personal_loan_applications (
                id, user_id, applicant_name, email, phone,
                monthly_income, existing_obligations, credit_score,
                requested_amount, tenure_months, purpose,
                partner_name, actual_lender, debt_to_income_ratio,
                affordability_band, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 35, ?, ?, ?)
        `).run(
            r.application_id,
            r.user_id || 'guest-user',
            r.applicant_name,
            r.email,
            r.phone,
            r.monthly_income || 50000,
            r.existing_obligations || 0,
            r.credit_score,
            r.requested_amount,
            r.tenure_months || 24,
            r.purpose || 'Personal Needs',
            r.partner_name || 'Verified Partner',
            r.actual_lender || 'Regulated NBFC',
            r.affordability_band || 'HEALTHY',
            r.status === 'SUBMITTED' ? 'Enquiry Submitted' : r.status,
            r.created_at
        );
    }
} catch (syncErr) {
    console.warn('[DB SYNC WARNING]:', syncErr.message);
}

// Log database canonical forensic status
try {
    const stats = fs.statSync(dbPath);
    const tableCount = db.prepare("SELECT count(*) as count FROM sqlite_master WHERE type='table'").get().count;
    const userCount = db.prepare("SELECT count(*) as count FROM users").get().count;
    const studentCount = db.prepare("SELECT count(*) as count FROM student_loan_applications").get().count;
    const personalCount = db.prepare("SELECT count(*) as count FROM personal_loan_applications").get().count;
    const scanCount = db.prepare("SELECT count(*) as count FROM scans").get().count;

    console.log(`[CANONICAL DATABASE CONNECTED]`);
    console.log(`  Path: ${dbPath}`);
    console.log(`  Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB (${stats.size} bytes)`);
    console.log(`  Tables: ${tableCount}`);
    console.log(`  Records: ${userCount} users, ${studentCount} student enquiries, ${personalCount} personal enquiries, ${scanCount} scans`);
} catch (logErr) {
    console.warn('[DB LOG WARNING]:', logErr.message);
}

module.exports = db;

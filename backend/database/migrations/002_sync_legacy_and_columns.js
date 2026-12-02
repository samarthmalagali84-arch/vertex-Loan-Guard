/**
 * Migration 002: Legacy Column Compatibility & Application Sync
 * Ensures extended columns exist on legacy tables and synchronizes historical
 * loan_applications into student_loan_applications / personal_loan_applications.
 */

async function ensureColumn(tx, tableName, columnName, definition) {
    if (tx.dialect === 'postgres') {
        await tx.exec(`ALTER TABLE ${tableName} ADD COLUMN IF NOT EXISTS ${columnName} ${definition}`);
        return;
    }

    const columns = await tx.all(`PRAGMA table_info(${tableName})`);
    if (!columns.some(col => col.name === columnName)) {
        await tx.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
    }
}

async function up(tx) {
    await ensureColumn(tx, 'student_requests', 'college', 'TEXT');
    await ensureColumn(tx, 'lenders', 'cin', 'TEXT');
    await ensureColumn(tx, 'lenders', 'official_website', 'TEXT');
    await ensureColumn(tx, 'lenders', 'company_name', 'TEXT');

    await ensureColumn(tx, 'scans', 'user_id', "TEXT DEFAULT 'guest-user'");
    await ensureColumn(tx, 'user_reports', 'user_id', "TEXT DEFAULT 'guest-user'");
    await ensureColumn(tx, 'user_reports', 'category', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'target_name', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'target_phone', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'target_url', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'narrative', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'evidence_items', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'dossier_summary', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'official_portal', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'portal_url', 'TEXT');
    await ensureColumn(tx, 'user_reports', 'status', "TEXT DEFAULT 'DOSSIER_PREPARED'");
    await ensureColumn(tx, 'user_reports', 'created_at', 'TEXT');

    await ensureColumn(tx, 'loan_applications', 'user_id', "TEXT DEFAULT 'guest-user'");
    await ensureColumn(tx, 'loan_applications', 'email', 'TEXT');
    await ensureColumn(tx, 'loan_applications', 'phone', 'TEXT');
    await ensureColumn(tx, 'loan_applications', 'loan_type', "TEXT DEFAULT 'GENERAL'");
    await ensureColumn(tx, 'loan_applications', 'tenure_months', 'INTEGER DEFAULT 12');
    await ensureColumn(tx, 'loan_applications', 'monthly_income', tx.dialect === 'postgres' ? 'DOUBLE PRECISION' : 'REAL');
    await ensureColumn(tx, 'loan_applications', 'existing_obligations', tx.dialect === 'postgres' ? 'DOUBLE PRECISION' : 'REAL');
    await ensureColumn(tx, 'loan_applications', 'education_level', 'TEXT');
    await ensureColumn(tx, 'loan_applications', 'eligibility_score', 'INTEGER DEFAULT 75');
    await ensureColumn(tx, 'loan_applications', 'affordability_band', 'TEXT');

    await tx.exec('CREATE INDEX IF NOT EXISTS idx_user_reports_user ON user_reports(user_id)');
    await tx.exec('CREATE INDEX IF NOT EXISTS idx_loan_apps_user ON loan_applications(user_id)');
    await tx.exec('CREATE INDEX IF NOT EXISTS idx_loan_apps_type ON loan_applications(loan_type)');

    // Sync historical student and personal loan applications idempotently
    const unSyncedStudents = await tx.all(`
        SELECT * FROM loan_applications 
        WHERE loan_type = 'STUDENT' 
          AND application_id NOT IN (SELECT id FROM student_loan_applications)
    `);
    for (const r of unSyncedStudents) {
        await tx.run(`
            INSERT INTO student_loan_applications (
                id, user_id, applicant_name, email, phone, age,
                college, course_name, semester, requested_amount,
                purpose, partner_name, actual_lender, status,
                eligibility_score, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '1', ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO NOTHING
        `,
            r.application_id,
            r.user_id || 'guest-user',
            r.applicant_name || 'Applicant',
            r.email,
            r.phone,
            r.age || 21,
            r.institution_name || 'Educational Institution',
            r.course_name || 'General Degree',
            r.requested_amount || 0,
            r.purpose || 'Education',
            r.partner_name || 'Verified Banking Consortium',
            r.actual_lender || 'Scheduled Commercial Bank',
            r.status === 'SUBMITTED' ? 'Enquiry Submitted' : (r.status || 'Enquiry Submitted'),
            r.eligibility_score || 75,
            r.created_at
        );
    }

    const unSyncedPersonals = await tx.all(`
        SELECT * FROM loan_applications 
        WHERE loan_type = 'PERSONAL' 
          AND application_id NOT IN (SELECT id FROM personal_loan_applications)
    `);
    for (const r of unSyncedPersonals) {
        await tx.run(`
            INSERT INTO personal_loan_applications (
                id, user_id, applicant_name, email, phone,
                monthly_income, existing_obligations, credit_score,
                requested_amount, tenure_months, purpose,
                partner_name, actual_lender, debt_to_income_ratio,
                affordability_band, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 35, ?, ?, ?)
            ON CONFLICT (id) DO NOTHING
        `,
            r.application_id,
            r.user_id || 'guest-user',
            r.applicant_name || 'Applicant',
            r.email,
            r.phone,
            r.monthly_income || 50000,
            r.existing_obligations || 0,
            r.credit_score,
            r.requested_amount || 0,
            r.tenure_months || 24,
            r.purpose || 'Personal Needs',
            r.partner_name || 'Verified Partner',
            r.actual_lender || 'Regulated NBFC',
            r.affordability_band || 'HEALTHY',
            r.status === 'SUBMITTED' ? 'Enquiry Submitted' : (r.status || 'Enquiry Submitted'),
            r.created_at
        );
    }
}

module.exports = {
    version: '002',
    name: 'sync_legacy_and_columns',
    up
};

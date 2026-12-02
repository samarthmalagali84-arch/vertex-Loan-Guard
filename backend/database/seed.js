module.exports = async function(db) {
    const row = await db.get("SELECT count(*) as count FROM lenders");
    if (row && row.count > 0) return;

    const insertLenderSql = `INSERT INTO lenders (name, type, rbi_status, registration_number, verification_date, source, grievance_email, grievance_phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    await db.run(insertLenderSql, 'Demo Finance One', 'NBFC', 'VERIFIED', 'N-12.34567', '2026-09-24', 'Demo RBI Registry', 'grievance@demofinance.com', '1800-000-0000');
    await db.run(insertLenderSql, 'Example Credit', 'Bank', 'VERIFIED', 'B-987654', '2026-09-15', 'Demo Bank DB', 'support@examplecredit.in', '1800-111-2222');
    await db.run(insertLenderSql, 'Suspicious Lender LLC', 'Unknown', 'NOT VERIFIED', '', '', 'Unknown', '', '');

    const insertAppSql = `INSERT INTO loan_apps (app_name, app_logo, description, category, package_name, developer, platform, official_website, claimed_lender, verified_lender_id, risk_score, risk_status, verification_status, verification_source, last_verified, pros, cons) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    await db.run(
        insertAppSql,
        'QuickCash Pro',
        null,
        'Demo Description: QuickCash Pro provides fast and reliable personal loans for your everyday needs.',
        'Personal Finance',
        'com.quickcash.pro',
        'QuickCash Dev',
        'Android',
        'https://demoquickcash.com',
        'Demo Finance One',
        1,
        15,
        'LOW RISK',
        'VERIFIED',
        'Demo Verification Registry',
        '2026-09-20',
        JSON.stringify(['✓ Lender identified', '✓ Regulatory association verified', '✓ Clear loan agreement', '✓ APR disclosed']),
        JSON.stringify(['⚠ Processing fee applies'])
    );
    await db.run(
        insertAppSql,
        'InstaLoan Now',
        null,
        'Demo Description: Get instant loans in 5 minutes! No credit check required.',
        'Finance',
        'com.instaloan.now',
        'Unknown Dev',
        'Android',
        '',
        'RBI Approved Bank',
        3,
        90,
        'HIGH RISK',
        'NOT VERIFIED',
        'Unknown',
        '2026-09-21',
        JSON.stringify(['✓ Fast app installation']),
        JSON.stringify(['⚠ Lender association not verified', '⚠ Excessive permissions', '⚠ Shorter repayment period', '⚠ Fake RBI claims'])
    );
    await db.run(
        insertAppSql,
        'KreditBee Demo',
        null,
        'Platform associated with RBI-regulated lending partners for personal loans.',
        'Personal Finance',
        'in.kreditbee.demo',
        'KreditBee Demo Developer',
        'Android',
        'https://kreditbee.demo.in',
        'Various Partners',
        1,
        10,
        'LOW RISK',
        'VERIFIED',
        'Demo Regulatory Data',
        '2026-09-22',
        JSON.stringify(['✓ Lending partners identified', '✓ Loan terms disclosed', '✓ Multiple loan products may be available']),
        JSON.stringify(['⚠ Interest/fees vary by borrower and lender', '⚠ Eligibility is not guaranteed', '⚠ Late repayment can result in additional charges', '⚠ Customer experience can vary'])
    );

    const partnerCount = await db.get("SELECT count(*) as count FROM partner_offers");
    if (!partnerCount || partnerCount.count === 0) {
        const insertPartnerSql = `INSERT INTO partner_offers (partner_name, app_name, actual_lender, regulatory_status, min_credit_score, max_credit_score, min_loan_amount, max_loan_amount, tenure_min, tenure_max, apr_min, apr_max, processing_fee, verification_date, status, pros, cons) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        await db.run(insertPartnerSql, 'SafeLoan Partner', 'SafeLoan App', 'Demo Finance One', 'VERIFIED', 650, 900, 10000, 200000, 6, 24, 12.0, 18.0, '2%', '2026-10-01', 'VERIFIED', JSON.stringify(['✓ Transparent fees', '✓ Flexible tenure']), JSON.stringify(['⚠ Requires good credit score']));
        await db.run(insertPartnerSql, 'TrustCredit', 'TrustCredit Mobile', 'Example Credit', 'VERIFIED', 700, 900, 50000, 500000, 12, 36, 10.5, 15.0, '1%', '2026-09-15', 'VERIFIED', JSON.stringify(['✓ Lower APR for high credit score']), JSON.stringify(['⚠ Strict eligibility criteria']));
    }

    const crCount = await db.get("SELECT count(*) as count FROM customer_reports");
    if (!crCount || crCount.count === 0) {
        const insertCustomerReportSql = `INSERT INTO customer_reports (report_id, app_name, category, description, date, amount, source_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (report_id) DO NOTHING`;
        await db.run(insertCustomerReportSql, 'CR-001', 'QuickCash Pro', 'Customer Support', 'Support took 2 days to respond.', '2026-09-10', 0, 'USER-SUBMITTED', '2026-09-10T10:00:00Z');
        await db.run(insertCustomerReportSql, 'CR-002', 'InstaLoan Now', 'Repayment Reminder', 'Started calling contacts before due date.', '2026-09-15', 5000, 'USER-SUBMITTED', '2026-09-15T12:00:00Z');
        await db.run(insertCustomerReportSql, 'CR-003', 'InstaLoan Now', 'Unexpected Charges', 'Charged a processing fee that was not disclosed in the agreement.', '2026-09-18', 1500, 'USER-SUBMITTED', '2026-09-18T14:30:00Z');
    }
};

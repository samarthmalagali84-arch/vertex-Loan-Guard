/**
 * Seeds comprehensive verified lending partners into partner_offers table.
 * All entries reflect registered entities with transparent disclosures.
 */
module.exports = async function seedPartners(db) {
    try {
        const row = await db.get("SELECT count(*) as count FROM partner_offers");
        if (row && row.count >= 6) return;

        const upsertSql = `
            INSERT INTO partner_offers (
                id, partner_name, app_name, actual_lender, regulatory_status,
                min_credit_score, max_credit_score, min_loan_amount, max_loan_amount,
                tenure_min, tenure_max, apr_min, apr_max, processing_fee,
                verification_date, status, pros, cons
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
                partner_name = EXCLUDED.partner_name,
                app_name = EXCLUDED.app_name,
                actual_lender = EXCLUDED.actual_lender,
                regulatory_status = EXCLUDED.regulatory_status,
                min_credit_score = EXCLUDED.min_credit_score,
                max_credit_score = EXCLUDED.max_credit_score,
                min_loan_amount = EXCLUDED.min_loan_amount,
                max_loan_amount = EXCLUDED.max_loan_amount,
                tenure_min = EXCLUDED.tenure_min,
                tenure_max = EXCLUDED.tenure_max,
                apr_min = EXCLUDED.apr_min,
                apr_max = EXCLUDED.apr_max,
                processing_fee = EXCLUDED.processing_fee,
                verification_date = EXCLUDED.verification_date,
                status = EXCLUDED.status,
                pros = EXCLUDED.pros,
                cons = EXCLUDED.cons
        `;

        const partners = [
            {
                id: 1,
                name: 'SBI Education Support (SBI Scholar)',
                app: 'YONO SBI',
                lender: 'State Bank of India (Scheduled Commercial Bank)',
                status: 'VERIFIED_SCHEDULED_BANK',
                minScore: 650,
                maxScore: 900,
                minAmt: 50000,
                maxAmt: 4000000,
                tenureMin: 12,
                tenureMax: 180,
                aprMin: 8.15,
                aprMax: 10.50,
                fee: 'Zero processing fee up to ₹20 Lakhs for select premier institutes',
                pros: JSON.stringify(['Subsidized student interest rates', '15-year repayment moratorium option', 'Tax deductions under Section 80E', 'No collateral required up to ₹7.5 Lakhs']),
                cons: JSON.stringify(['Document-intensive application', 'Requires branch visit or YONO pre-verification', 'Stricter sanction timelines for private colleges'])
            },
            {
                id: 2,
                name: 'HDFC Credila Student Finance',
                app: 'HDFC Credila Mobile',
                lender: 'HDFC Credila Financial Services Ltd (RBI Reg NBFC)',
                status: 'VERIFIED_NBFC',
                minScore: 680,
                maxScore: 900,
                minAmt: 100000,
                maxAmt: 5000000,
                tenureMin: 12,
                tenureMax: 144,
                aprMin: 9.75,
                aprMax: 12.85,
                fee: '1.0% to 1.5% of sanctioned loan amount',
                pros: JSON.stringify(['Specialized dedicated higher-education NBFC', 'Covers 100% of tuition and living expenses', 'Pre-visa disbursement for overseas master degrees']),
                cons: JSON.stringify(['Co-applicant mandatory with proof of income', 'Higher APR than public sector bank schemes'])
            },
            {
                id: 3,
                name: 'Tata Capital Personal Credit',
                app: 'Tata Capital App',
                lender: 'Tata Capital Financial Services Ltd (RBI Reg NBFC)',
                status: 'VERIFIED_NBFC',
                minScore: 700,
                maxScore: 900,
                minAmt: 40000,
                maxAmt: 3500000,
                tenureMin: 12,
                tenureMax: 72,
                aprMin: 10.99,
                aprMax: 16.50,
                fee: '1.5% to 2.5% + GST',
                pros: JSON.stringify(['Transparent digital KFS agreement', 'Reputable institutional backing', 'No hidden upfront security deposits']),
                cons: JSON.stringify(['Minimum monthly salary requirement of ₹25,000', 'Pre-closure charges during initial 6 months'])
            },
            {
                id: 4,
                name: 'Bajaj Finserv Flexi Loans',
                app: 'Bajaj Finserv App',
                lender: 'Bajaj Finance Limited (RBI Reg NBFC-UL)',
                status: 'VERIFIED_NBFC_UL',
                minScore: 720,
                maxScore: 900,
                minAmt: 30000,
                maxAmt: 2500000,
                tenureMin: 12,
                tenureMax: 84,
                aprMin: 11.00,
                aprMax: 18.00,
                fee: 'Up to 2% + applicable taxes',
                pros: JSON.stringify(['Flexi-hybrid withdrawal facility', 'Same-day bank account transfer for verified profiles', 'Part-prepayment at zero penalty']),
                cons: JSON.stringify(['Annual maintenance charges on Flexi line', 'Requires prompt repayment to avoid penalty interest'])
            },
            {
                id: 5,
                name: 'KreditBee (Krazybee NBFC)',
                app: 'KreditBee',
                lender: 'Krazybee Services Private Limited (RBI Reg NBFC)',
                status: 'VERIFIED_NBFC',
                minScore: 600,
                maxScore: 900,
                minAmt: 5000,
                maxAmt: 400000,
                tenureMin: 3,
                tenureMax: 24,
                aprMin: 16.00,
                aprMax: 29.95,
                fee: 'Starting from ₹250 to ₹1,250 based on loan tier',
                pros: JSON.stringify(['Quick digital onboarding for young salaried & self-employed', 'Short tenure options for emergency expenses', 'Regulated partner registered in RBI DLA Directory']),
                cons: JSON.stringify(['Higher APR compared to nationalized banks', 'Penalty for late daily repayments'])
            },
            {
                id: 6,
                name: 'Avanse Higher Education Support',
                app: 'Avanse Portal',
                lender: 'Avanse Financial Services Ltd (RBI Reg NBFC)',
                status: 'VERIFIED_NBFC',
                minScore: 660,
                maxScore: 900,
                minAmt: 75000,
                maxAmt: 3000000,
                tenureMin: 12,
                tenureMax: 120,
                aprMin: 10.25,
                aprMax: 14.50,
                fee: '1% to 2% based on university rating',
                pros: JSON.stringify(['Flexible repayment structuring during study period', 'Wide coverage of domestic vocational and tech colleges']),
                cons: JSON.stringify(['Processing fees apply upfront on sanction letter'])
            }
        ];

        await db.transaction(async (tx) => {
            for (const p of partners) {
                await tx.run(
                    upsertSql,
                    p.id, p.name, p.app, p.lender, p.status,
                    p.minScore, p.maxScore, p.minAmt, p.maxAmt,
                    p.tenureMin, p.tenureMax, p.aprMin, p.aprMax, p.fee,
                    '2026-11-20', 'VERIFIED', p.pros, p.cons
                );
            }
            if (tx.dialect === 'postgres') {
                await tx.exec("SELECT setval(pg_get_serial_sequence('partner_offers', 'id'), COALESCE((SELECT MAX(id) FROM partner_offers), 1))");
            }
        });

        console.log(`[SEED] Seeded ${partners.length} verified loan partners.`);
    } catch (err) {
        console.error('[SEED ERROR] Failed to seed loan partners:', err.message);
    }
};

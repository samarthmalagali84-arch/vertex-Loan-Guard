const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');
const { optionalAuth, requireAuth } = require('../middleware/auth');

/**
 * Standard Reducing Balance EMI Calculation
 */
function calculateEmi(principal, annualRatePct, tenureMonths) {
    if (!principal || !tenureMonths) return 0;
    const monthlyRate = (annualRatePct / 12) / 100;
    if (monthlyRate === 0) return principal / tenureMonths;
    const emi = (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) / (Math.pow(1 + monthlyRate, tenureMonths) - 1);
    return Math.round(emi);
}

/**
 * POST /api/loans/student-apply
 */
router.post('/student-apply', optionalAuth, async (req, res) => {
    try {
        const {
            applicantName,
            email,
            phone,
            collegeName,
            university,
            courseName,
            currentYear = 1,
            semester = 1,
            educationLevel = 'UNDERGRADUATE',
            requestedAmount,
            purpose = 'TUITION_FEES',
            familyIncomeRange = '3_TO_6_LAKH',
            existingObligations = 0,
            hasInternshipOrJob = false,
            creditScore,
            consent = true
        } = req.body || {};

        const effectiveUserId = req.user ? req.user.id : (req.body?.userId || 'guest-user');

        if (!applicantName || !collegeName || !courseName || !requestedAmount) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Applicant name, college name, course name, and requested loan amount are required.'
            });
        }

        const amountNum = Number(requestedAmount);
        if (!Number.isFinite(amountNum) || amountNum <= 0) {
            return res.status(400).json({ error: 'INVALID_AMOUNT', message: 'Please provide a valid loan amount.' });
        }

        // Calculate Student Eligibility Score (0 - 100)
        let eligibilityScore = 65; // Baseline
        if (amountNum <= 750000) eligibilityScore += 15;
        else if (amountNum <= 2000000) eligibilityScore += 10;

        if (/engineering|b\.tech|m\.tech|medical|mbbs|mba|iim|iit|nit|bits/i.test(courseName)) {
            eligibilityScore += 12;
        }

        if (hasInternshipOrJob) eligibilityScore += 8;

        const finalEligibilityScore = Math.min(96, Math.max(40, eligibilityScore));

        // Find verified student education lenders
        const matchedLenders = await db.prepare(`
            SELECT id, partner_name, app_name, actual_lender, regulatory_status,
                   min_loan_amount, max_loan_amount, tenure_min, tenure_max,
                   apr_min, apr_max, processing_fee, pros, cons
            FROM partner_offers
            WHERE status = 'VERIFIED' AND (LOWER(partner_name) LIKE LOWER('%Education%') OR LOWER(partner_name) LIKE LOWER('%Scholar%') OR LOWER(partner_name) LIKE LOWER('%Credila%') OR LOWER(partner_name) LIKE LOWER('%Avanse%') OR max_loan_amount >= ?)
            ORDER BY apr_min ASC
            LIMIT 4
        `).all(amountNum);

        const applicationId = 'STU-' + crypto.randomBytes(4).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();
        const status = 'Enquiry Submitted';

        const partnerName = matchedLenders[0]?.partner_name || 'Verified Banking Consortium';
        const actualLender = matchedLenders[0]?.actual_lender || 'Scheduled Commercial Bank';

        // 1. Insert into dedicated student_loan_applications table
        try {
            await db.prepare(`
                INSERT INTO student_loan_applications (
                    id, user_id, applicant_name, email, phone, age,
                    college, course_name, semester, requested_amount,
                    purpose, partner_name, actual_lender, status,
                    eligibility_score, created_at
                ) VALUES (?, ?, ?, ?, ?, 21, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                applicationId,
                effectiveUserId,
                String(applicantName).trim().slice(0, 200),
                email ? String(email).trim().slice(0, 150) : null,
                phone ? String(phone).trim().slice(0, 30) : null,
                String(collegeName).trim().slice(0, 200),
                String(courseName).trim().slice(0, 200),
                String(semester),
                amountNum,
                purpose,
                partnerName,
                actualLender,
                status,
                finalEligibilityScore,
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] student_loan_applications insert:', dbErr.message);
        }

        // 2. Also insert into legacy loan_applications table
        try {
            await db.prepare(`
                INSERT INTO loan_applications (
                    application_id, user_id, applicant_name, email, phone,
                    loan_type, age, credit_score, requested_amount, tenure_months,
                    course_name, institution_name, education_level, purpose,
                    partner_name, actual_lender, eligibility_score, affordability_band,
                    status, consent_recorded, created_at
                ) VALUES (?, ?, ?, ?, ?, 'STUDENT', 21, ?, ?, 60, ?, ?, ?, ?, ?, ?, ?, 'GOOD', ?, 1, ?)
            `).run(
                applicationId,
                effectiveUserId,
                String(applicantName).trim().slice(0, 200),
                email ? String(email).trim().slice(0, 150) : null,
                phone ? String(phone).trim().slice(0, 30) : null,
                creditScore ? Number(creditScore) : null,
                amountNum,
                String(courseName).trim().slice(0, 200),
                String(collegeName).trim().slice(0, 200),
                educationLevel,
                purpose,
                partnerName,
                actualLender,
                finalEligibilityScore,
                status,
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] loan_applications insert:', dbErr.message);
        }

        res.json({
            applicationId,
            status,
            applicantName,
            courseName,
            institutionName: collegeName,
            requestedAmount: amountNum,
            eligibilityScore: finalEligibilityScore,
            creditScoreGuidance: {
                message: 'Optional Credit Bureau Check',
                status: 'CONSENT_PROTECTED',
                note: 'BorrowBeacon does not scrape credit bureaus or demand CIBIL passwords. To check your official credit score without impacting eligibility, use authorized RBI-licensed credit bureaus (CIBIL, Experian, CRIF, Equifax) directly.',
                isSoftEnquiry: true
            },
            suitableLenders: matchedLenders.map(l => ({
                id: l.id,
                partnerName: l.partner_name,
                actualLender: l.actual_lender,
                regulatoryStatus: l.regulatory_status,
                amountRange: `₹${l.min_loan_amount.toLocaleString('en-IN')} – ₹${l.max_loan_amount.toLocaleString('en-IN')}`,
                aprRange: `${l.apr_min}% – ${l.apr_max}% p.a.`,
                tenureRange: `${l.tenure_min} – ${l.tenure_max} months`,
                processingFee: l.processing_fee,
                pros: JSON.parse(l.pros || '[]'),
                cons: JSON.parse(l.cons || '[]'),
                officialPortalUrl: 'https://www.vidyalakshmi.co.in'
            })),
            disclaimer: 'BorrowBeacon provides indicative eligibility guidance based on verified institutional standards. BorrowBeacon is not an RBI-regulated lender and does not approve loans directly. Final sanction requires direct application with the regulated lender.',
            createdAt
        });

    } catch (err) {
        res.status(500).json({ error: 'STUDENT_LOAN_ASSIST_FAILED', message: err.message });
    }
});

/**
 * POST /api/loans/personal-apply
 */
router.post('/personal-apply', optionalAuth, async (req, res) => {
    try {
        const {
            applicantName,
            email,
            phone,
            monthlyIncome,
            employmentType = 'SALARIED',
            existingObligations = 0,
            requestedAmount,
            tenureMonths = 24,
            purpose = 'EMERGENCY_EXPENSE',
            creditScore
        } = req.body || {};

        const effectiveUserId = req.user ? req.user.id : (req.body?.userId || 'guest-user');

        if (!applicantName || !requestedAmount || !monthlyIncome) {
            return res.status(400).json({
                error: 'INVALID_INPUT',
                message: 'Applicant name, monthly income, and requested loan amount are required.'
            });
        }

        const amountNum = Number(requestedAmount);
        const incomeNum = Number(monthlyIncome);
        const obligationsNum = Number(existingObligations) || 0;
        const tenureNum = Number(tenureMonths) || 24;

        if (amountNum <= 0 || incomeNum <= 0) {
            return res.status(400).json({ error: 'INVALID_NUMBERS', message: 'Income and loan amount must be greater than zero.' });
        }

        // Affordability Assessment (DTI)
        const benchmarkApr = 13.5;
        const estimatedEmi = calculateEmi(amountNum, benchmarkApr, tenureNum);
        const totalMonthlyCommitment = obligationsNum + estimatedEmi;
        const dtiRatio = Math.round((totalMonthlyCommitment / incomeNum) * 100);

        let affordabilityBand = 'HEALTHY';
        let affordabilityMessage = 'Low debt burden. Your projected EMI sits comfortably below 35% of monthly net income.';

        if (dtiRatio > 55) {
            affordabilityBand = 'OVERBURDENED';
            affordabilityMessage = 'High financial strain warning: Total debt obligations exceed 55% of monthly income. We recommend reducing the requested loan amount or increasing tenure to avoid distress.';
        } else if (dtiRatio > 40) {
            affordabilityBand = 'MODERATE';
            affordabilityMessage = 'Moderate debt level: Total obligations will account for 40-55% of income. Ensure emergency savings remain intact.';
        }

        // Match verified personal loan partners
        const matchedLenders = await db.prepare(`
            SELECT id, partner_name, app_name, actual_lender, regulatory_status,
                   min_loan_amount, max_loan_amount, tenure_min, tenure_max,
                   apr_min, apr_max, processing_fee, pros, cons
            FROM partner_offers
            WHERE status = 'VERIFIED' AND (LOWER(partner_name) LIKE LOWER('%Personal%') OR LOWER(partner_name) LIKE LOWER('%Flexi%') OR LOWER(partner_name) LIKE LOWER('%Kredit%') OR max_loan_amount >= ?)
            ORDER BY apr_min ASC
            LIMIT 4
        `).all(amountNum);

        const applicationId = 'PER-' + crypto.randomBytes(4).toString('hex').toUpperCase();
        const createdAt = new Date().toISOString();
        const status = 'Enquiry Submitted';

        const partnerName = matchedLenders[0]?.partner_name || 'Verified NBFC Partner';
        const actualLender = matchedLenders[0]?.actual_lender || 'Regulated NBFC';

        // 1. Insert into dedicated personal_loan_applications table
        try {
            await db.prepare(`
                INSERT INTO personal_loan_applications (
                    id, user_id, applicant_name, email, phone,
                    monthly_income, existing_obligations, credit_score,
                    requested_amount, tenure_months, purpose,
                    partner_name, actual_lender, debt_to_income_ratio,
                    affordability_band, status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                applicationId,
                effectiveUserId,
                String(applicantName).trim().slice(0, 200),
                email ? String(email).trim().slice(0, 150) : null,
                phone ? String(phone).trim().slice(0, 30) : null,
                incomeNum,
                obligationsNum,
                creditScore ? Number(creditScore) : null,
                amountNum,
                tenureNum,
                purpose,
                partnerName,
                actualLender,
                dtiRatio,
                affordabilityBand,
                status,
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] personal_loan_applications insert:', dbErr.message);
        }

        // 2. Also insert into legacy loan_applications table
        try {
            await db.prepare(`
                INSERT INTO loan_applications (
                    application_id, user_id, applicant_name, email, phone,
                    loan_type, age, credit_score, requested_amount, tenure_months,
                    monthly_income, existing_obligations, purpose,
                    partner_name, actual_lender, eligibility_score, affordability_band,
                    status, consent_recorded, created_at
                ) VALUES (?, ?, ?, ?, ?, 'PERSONAL', 28, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            `).run(
                applicationId,
                effectiveUserId,
                String(applicantName).trim().slice(0, 200),
                email ? String(email).trim().slice(0, 150) : null,
                phone ? String(phone).trim().slice(0, 30) : null,
                creditScore ? Number(creditScore) : null,
                amountNum,
                tenureNum,
                incomeNum,
                obligationsNum,
                purpose,
                partnerName,
                actualLender,
                Math.max(30, 100 - dtiRatio),
                affordabilityBand,
                status,
                createdAt
            );
        } catch (dbErr) {
            console.warn('[DB WARNING] Could not persist personal loan application:', dbErr.message);
        }

        res.json({
            applicationId,
            status,
            applicantName,
            requestedAmount: amountNum,
            tenureMonths: tenureNum,
            monthlyIncome: incomeNum,
            estimatedMonthlyEmi: estimatedEmi,
            totalInterestPayable: Math.round((estimatedEmi * tenureNum) - amountNum),
            debtToIncomeRatioPct: dtiRatio,
            affordabilityBand,
            affordabilityMessage,
            suitableLenders: matchedLenders.map(l => ({
                id: l.id,
                partnerName: l.partner_name,
                actualLender: l.actual_lender,
                regulatoryStatus: l.regulatory_status,
                amountRange: `₹${l.min_loan_amount.toLocaleString('en-IN')} – ₹${l.max_loan_amount.toLocaleString('en-IN')}`,
                aprRange: `${l.apr_min}% – ${l.apr_max}% p.a.`,
                tenureRange: `${l.tenure_min} – ${l.tenure_max} months`,
                processingFee: l.processing_fee,
                pros: JSON.parse(l.pros || '[]'),
                cons: JSON.parse(l.cons || '[]')
            })),
            disclaimer: 'BorrowBeacon does not provide quick money or encourage unsustainable borrowings. Compare official APRs and only borrow what you can afford to repay.',
            createdAt
        });

    } catch (err) {
        res.status(500).json({ error: 'PERSONAL_LOAN_ASSIST_FAILED', message: err.message });
    }
});

/**
 * GET /api/loans/my-applications
 * Secure endpoint retrieving authenticated user's submitted applications
 */
router.get('/my-applications', requireAuth, async (req, res) => {
    try {
        const studentApps = await db.prepare(`
            SELECT id as applicationId, applicant_name as applicantName, requested_amount as requestedAmount,
                   college, course_name as courseName, semester, purpose, partner_name as partnerName,
                   actual_lender as actualLender, eligibility_score as eligibilityScore,
                   status, created_at as createdAt
            FROM student_loan_applications
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(req.user.id);

        const personalApps = await db.prepare(`
            SELECT id as applicationId, applicant_name as applicantName, requested_amount as requestedAmount,
                   monthly_income as monthlyIncome, tenure_months as tenureMonths, purpose,
                   partner_name as partnerName, actual_lender as actualLender,
                   debt_to_income_ratio as debtToIncomeRatio, affordability_band as affordabilityBand,
                   status, created_at as createdAt
            FROM personal_loan_applications
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(req.user.id);

        res.json({
            success: true,
            user: {
                id: req.user.id,
                email: req.user.email,
                name: req.user.fullName
            },
            studentApplications: studentApps,
            personalApplications: personalApps
        });
    } catch (err) {
        res.status(500).json({ error: 'APPLICATIONS_FETCH_FAILED', message: err.message });
    }
});

/**
 * GET /api/loans/history
 */
router.get('/history', optionalAuth, async (req, res) => {
    try {
        const userId = req.user ? req.user.id : (req.query.userId || 'guest-user');
        const apps = await db.prepare(`
            SELECT application_id, loan_type, applicant_name, requested_amount,
                   institution_name, course_name, partner_name, actual_lender,
                   eligibility_score, affordability_band, status, created_at
            FROM loan_applications
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 25
        `).all(userId);
        res.json(apps);
    } catch (err) {
        res.status(500).json({ error: 'DB_ERROR', message: err.message });
    }
});

module.exports = router;

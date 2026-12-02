const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');

router.get('/', async (req, res) => {
    try {
        const partners = await db.prepare("SELECT * FROM partner_offers WHERE status = 'VERIFIED' ORDER BY apr_min ASC").all();
        res.json(partners);
    } catch (err) {
        res.status(500).json({ error: 'Database error', message: err.message });
    }
});

router.post('/search', async (req, res) => {
    const { minScore, amount, query: searchKeyword } = req.body || {};
    let query = "SELECT * FROM partner_offers WHERE status = 'VERIFIED'";
    const params = [];
    
    if (minScore) {
        query += " AND min_credit_score <= ?";
        params.push(parseInt(minScore, 10) || 0);
    }
    if (amount) {
        query += " AND max_loan_amount >= ?";
        params.push(parseInt(amount, 10) || 0);
    }
    if (searchKeyword && String(searchKeyword).trim()) {
        query += " AND (LOWER(partner_name) LIKE LOWER(?) OR LOWER(actual_lender) LIKE LOWER(?) OR LOWER(app_name) LIKE LOWER(?))";
        const term = `%${String(searchKeyword).trim()}%`;
        params.push(term, term, term);
    }

    try {
        let partners = await db.prepare(query).all(...params);
        // Fallback: if no matches for strict criteria, return general verified partners so user is never stranded
        if (!partners || partners.length === 0) {
            partners = await db.prepare("SELECT * FROM partner_offers WHERE status = 'VERIFIED' LIMIT 4").all();
        }
        res.json(partners);
    } catch (err) {
        res.status(500).json({ error: 'Database error', message: err.message });
    }
});

router.post('/applications', async (req, res) => {
    const {
        applicantName,
        age,
        creditScore,
        amount,
        courseName,
        institutionName,
        purpose,
        partnerName,
        actualLender,
        consent
    } = req.body;

    if (!applicantName || !amount || consent !== true) {
        return res.status(400).json({ error: 'Applicant name, amount, and consent are required' });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({ error: 'A valid loan amount is required' });
    }

    const applicationId = 'LN-' + crypto.randomBytes(5).toString('hex').toUpperCase();
    const createdAt = new Date().toISOString();

    try {
        await db.prepare(`
            INSERT INTO loan_applications (
                application_id, applicant_name, age, credit_score, requested_amount,
                course_name, institution_name, purpose, partner_name, actual_lender,
                status, consent_recorded, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', 1, ?)
        `).run(
            applicationId,
            String(applicantName).trim().slice(0, 200),
            Number.isFinite(Number(age)) ? Number(age) : null,
            Number.isFinite(Number(creditScore)) ? Number(creditScore) : null,
            numericAmount,
            String(courseName || '').trim().slice(0, 200),
            String(institutionName || '').trim().slice(0, 200),
            String(purpose || 'GENERAL').trim().slice(0, 100),
            String(partnerName || '').trim().slice(0, 200),
            String(actualLender || '').trim().slice(0, 200),
            createdAt
        );

        res.status(201).json({
            success: true,
            applicationId,
            status: 'SUBMITTED',
            createdAt,
            message: 'Your demo application was saved. It is not a loan approval.'
        });
    } catch (err) {
        res.status(500).json({ error: 'Database error', message: err.message });
    }
});

router.get('/applications/:id', async (req, res) => {
    try {
        const application = await db.prepare(`
            SELECT application_id, applicant_name, age, credit_score, requested_amount,
                   course_name, institution_name, purpose, partner_name, actual_lender,
                   status, consent_recorded, created_at, reviewed_at
            FROM loan_applications
            WHERE application_id = ?
        `).get(req.params.id);

        if (!application) {
            return res.status(404).json({ error: 'APPLICATION_NOT_FOUND' });
        }
        res.json(application);
    } catch (err) {
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;

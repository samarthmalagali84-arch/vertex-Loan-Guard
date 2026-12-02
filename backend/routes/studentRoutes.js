const express = require('express');
const router = express.Router();
const db = require('../database/database');
const crypto = require('crypto');

router.post('/apply', async (req, res) => {
    const { name, age, college, course, semester, amount, purpose, reason, studentIdFileName } = req.body;
    
    if (!name || !college || !amount) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    if (parseFloat(amount) > 5000) {
        return res.json({
            success: false,
            status: 'REJECTED',
            message: 'Amount exceeds prototype maximum of ₹5,000'
        });
    }

    const appId = 'APP-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const date = new Date().toISOString();
    
    // Demo eligibility engine
    let status = 'DEMO_ELIGIBLE';
    if (age < 18) status = 'REJECTED';
    else if (parseFloat(amount) > 3000 && purpose !== 'Education') status = 'NEEDS_REVIEW';

    try {
        const stmt = db.prepare(`
            INSERT INTO student_requests (application_id, name, age, college, course, semester, student_id_file, requested_amount, purpose, reason, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        await stmt.run(appId, name, parseInt(age) || 0, college, course || '', semester || '', String(studentIdFileName || '').trim().slice(0, 255), parseFloat(amount), purpose, reason, status, date);
        
        let emi = (parseFloat(amount) / 3).toFixed(2);
        
        res.json({ 
            success: true, 
            applicationId: appId, 
            status, 
            amount, 
            demoEmi: emi,
            tenure: '3 months',
            dueDate: new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString()
        });
    } catch (err) {
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;

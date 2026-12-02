const express = require('express');
const router = express.Router();
const { analyzeLoanOffer } = require('../services/loanOfferAnalyser');

/**
 * POST /api/loan-analysis
 * Evaluates loan offer / Key Fact Statement (KFS) terms.
 */
router.post('/', (req, res) => {
    try {
        const body = req.body || {};
        const input = body.rawOfferText || body.offerText || body;
        const analysis = analyzeLoanOffer(input);
        res.json({
            success: true,
            analysis
        });
    } catch (err) {
        res.status(500).json({
            error: 'ANALYSIS_ERROR',
            message: err.message
        });
    }
});

module.exports = router;

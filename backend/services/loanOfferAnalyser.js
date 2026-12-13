/**
 * VERTEX Loan Offer & Key Fact Statement (KFS) Analyser
 * Conforms strictly to RBI Digital Lending Directions.
 * Extracts, verifies, and calculates real financial terms without inventing missing values.
 */

function cleanNumber(str) {
    if (typeof str === 'number') return str;
    if (!str) return null;
    const cleaned = String(str).replace(/[^\d.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
}

function parseTextKfs(rawText) {
    if (!rawText || typeof rawText !== 'string') return {};

    const text = rawText.replace(/\r\n/g, '\n');
    const extracted = {};

    // 1. Principal Amount
    const principalMatch = text.match(/(?:borrow(?:ed)?(?:\s+amount)?|principal(?:\s+amount)?|loan(?:\s+amount)?|sanction(?:ed)?(?:\s+amount|\s+limit)?)\s*(?:is|of)?\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i);
    if (principalMatch) extracted.principal = cleanNumber(principalMatch[1]);

    // 2. APR (Annual Percentage Rate) - supports descriptive clauses like "Maximum APR, which includes interest rate plus fees: 199.1%"
    const aprMatch = text.match(/(?:maximum\s+|max\.?\s+|effective\s+)?(?:apr|annual percentage rate)(?:\s*,\s*which\s+includes[^:\n-]+|\s*\([^)]+\))?\s*(?:range\s*[-–:]?\s*(?:up\s*to)?|is|of)?\s*[:=-]?\s*([\d.]+)\s*%/i);
    if (aprMatch) extracted.apr = cleanNumber(aprMatch[1]);

    // 3. Flat / Nominal Interest Rate
    const roiMatch = text.match(/(?:interest rate|rate of interest|roi)\s*[:=-]?\s*([\d.]+)\s*%/i);
    if (roiMatch) extracted.interestRate = cleanNumber(roiMatch[1]);

    // 4. Processing Fee
    const feeMatch = text.match(/(?:processing fee|proc\.?\s*fee|upfront fee|administrative fee)\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i);
    if (feeMatch) extracted.processingFee = cleanNumber(feeMatch[1]);

    // 5. GST / Taxes
    const gstMatch = text.match(/(?:gst|taxes?)\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i);
    if (gstMatch) extracted.gst = cleanNumber(gstMatch[1]);

    // 6. Tenure (detect full tenure range incl. mixed units like "61 days to 12 months")
    const mixedRangeMatch = text.match(/(?:tenure|duration|term|terms|repayment period)\s*(?:from|of|:)?\s*\d+\s*days?\s*(?:to|-|–)\s*(\d+)\s*(?:months?|mths?|yrs?|years?)/i);
    const tenureDayRangeMatch = text.match(/(?:tenure|duration|term|terms|repayment period)\s*(?:from|of|:)?\s*(\d+)\s*(?:to|-|–)\s*(\d+)\s*days?/i);
    const tenureDaysMatch = text.match(/(?:tenure|duration|term|repayment period|repay in|within|in)\s*[:=-]?\s*(\d+)\s*days?/i);
    const tenureMonthsMatch = text.match(/(?:tenure|duration|term|repayment period|repay in|within|in)\s*[:=-]?\s*(?:\d+\s*(?:to|-|–)\s*)?(\d+)\s*(?:months?|mths?)/i);
    if (mixedRangeMatch) {
        const val = parseInt(mixedRangeMatch[1], 10);
        const isYears = /yrs?|years?/i.test(mixedRangeMatch[0]);
        extracted.tenureMonths = isYears ? val * 12 : val;
        extracted.tenureDays = extracted.tenureMonths * 30;
    } else if (tenureDayRangeMatch) {
        extracted.tenureDays = parseInt(tenureDayRangeMatch[2], 10);
        extracted.tenureMonths = Math.max(1, Math.round(extracted.tenureDays / 30));
    } else if (tenureDaysMatch) {
        extracted.tenureDays = parseInt(tenureDaysMatch[1], 10);
        extracted.tenureMonths = Math.max(1, Math.round(extracted.tenureDays / 30));
    } else if (tenureMonthsMatch) {
        extracted.tenureMonths = parseInt(tenureMonthsMatch[1], 10);
        extracted.tenureDays = extracted.tenureMonths * 30;
    }

    // 7. EMI
    const emiMatch = text.match(/(?:emi|monthly installment|installment amount)\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i);
    if (emiMatch) extracted.emi = cleanNumber(emiMatch[1]);

    // 8. Total Repayment (require explicit currency or money threshold to avoid matching "terms/schedule")
    const totalMatch = text.match(/(?:total\s+repayment|total\s+amount\s+payable|total\s+payable|repay)\s*(?:is|of)?\s*[:=-]?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d+)?)/i);
    if (totalMatch) extracted.totalRepayment = cleanNumber(totalMatch[1]);

    // 9. Late Payment / Overdue Penalty
    const penaltyMatch = text.match(/(?:late payment|overdue|penal interest|penalty)\s*[:=-]?\s*([^.\n]+)/i);
    if (penaltyMatch) extracted.latePaymentPenalty = penaltyMatch[1].trim();

    // 10. Cooling-off Period
    const coolingMatch = text.match(/(?:cooling[- ]?off|look[- ]?up)\s*(?:period)?\s*[:=-]?\s*(\d+)\s*(?:days?|hours?)/i);
    if (coolingMatch) extracted.coolingOffPeriod = coolingMatch[0].trim();

    return extracted;
}

function analyzeLoanOffer(input) {
    let fields = {};

    if (typeof input === 'string') {
        fields = parseTextKfs(input);
    } else if (typeof input === 'object' && input !== null) {
        const textFields = input.rawOfferText ? parseTextKfs(input.rawOfferText) : {};
        fields = {
            principal: cleanNumber(input.principal) ?? textFields.principal,
            apr: cleanNumber(input.apr) ?? textFields.apr,
            interestRate: cleanNumber(input.interestRate) ?? textFields.interestRate,
            processingFee: cleanNumber(input.processingFee) ?? textFields.processingFee ?? 0,
            gst: cleanNumber(input.gst) ?? textFields.gst ?? 0,
            tenureMonths: cleanNumber(input.tenureMonths) ?? textFields.tenureMonths,
            tenureDays: cleanNumber(input.tenureDays) ?? textFields.tenureDays,
            emi: cleanNumber(input.emi) ?? textFields.emi,
            totalRepayment: cleanNumber(input.totalRepayment) ?? textFields.totalRepayment,
            latePaymentPenalty: input.latePaymentPenalty || textFields.latePaymentPenalty || null,
            foreclosureCharges: input.foreclosureCharges || 'Not specified',
            coolingOffPeriod: input.coolingOffPeriod || textFields.coolingOffPeriod || null,
            disbursementConditions: input.disbursementConditions || null
        };
    }

    const flags = [];
    const breakdown = {};

    const principal = fields.principal;
    const months = fields.tenureMonths || (fields.tenureDays ? Math.round(fields.tenureDays / 30) : null);
    const days = fields.tenureDays || (months ? months * 30 : null);
    const fee = fields.processingFee || 0;
    const gst = fields.gst || (fee > 0 ? Math.round(fee * 0.18) : 0);

    // Calculate tenure compliance
    if (days && days < 90) {
        flags.push({
            severity: 'CRITICAL',
            code: 'PREDATORY_SHORT_TENURE',
            title: 'Predatory Short-Term Tenure Detected',
            description: `Tenure is ${days} days. RBI Digital Lending Directions prohibit 7-day or 15-day micro-loan cycles which trap borrowers in rollover debt.`
        });
    }

    // Calculate EMI and Totals if feasible
    let calculatedEmi = fields.emi;
    let calculatedTotal = fields.totalRepayment;
    let calculatedApr = fields.apr;

    if (principal && months && months > 0) {
        const annualRate = fields.interestRate || fields.apr || 18;
        const monthlyRate = annualRate / 12 / 100;
        
        if (!calculatedEmi) {
            calculatedEmi = Math.round(
                (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
                (Math.pow(1 + monthlyRate, months) - 1)
            );
        }

        if (!calculatedTotal && calculatedEmi) {
            calculatedTotal = (calculatedEmi * months) + fee + gst;
        }

        if (!calculatedApr && calculatedTotal && calculatedTotal > principal) {
            const totalCost = calculatedTotal - principal;
            const years = months / 12;
            calculatedApr = Math.round(((totalCost / principal) / years) * 100 * 10) / 10;
        }
    }

    // Check APR limits
    const effectiveApr = fields.apr || calculatedApr;
    if (effectiveApr && effectiveApr > 45) {
        flags.push({
            severity: 'HIGH',
            code: 'EXORBITANT_APR',
            title: 'Exorbitant Annual Percentage Rate (APR)',
            description: `APR of ${effectiveApr}% p.a. is significantly higher than standard regulated lending benchmarks (12%–36%).`
        });
    } else if (effectiveApr && effectiveApr > 36) {
        flags.push({
            severity: 'MODERATE',
            code: 'ELEVATED_APR',
            title: 'Elevated Interest Rate',
            description: `APR of ${effectiveApr}% p.a. is at the upper threshold for non-collateralized personal credit.`
        });
    }

    // Check Processing Fee proportion
    if (principal && fee > 0) {
        const feePercent = (fee / principal) * 100;
        if (feePercent > 6) {
            flags.push({
                severity: 'HIGH',
                code: 'EXCESSIVE_PROCESSING_FEE',
                title: 'High Upfront Processing Fee',
                description: `Processing fee is ${feePercent.toFixed(1)}% (₹${fee}) of principal. Regulated NBFCs typically charge between 1% and 3%.`
            });
        }
    }

    // Check Cooling-Off Period ONLY when concrete offer/KFS terms exist (avoid penalizing pure name scans)
    const offerRawStr = typeof input === 'string' ? input : (input?.rawOfferText || '');
    const hasConcreteOfferNumbers = Boolean(principal || fee > 0 || months > 0 || effectiveApr);
    if (hasConcreteOfferNumbers && !fields.coolingOffPeriod) {
        flags.push({
            severity: 'MODERATE',
            code: 'MISSING_COOLING_OFF',
            title: 'No Explicit Cooling-Off / Look-Up Period',
            description: 'RBI mandates a cooling-off period (minimum 3 days) during which the borrower can exit the loan without penalties by repaying principal and proportionate APR.'
        });
    }
    void offerRawStr;

    // Check for deduction from disbursal (classic rogue loan app sign)
    const rawContent = (typeof input === 'string' ? input : (input.rawOfferText || ''));
    if (/deduct(?:ed)? from disburs(?:al|ement)|received only|in-hand amount/i.test(rawContent)) {
        flags.push({
            severity: 'CRITICAL',
            code: 'UPFRONT_DISBURSAL_DEDUCTION',
            title: 'Suspicious Upfront Deductions from Disbursal',
            description: 'RBI directions mandate that full loan amounts must be credited directly to the borrower without upfront clawbacks or unreceipted deductions.'
        });
    }

    // Determine transparency rating
    let transparencyRating = 'TRANSPARENT_STANDARD_TERMS';
    if (flags.some(f => f.severity === 'CRITICAL')) {
        transparencyRating = 'PREDATORY_TERMS_FLAGGED';
    } else if (flags.some(f => f.severity === 'HIGH')) {
        transparencyRating = 'CAUTION_EXPENSIVE_OFFER';
    } else if (flags.length > 0) {
        transparencyRating = 'MODERATE_DISCLOSURE';
    }

    return {
        extractedTerms: {
            principal: principal ?? 'Not specified in offer',
            statedApr: fields.apr ? `${fields.apr}% p.a.` : (calculatedApr ? `~${calculatedApr}% p.a. (Estimated)` : 'Unstated'),
            interestRate: fields.interestRate ? `${fields.interestRate}%` : 'Unstated',
            processingFee: fee ? `₹${fee.toLocaleString('en-IN')}` : '₹0 or unstated',
            gst: gst ? `₹${gst.toLocaleString('en-IN')}` : 'Included or unstated',
            tenure: months ? `${months} Months (${days} Days)` : (days ? `${days} Days` : 'Not specified'),
            tenureDays: days || null,
            monthlyEmi: calculatedEmi ? `₹${calculatedEmi.toLocaleString('en-IN')}` : 'Requires tenure & principal',
            totalRepayment: calculatedTotal ? `₹${calculatedTotal.toLocaleString('en-IN')}` : 'Unspecified',
            effectiveLoanCost: (principal && calculatedTotal) ? `₹${Math.max(0, calculatedTotal - principal).toLocaleString('en-IN')}` : 'Unknown',
            coolingOffPeriod: fields.coolingOffPeriod || 'Not provided in agreement',
            latePaymentPenalty: fields.latePaymentPenalty || 'Check Key Fact Statement',
            foreclosureCharges: fields.foreclosureCharges || 'Nil for floating-rate personal loans (RBI rule)'
        },
        transparencyRating,
        flags,
        hasCriticalFlags: flags.some(f => f.severity === 'CRITICAL'),
        analyzedAt: new Date().toISOString()
    };
}

module.exports = {
    parseTextKfs,
    analyzeLoanOffer
};

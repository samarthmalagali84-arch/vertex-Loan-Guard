/**
 * Review, Fake-5★ Padding, Unhappy-Customer & Term Deception Analyzer
 * Evaluates Play Store descriptions, KFS offers, rating histograms, and full helpful/newest reviews to detect:
 * 1. KYC Data-Harvesting & Uncredited-Loan Traps (collects Aadhaar/PAN/selfie -> "not verified" / shows "disbursed" without credit)
 * 2. High-Cost / Hidden-Deduction Predatory Apps (extreme APR >= 60%, upfront cuts, daily escalating EMI/penalties)
 * 3. Fake 5-Star Review Padding Masking Unhappy Customers (75%+ 1-2 word bot fluff paired with >55% negative detailed reviews)
 */

const DOC_TOKENS_RE = /\b(kyc|aadhaa?r|pan\s*card|pan|selfie|bank\s*(?:account|detail|statement|passbook)|document(?:s)?|personal\s*(?:detail|data|info)|detail(?:s)?|contact(?:s)?|permission(?:s)?)\b/i;
const REJECT_HARVEST_TOKENS_RE = /\b(not\s*verif(?:y|ied)|verif(?:y|ication)\s*fail(?:ed|s)?|reject(?:ed|s|ion)?|declin(?:ed|s)?|not\s*eligible|ineligible|no\s*loan|loan\s*not\s*(?:approved|sanctioned|given|disbursed|credit(?:ed)?)|never\s*gives?\s*loan|didn'?t\s*give\s*(?:any\s*)?loan|just\s*(?:taking|collecting|stealing|copying)\s*(?:our\s*)?(?:data|details|documents|info)|only\s*(?:collect|take|steal).{0,25}(?:data|details|documents)|data\s*(?:harvest|theft|chor|leak|misuse|sell(?:ing)?)|selling\s*(?:my|our)\s*(?:data|number|details)|spam\s*calls?|unsolicited\s*calls?)\b/i;
const DIRECT_KYC_TRAP_RE = /(?:took|take|taken|collected|submitted|uploaded|entered|filled)\s+(?:all|my|our|full|every)?\s*(?:kyc|aadhaa?r|pan|bank|personal)?\s*(?:details|documents|data|info).{0,70}(?:not\s*verif|reject|declin|no\s*loan|not\s*eligible|spam|theft|chor|waste)|(?:after|once)\s+(?:taking|collecting|submitting|uploading)\s+(?:all\s+)?(?:details|documents|kyc).{0,70}(?:reject|not\s*verif|no\s*loan|not\s*approv|blocked|data)/i;
const UNCREDITED_DISBURSAL_RE = /(?:disbursement\s*done|disbursed|approved).{0,80}(?:never\s*receiv|not\s*(?:been\s*)?(?:credit|receiv|disburs)|still\s*not\s*credit|without\s*disburs)|(?:amount|money|loan).{0,45}(?:not\s*(?:credit|receiv|disburs)|has\s*not\s*been\s*credit|hasn'?t\s*been\s*credit).{0,80}(?:showing\s*(?:an\s*)?emi|repayment\s*(?:due|schedule|option)|ask(?:ing)?\s*for\s*repayment|emi\s*due|10\s*days|15\s*days|20\s*days|48\s*hours)/i;

const DEDUCTION_TRAP_RE = /(?:deduct(?:ed|ion|s)?|disburs(?:ed|ing)\s*only|credit(?:ed|s)?\s*only|receiv(?:ed|ing)\s*only|got\s*only|transfer(?:red)?\s*only|in[- ]?hand\s*(?:amount)?).{0,55}(?:out\s*of\s*(?:rs\.?|inr|₹)?\s*\d+|loan\s*amount|from\s*(?:rs\.?|inr|₹)?\s*\d+|less\s*(?:loan|amount|money)|half|very\s*low|\b[2-6]\d\s*%)/i;
const REFERRAL_GAMIFICATION_RE = /\b(coins?|scratch\s*card|referral|reward\s*points?|cashback|spin\s*wheel)\b/i;
const HIGH_COST_TERMS_RE = /(?:very\s*high|extremely\s*high|huge|heavy|too\s*much|exorbitant|extortion(?:ate)?|double|triple|crazy|unfair|hidden|excessive|loot(?:ing)?|ridiculous)\s+(?:interest|charges?|fees?|processing\s*fee|penalty|penalties|gst|rate)|charging\s*(?:\d[\d,]*\s*(?:in|as)?\s*interest|double|too\s*much|\b[4-9]\d\s*%|\b1\d\d\s*%)|keep\s*on\s*increasing\s*(?:your\s*)?emi|repay(?:ment)?\s*(?:is|was)?\s*(?:double|almost\s*double)|(?:\b[4-9]\d|\b[1-9]\d\d)\s*%\s*(?:interest|fee|charge|deduct|apr)|7\s*days?\s*(?:loan|repay|tenure)|15\s*days?\s*(?:loan|repay|tenure)/i;
const PREDATORY_PENALTY_RE = /(?:penalty|late\s*fee|overdue\s*charge|bounce\s*charge|increasing\s*your\s*emi).{0,40}(?:every\s*day|daily|per\s*day|huge|double|more\s*than\s*(?:loan|principal)|extort)/i;

const HARASSMENT_RE = /\b(harr?ass?(?:ing|ment|ed)?|threat(?:en(?:ing)?|s)?|blackmail|abusi(?:ve|ng)|extort(?:ion)?|morph(?:ed)?|nude|calling\s*(?:my|all)?\s*contacts?|100\s*calls?\s*(?:a|per)\s*day|non[- ]?stop\s*calls?|mental\s*(?:torture|harassment))\b/i;
const PAID_REVIEW_RE = /\b(paid\s*reviews?|fake\s*reviews?|bought\s*reviews?|ai\s*reviews?|bot\s*reviews?|beware\s*of\s*(?:purchased|fake)\s*reviews?)\b/i;

/**
 * Inspects Google Play rating histogram for astroturf polarization masking heavy 1-star complaints.
 */
function analyzeHistogramSkew(playData) {
    const histogram = playData && playData.histogram;
    if (!histogram || typeof histogram !== 'object') {
        return {
            hasHistogram: false,
            totalRatings: 0,
            oneStarCount: 0,
            oneStarPct: 0,
            lowStarPct: 0,
            fiveStarPct: 0,
            ratingSkewAlert: false,
            skewReason: null
        };
    }

    const c1 = Number(histogram['1'] || 0);
    const c2 = Number(histogram['2'] || 0);
    const c3 = Number(histogram['3'] || 0);
    const c4 = Number(histogram['4'] || 0);
    const c5 = Number(histogram['5'] || 0);
    const totalRatings = c1 + c2 + c3 + c4 + c5;

    if (totalRatings < 20) {
        return {
            hasHistogram: false,
            totalRatings,
            oneStarCount: c1,
            oneStarPct: 0,
            lowStarPct: 0,
            fiveStarPct: 0,
            ratingSkewAlert: false,
            skewReason: null
        };
    }

    const oneStarPct = Math.round((c1 / totalRatings) * 1000) / 10;
    const lowStarPct = Math.round(((c1 + c2) / totalRatings) * 1000) / 10;
    const midStarPct = ((c2 + c3 + c4) / totalRatings) * 100;
    const fiveStarPct = Math.round((c5 / totalRatings) * 1000) / 10;
    const avgScore = Number(playData.score || 0);

    const polarizedU = avgScore >= 3.8 && oneStarPct >= 18 && midStarPct <= 14;
    const elevatedOneStar = oneStarPct >= 22 || lowStarPct >= 30;
    const ratingSkewAlert = Boolean(polarizedU || elevatedOneStar);

    let skewReason = null;
    if (ratingSkewAlert) {
        skewReason = avgScore >= 3.8
            ? `Inflated rating warning: ${avgScore.toFixed(1)}★ store average masks ${oneStarPct}% 1-star reviews (${c1.toLocaleString('en-IN')} complaints).`
            : `High negative rating volume: ${oneStarPct}% 1-star ratings (${lowStarPct}% 1–2★ overall).`;
    }

    return {
        hasHistogram: true,
        totalRatings,
        oneStarCount: c1,
        oneStarPct,
        lowStarPct,
        fiveStarPct,
        ratingSkewAlert,
        skewReason
    };
}

/**
 * Evaluates disclosed fees/APR/tenure from Play Store description or standalone user offer text.
 */
function analyzeDisclosedCostSignals(rawOfferAnalysis, playDescAnalysis, isVerifiedLender = false) {
    const descFlags = (playDescAnalysis && Array.isArray(playDescAnalysis.flags)) ? playDescAnalysis.flags : [];
    const offerFlags = (rawOfferAnalysis && Array.isArray(rawOfferAnalysis.flags)) ? rawOfferAnalysis.flags : [];

    const descAprMatch = playDescAnalysis?.extractedTerms?.statedApr
        ? parseFloat(String(playDescAnalysis.extractedTerms.statedApr).replace(/[^\d.-]/g, ''))
        : null;
    const descTenureDays = playDescAnalysis?.extractedTerms?.tenureDays ? Number(playDescAnalysis.extractedTerms.tenureDays) : null;
    const shortCycleOnly = Boolean(
        descTenureDays !== null && descTenureDays <= 45 &&
        !(playDescAnalysis?.extractedTerms?.tenure && /\b(?:6|12|18|24|36|48|60)\s*months?\b/i.test(String(playDescAnalysis.extractedTerms.tenure)))
    );

    const descExtremeCost = Boolean(
        shortCycleOnly ||
        (!isVerifiedLender && descFlags.some(f => f.code === 'PREDATORY_SHORT_TENURE')) ||
        descFlags.some(f => f.code === 'UPFRONT_DISBURSAL_DEDUCTION') ||
        (descAprMatch !== null && !Number.isNaN(descAprMatch) && descAprMatch >= 60)
    );

    const offerHighCost = Boolean(
        offerFlags.some(f => ['PREDATORY_SHORT_TENURE', 'UPFRONT_DISBURSAL_DEDUCTION', 'EXORBITANT_APR', 'EXCESSIVE_PROCESSING_FEE'].includes(f.code))
    );

    return {
        descExtremeCost,
        offerHighCost,
        descAprMatch: (descAprMatch !== null && !Number.isNaN(descAprMatch)) ? descAprMatch : null
    };
}

/**
 * Evaluates whether recent detailed user reviews indicate widespread unhappiness masked by 1-word 5★ bot fluff.
 */
function analyzeDetailedCustomerSentiment(playReviews) {
    const arr = Array.isArray(playReviews) ? playReviews.filter(Boolean) : [];
    if (arr.length === 0) {
        return {
            sampleCount: 0,
            oneTwoPct: 0,
            shortFiveStarPctOf5: 0,
            detailedCount: 0,
            detailedNegCount: 0,
            detailedNegPct: 0,
            detailedAvg: null,
            harassmentCount: 0,
            paidReviewCount: 0,
            unhappyOrPaddedAlert: false
        };
    }

    const scored = arr.filter(r => typeof (r.score ?? r.rating) === 'number' && Number(r.score ?? r.rating) > 0);
    const fiveStar = scored.filter(r => Number(r.score ?? r.rating) === 5);
    const shortFiveStar = fiveStar.filter(r => String(r.text || r.content || '').trim().length <= 22);
    const oneTwo = scored.filter(r => Number(r.score ?? r.rating) <= 2);

    const detailed = arr.filter(r => String(r.text || r.content || '').trim().length >= 40);
    const detailedScored = detailed.filter(r => Number(r.score ?? r.rating) > 0);
    const detailedNeg = detailedScored.filter(r => Number(r.score ?? r.rating) <= 2);

    const detailedAvg = detailedScored.length > 0
        ? Math.round((detailedScored.reduce((a, b) => a + Number(b.score ?? b.rating), 0) / detailedScored.length) * 100) / 100
        : null;
    const detailedNegPct = detailedScored.length > 0
        ? Math.round((detailedNeg.length / detailedScored.length) * 100)
        : 0;
    const oneTwoPct = scored.length > 0
        ? Math.round((oneTwo.length / scored.length) * 100)
        : 0;
    const shortFiveStarPctOf5 = fiveStar.length > 0
        ? Math.round((shortFiveStar.length / fiveStar.length) * 100)
        : 0;

    let harassmentCount = 0;
    let paidReviewCount = 0;
    for (const r of arr) {
        const text = String(r.text || r.content || '').trim();
        const star = Number(r.score ?? r.rating ?? 0);
        if ((star === 0 || star <= 3) && HARASSMENT_RE.test(text)) harassmentCount++;
        if ((star === 0 || star <= 3) && PAID_REVIEW_RE.test(text)) paidReviewCount++;
    }

    const astroturfDivergence = Boolean(
        detailedScored.length >= 6 &&
        detailedNegPct >= 55 &&
        detailedAvg !== null && detailedAvg <= 2.65 &&
        (shortFiveStarPctOf5 >= 72 || oneTwoPct >= 20)
    );
    const highDetailedDissatisfaction = Boolean(
        detailedScored.length >= 10 &&
        detailedNegPct >= 65 &&
        detailedAvg !== null && detailedAvg <= 2.40
    );
    const unhappyOrPaddedAlert = Boolean(
        astroturfDivergence ||
        highDetailedDissatisfaction ||
        harassmentCount >= 2 ||
        paidReviewCount >= 2
    );

    return {
        sampleCount: arr.length,
        oneTwoPct,
        shortFiveStarPctOf5,
        detailedCount: detailedScored.length,
        detailedNegCount: detailedNeg.length,
        detailedNegPct,
        detailedAvg,
        harassmentCount,
        paidReviewCount,
        unhappyOrPaddedAlert
    };
}

/**
 * Detects KYC data-harvesting, uncredited loans, high-cost hidden fees, and fake-5★ review padding.
 */
function analyzeStoreDeception({
    playData = null,
    playReviews = [],
    newestReviews = null,
    playDescAnalysis = null,
    rawOfferAnalysis = null,
    mlReviewsResult = null,
    isVerifiedLender = false
}) {
    const histogramStats = analyzeHistogramSkew(playData);
    const costDisclosures = analyzeDisclosedCostSignals(rawOfferAnalysis, playDescAnalysis, isVerifiedLender);
    // Use chronological NEWEST reviews for unbiased star-padding / customer-happiness metrics
    // (avoid HELPFULNESS-sorted long 1-star rants skewing healthy large apps like KreditBee or TrueBalance)
    const sentimentSample = (Array.isArray(newestReviews) && newestReviews.length > 0) ? newestReviews : playReviews;
    const detailedStats = analyzeDetailedCustomerSentiment(sentimentSample);

    const kycHarvestHits = [];
    const uncreditedHits = [];
    const highCostHits = [];

    for (const review of Array.isArray(playReviews) ? playReviews : []) {
        const text = String(review && (review.text || review.content) || '').trim();
        if (!text || text.length < 15) continue;
        const star = Number(review && (review.score ?? review.rating) || 0);
        if (star > 3) continue;

        const hasDocAndReject = DOC_TOKENS_RE.test(text) && REJECT_HARVEST_TOKENS_RE.test(text);
        if (DIRECT_KYC_TRAP_RE.test(text) || hasDocAndReject) {
            kycHarvestHits.push({ score: star || null, excerpt: text.slice(0, 180) });
        }

        if (UNCREDITED_DISBURSAL_RE.test(text)) {
            uncreditedHits.push({ score: star || null, excerpt: text.slice(0, 180) });
        }

        const isGamificationNote = REFERRAL_GAMIFICATION_RE.test(text) && !/\b(loan|interest|emi|processing\s*fee|repay)\b/i.test(text);
        if (!isGamificationNote && (DEDUCTION_TRAP_RE.test(text) || HIGH_COST_TERMS_RE.test(text) || PREDATORY_PENALTY_RE.test(text))) {
            highCostHits.push({ score: star || null, excerpt: text.slice(0, 180) });
        }
    }

    const totalTrapHits = kycHarvestHits.length + uncreditedHits.length;
    const sampleSize = Math.max(1, (Array.isArray(playReviews) ? playReviews.length : 0) || detailedStats.sampleCount);
    const trapRate = totalTrapHits / sampleSize;
    const costRate = highCostHits.length / sampleSize;
    const isLargeSample = sampleSize >= 25;
    const playScoreNum = Number(playData && playData.score || 0);

    // Verified RBI CIMS/DLA regulated lenders with strong macro Play Store health (>=4.0★, >=10k ratings, <15% 1★)
    // naturally attract short "Good" 5★ reviews alongside detailed rejection/support gripes; do not conflate normal
    // regulated KYC rejections or stray complaints with unverified 7-day extortion scams unless abuse is sustained.
    const isHealthyVerifiedMacro = Boolean(
        isVerifiedLender &&
        isLargeSample &&
        histogramStats.hasHistogram &&
        histogramStats.totalRatings >= 10000 &&
        !histogramStats.ratingSkewAlert &&
        histogramStats.oneStarPct < 15 &&
        playScoreNum >= 4.0
    );

    // Also include harassment/paid-review counts across full combined corpus (helpful+newest) for explicit bad-actor detections
    let combinedHarassCount = 0;
    let combinedPaidReviewCount = 0;
    for (const r of Array.isArray(playReviews) ? playReviews : []) {
        const text = String(r && (r.text || r.content) || '').trim();
        const star = Number(r && (r.score ?? r.rating) || 0);
        if ((star === 0 || star <= 3) && HARASSMENT_RE.test(text)) combinedHarassCount++;
        if ((star === 0 || star <= 3) && PAID_REVIEW_RE.test(text)) combinedPaidReviewCount++;
    }

    const mlAdvanceFeeCount = mlReviewsResult && mlReviewsResult.success ? Number(mlReviewsResult.advance_fee_count || 0) : 0;
    const mlHarassCount = mlReviewsResult && mlReviewsResult.success ? Number(mlReviewsResult.harassment_count || 0) : 0;

    // For RBI-verified large-sample apps (like TrueBalance with 3.7% total 1★ and <2% stray gripes),
    // require EITHER meaningful complaint concentration (>=2.5% sample rate) OR unhealthy macro signals
    const verifiedMacroConcern = Boolean(
        !isVerifiedLender ||
        !isLargeSample ||
        histogramStats.ratingSkewAlert ||
        histogramStats.oneStarPct >= 10 ||
        detailedStats.unhappyOrPaddedAlert
    );

    const kycDataHarvestFlag = Boolean(
        isHealthyVerifiedMacro
            ? (uncreditedHits.length >= 4 || totalTrapHits >= 12 || trapRate >= 0.12)
            : (isVerifiedLender
                ? (totalTrapHits >= 2 && (trapRate >= 0.025 || totalTrapHits >= 4 || (verifiedMacroConcern && totalTrapHits >= 2)))
                : (totalTrapHits >= 1))
    );

    const highCostPredatoryFlag = Boolean(
        costDisclosures.descExtremeCost ||
        costDisclosures.offerHighCost ||
        (isHealthyVerifiedMacro
            ? (highCostHits.length >= 4 ||
                (highCostHits.length >= 3 && (detailedStats.shortFiveStarPctOf5 >= 85 || detailedStats.detailedNegPct >= 66)) ||
                mlAdvanceFeeCount >= 8)
            : ((isVerifiedLender
                ? (highCostHits.length >= 2 && (costRate >= 0.025 || highCostHits.length >= 4 || (verifiedMacroConcern && highCostHits.length >= 2)))
                : (highCostHits.length >= 1)) ||
                (mlAdvanceFeeCount >= (isVerifiedLender ? 3 : 1) && verifiedMacroConcern)))
    );

    const unhappyOrPaddedReviewsFlag = Boolean(
        isHealthyVerifiedMacro
            ? ((detailedStats.detailedCount >= 12 && detailedStats.detailedNegPct >= 80 && detailedStats.detailedAvg !== null && detailedStats.detailedAvg <= 1.9) ||
                combinedPaidReviewCount >= 5 ||
                combinedHarassCount >= 6 ||
                mlHarassCount >= 8)
            : (detailedStats.unhappyOrPaddedAlert ||
                (combinedPaidReviewCount >= 2) ||
                (combinedHarassCount >= 2 && (!isVerifiedLender || !isLargeSample || combinedHarassCount >= 3 || histogramStats.oneStarPct >= 10 || detailedStats.detailedNegPct >= 50)) ||
                (mlHarassCount >= 4 && verifiedMacroConcern))
    );

    const isGoodRatingMaskingScam = Boolean(
        kycDataHarvestFlag ||
        highCostPredatoryFlag ||
        unhappyOrPaddedReviewsFlag ||
        histogramStats.ratingSkewAlert
    );

    const severeDeception = Boolean(
        costDisclosures.descExtremeCost ||
        costDisclosures.offerHighCost ||
        combinedHarassCount >= (isHealthyVerifiedMacro ? 6 : 3) ||
        (kycDataHarvestFlag && highCostPredatoryFlag) ||
        (unhappyOrPaddedReviewsFlag && (kycDataHarvestFlag || highCostPredatoryFlag)) ||
        totalTrapHits >= (isHealthyVerifiedMacro ? 12 : 5) ||
        highCostHits.length >= (isHealthyVerifiedMacro ? 10 : 5) ||
        (!isVerifiedLender && (kycDataHarvestFlag || highCostPredatoryFlag)) ||
        (histogramStats.ratingSkewAlert && (kycDataHarvestFlag || highCostPredatoryFlag))
    );

    const findings = [];
    if (histogramStats.skewReason) {
        findings.push(histogramStats.skewReason);
    }
    if (costDisclosures.descExtremeCost && costDisclosures.descAprMatch) {
        findings.push(
            `Extreme Cost Disclosure: App store terms list maximum APR of ${costDisclosures.descAprMatch}% p.a., far above typical 12%–36% personal credit ranges.`
        );
    }
    if (unhappyOrPaddedReviewsFlag) {
        const parts = [];
        if (detailedStats.detailedCount >= 6 && detailedStats.detailedNegPct >= 55) {
            parts.push(`${detailedStats.detailedNegPct}% of detailed user reviews (${detailedStats.detailedNegCount}/${detailedStats.detailedCount}) are 1–2★ (avg ${detailedStats.detailedAvg}★)`);
        }
        if (detailedStats.shortFiveStarPctOf5 >= 72) {
            parts.push(`${detailedStats.shortFiveStarPctOf5}% of newest 5★ ratings are 1–2 word generic comments`);
        }
        if (detailedStats.harassmentCount > 0) {
            parts.push(`${detailedStats.harassmentCount} report(s) allege aggressive recovery calls or harassment`);
        }
        if (detailedStats.paidReviewCount > 0) {
            parts.push(`${detailedStats.paidReviewCount} report(s) allege paid/fake reviews`);
        }
        if (parts.length > 0) {
            findings.push(`Customer Dissatisfaction / Review Padding Warning: ${parts.join('; ')}.`);
        }
    }
    if (kycDataHarvestFlag) {
        findings.push(
            `KYC / Uncredited Disbursement Trap (${totalTrapHits} review report${totalTrapHits === 1 ? '' : 's'}): Users report Aadhaar/PAN collection with unexplained rejection OR showing "disbursed"/EMI due without crediting funds.`
        );
    }
    if (highCostPredatoryFlag && highCostHits.length > 0) {
        findings.push(
            `High-Cost / Hidden Fee Complaints (${highCostHits.length} review report${highCostHits.length === 1 ? '' : 's'}): Users report excessive interest rates, upfront fee cuts, or escalating penalties.`
        );
    }

    let deceptionScoreBoost = 0;
    if (kycDataHarvestFlag) deceptionScoreBoost += totalTrapHits >= 3 ? 26 : 18;
    if (highCostPredatoryFlag) deceptionScoreBoost += (costDisclosures.descExtremeCost || costDisclosures.offerHighCost || highCostHits.length >= 3) ? 28 : 18;
    if (unhappyOrPaddedReviewsFlag) deceptionScoreBoost += (detailedStats.harassmentCount >= 2 || (detailedStats.shortFiveStarPctOf5 >= 72 && detailedStats.detailedNegPct >= 55)) ? 26 : 18;
    if (histogramStats.ratingSkewAlert) deceptionScoreBoost += 10;
    deceptionScoreBoost = Math.min(55, deceptionScoreBoost);

    return {
        isGoodRatingMaskingScam,
        kycDataHarvestFlag,
        highCostPredatoryFlag,
        unhappyOrPaddedReviewsFlag,
        severeDeception,
        kycHarvestCount: totalTrapHits,
        uncreditedCount: uncreditedHits.length,
        highCostCount: highCostHits.length,
        harassmentCount: detailedStats.harassmentCount,
        paidReviewCount: detailedStats.paidReviewCount,
        detailedStats,
        kycSampleExcerpts: [...uncreditedHits, ...kycHarvestHits].slice(0, 2).map(h => h.excerpt),
        highCostSampleExcerpts: highCostHits.slice(0, 2).map(h => h.excerpt),
        histogramStats,
        ratingSkewAlert: histogramStats.ratingSkewAlert,
        costDisclosures,
        deceptionScoreBoost,
        findings
    };
}

module.exports = {
    analyzeHistogramSkew,
    analyzeDetailedCustomerSentiment,
    analyzeStoreDeception
};

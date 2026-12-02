const evidenceLinkingService = require('./evidenceLinkingService');
const killerLoanAppsLoader = require('./killerLoanAppsLoader');
const db = require('../database/database');

/**
 * ScamScope — Unified App-Centric Threat Intelligence Service
 * Aggregates all 9 evidence pillars into one comprehensive loan-app report:
 * 
 * 1. Official RBI DLA directory & Regulated Lender Relationships
 * 2. Google Play Developer Identity & Live Store Metrics
 * 3. Public & Consent-Submitted Spam-Call Reports with Attribution
 * 4. WhatsApp / SMS Predatory Recovery & Phishing Evidence with Attribution
 * 5. Harassment, Intimidation & Contact-List Misuse Allegations
 * 6. Advance-Fee Scams, Phishing & Impersonation Clones
 * 7. Financial Transparency, APR & Loan Agreement Disclosures
 * 8. APK Static Permission & Spyware Indicators
 * 9. Evidence Sources, Freshness Dates & Attribution Confidence
 */
class AppIntelligenceService {
    /**
     * Builds the unified 9-pillar threat intelligence dossier for an application.
     */
    buildUnifiedDossier({
        appName,
        packageName,
        developer,
        playData,
        mlResult,
        localDbMatch
    }) {
        const resolvedAppName = appName || (mlResult ? mlResult.app_name : 'Unknown Application');
        const resolvedPackage = packageName || (mlResult ? mlResult.package_name : null);
        const identifiedLender = (mlResult && mlResult.identified_lender) || (localDbMatch ? localDbMatch.lender_name : 'Unverified / Not Identified');
        const documentedPartners = (mlResult && mlResult.documented_lending_partners) || [];

        // 1. Fetch Linked Call, Message & Harassment Evidence
        const linkedEvidence = evidenceLinkingService.getAppLinkedEvidence({
            appName: resolvedAppName,
            packageName: resolvedPackage,
            identifiedLender,
            documentedPartners
        });

        // 1b. Safe KillerLoanApps Storefront Risk Signals (Exposure evidence only, never a fraud verdict)
        const storefrontSignals = (mlResult && mlResult.storefront_risk_signals) || killerLoanAppsLoader.lookup(resolvedPackage, resolvedAppName);

        // 2. Check for Loan Document / KFS Analysis in local history
        let financialTransparency = {
            evaluated: false,
            status: "NOT_EVALUATED",
            notice: "No loan agreement or Key Fact Statement (KFS) uploaded for this application. Transparent terms (APR, cooling-off period, penal charges) could not be verified.",
            extracted_terms: null,
            compliance_audit: []
        };

        try {
            const cachedDoc = db.prepare(`
                SELECT analysis_json FROM analysis_history 
                WHERE (app_name LIKE ? OR package_name = ?)
                  AND analysis_json LIKE '%extracted_terms%'
                ORDER BY created_at DESC LIMIT 1
            `).get(`%${resolvedAppName}%`, resolvedPackage || '__NONE__');

            if (cachedDoc) {
                const parsedDoc = JSON.parse(cachedDoc.analysis_json);
                if (parsedDoc.extracted_terms) {
                    financialTransparency = {
                        evaluated: true,
                        status: "EVALUATED_FROM_UPLOADED_DOCUMENT",
                        extracted_terms: parsedDoc.extracted_terms,
                        compliance_audit: parsedDoc.rbi_compliance_audit || [],
                        summary: "Document terms audited against RBI Master Direction on Digital Lending."
                    };
                }
            }
        } catch (e) {}

        // 3. Check Technical Security / APK Findings
        const secAssessment = (mlResult && mlResult.technical_security_assessment) || {};
        let apkSecurity = {
            evaluated: Boolean(secAssessment.evaluated),
            status: secAssessment.evaluated ? "EVALUATED" : "NOT_EVALUATED",
            risk_level: secAssessment.risk_level || "NOT_EVALUATED",
            declared_permissions_count: secAssessment.declared_permissions_count || 0,
            risky_permissions: secAssessment.top_risk_drivers || [],
            notice: secAssessment.evaluated
                ? "Static permission inspection completed."
                : "No APK file uploaded for static bytecode analysis. Store web listings do not expose AndroidManifest.xml permissions."
        };

        // 4. Synthesize Harassment & Recovery Conduct Evidence
        const reviewSummary = (mlResult && mlResult.review_complaint_summary) || {};
        const reviewFraudSignals = reviewSummary.fraud_indicators_detected || [];
        const hasSevereReviewExtortion = reviewFraudSignals.some(f => f.severity === 'CRITICAL');
        const reviewComplaintsCount = reviewFraudSignals.reduce((acc, f) => acc + (f.count || 1), 0);

        const stronglySupportedCallersCount = linkedEvidence.caller_findings.strongly_supported_count || 0;
        const stronglySupportedMessagesCount = linkedEvidence.messaging_findings.strongly_supported_count || 0;
        const userClaimedCallersCount = linkedEvidence.caller_findings.user_claimed_count || 0;

        let harassmentThreatState = "NO MAJOR ISSUES DETECTED";
        let harassmentFindings = [];

        if (hasSevereReviewExtortion || stronglySupportedCallersCount > 0 || stronglySupportedMessagesCount > 0) {
            harassmentThreatState = "HIGH RISK";
            if (hasSevereReviewExtortion) {
                harassmentFindings.push(`Independent customer reviews document predatory extortion (contact-list threats, gallery blackmail, or abusive calls).`);
            }
            if (stronglySupportedCallersCount > 0) {
                harassmentFindings.push(`${stronglySupportedCallersCount} strongly supported collection call harassment reports logged.`);
            }
            if (stronglySupportedMessagesCount > 0) {
                harassmentFindings.push(`${stronglySupportedMessagesCount} strongly supported WhatsApp/SMS threat incident(s) corroborated.`);
            }
        } else if (reviewComplaintsCount > 0 || userClaimedCallersCount > 0) {
            harassmentThreatState = "CAUTION";
            if (reviewComplaintsCount > 0) {
                harassmentFindings.push(`Customer reviews reflect billing disputes, fee friction, or frequent repayment reminders (${reviewComplaintsCount} detected).`);
            }
            if (userClaimedCallersCount > 0) {
                harassmentFindings.push(`${userClaimedCallersCount} uncorroborated user-submitted caller complaint(s) logged; pending multi-party corroboration.`);
            }
        } else {
            harassmentFindings.push("No documented contact list harvesting, morphed photo blackmail, or abusive collection threats detected.");
        }

        // 5. Determine Overall Classification (Strictly 4 mandated categories)
        // HIGH RISK / CAUTION / NO MAJOR ISSUES DETECTED / INSUFFICIENT EVIDENCE
        const regStatus = (mlResult && mlResult.regulatory_verification_status) || 'UNVERIFIED_UNKNOWN_ENTITY';
        let finalClassification = "INSUFFICIENT EVIDENCE";
        let finalExplanation = "";

        if (regStatus === "CONFIRMED_UNAUTHORIZED_ALERT" || regStatus === "SUSPECTED_IMPERSONATION_CLONE") {
            finalClassification = "HIGH RISK";
            finalExplanation = `CRITICAL REGULATORY ALERT: ${mlResult.regulatory_status_label || regStatus}. Financial authorities or official registries have flagged this entity or package as unauthorized or an impersonation clone.`;
        } else if (regStatus === "CONFIRMED_REGULATED_DLA") {
            if (harassmentThreatState === "HIGH RISK" || (secAssessment.evaluated && secAssessment.risk_level === "HIGH_TECHNICAL_RISK")) {
                finalClassification = "HIGH RISK";
                finalExplanation = `HIGH RISK: Although documented under an RBI-regulated lending entity (${identifiedLender}), credible critical negative evidence was detected (severe recovery harassment or critical malicious permissions). Regulatory documentation does not shield an application from scrutiny when abusive practices are documented.`;
            } else if (harassmentThreatState === "CAUTION" || reviewComplaintsCount > 0) {
                finalClassification = "CAUTION";
                finalExplanation = `CAUTION: Application is documented under RBI-regulated lending entity (${identifiedLender}), but customer reviews or community reports indicate recurring disputes, billing friction, or uncorroborated recovery concerns.`;
            } else if (!secAssessment.evaluated && (!reviewSummary.reviews_analyzed || reviewSummary.reviews_analyzed === 0)) {
                finalClassification = "INSUFFICIENT EVIDENCE";
                finalExplanation = `INSUFFICIENT EVIDENCE: Application matches an official RBI-registered DLA record (${identifiedLender}), but neither APK permissions nor customer reviews could be retrieved for empirical operational conduct analysis. Missing operational evidence cannot confirm safety.`;
            } else if (!secAssessment.evaluated && reviewSummary.reviews_analyzed < 15) {
                finalClassification = "CAUTION";
                finalExplanation = `CAUTION: While confirmed under RBI-regulated entity (${identifiedLender}), available empirical evidence is limited (${reviewSummary.reviews_analyzed} reviews analyzed, no APK permissions evaluated). A limited review sample cannot confirm absence of predatory practices.`;
            } else {
                finalClassification = "NO MAJOR ISSUES DETECTED";
                finalExplanation = `NO MAJOR ISSUES DETECTED: Application is confirmed in official RBI Digital Lending Apps Directory under ${identifiedLender}. Analyzed evidence (${reviewSummary.reviews_analyzed} reviews) reflects standard operations with zero documented extortion patterns. Note: In the absence of an uploaded APK or KFS agreement, this does not constitute a technical safety warranty.`;
            }
        } else if (regStatus === "CLAIMED_LENDER_REGISTERED_ASSOCIATION_UNVERIFIED") {
            if (harassmentThreatState === "HIGH RISK") {
                finalClassification = "HIGH RISK";
                finalExplanation = "HIGH RISK: The app claims association with an RBI-registered NBFC, but the partnership is unverified in official DLA registries AND credible extortion or harassment evidence was detected.";
            } else {
                finalClassification = "CAUTION";
                finalExplanation = `CAUTION: While the claimed lender (${identifiedLender}) is an RBI-registered entity, the application's specific partnership as an authorized Loan Service Provider (LSP) is unverified in official DLA registries.`;
            }
        } else if (regStatus === "UNVERIFIED_UNKNOWN_ENTITY") {
            if (harassmentThreatState === "HIGH RISK" || (secAssessment.evaluated && secAssessment.risk_level === "HIGH_TECHNICAL_RISK")) {
                finalClassification = "HIGH RISK";
                finalExplanation = "HIGH RISK: The entity is not documented in RBI registries AND exhibits suspicious technical permissions or corroborated predatory harassment.";
            } else if (!secAssessment.evaluated && (!reviewSummary.reviews_analyzed || reviewSummary.reviews_analyzed === 0)) {
                finalClassification = "INSUFFICIENT EVIDENCE";
                finalExplanation = "INSUFFICIENT EVIDENCE: No documented RBI registration found in local registries, and neither technical permissions nor customer reviews could be retrieved for empirical analysis. Missing data cannot be interpreted as proof that an app is safe.";
            } else {
                finalClassification = "CAUTION";
                finalExplanation = "CAUTION: Entity does not appear in official RBI banking or NBFC directories. In India, digital lending must be conducted exclusively by or in verified partnership with an RBI-regulated bank or NBFC.";
            }
        }

        // 6. Assemble the 9-Pillar Threat Intelligence Dossier
        return {
            pillar_1_app_identity: {
                title: resolvedAppName,
                package_name: resolvedPackage || "Not available on Play Store",
                developer: developer || (playData ? playData.developer : "Not disclosed"),
                developer_website: playData ? playData.developerWebsite : null,
                developer_email: playData ? playData.developerEmail : null,
                privacy_policy: playData ? playData.privacyPolicy : null,
                store_score: playData ? playData.score : null,
                store_installs: playData ? playData.installs : null,
                store_icon: playData ? playData.icon : null
            },
            pillar_2_lending_partners: {
                primary_lender: identifiedLender,
                documented_lending_partners: documentedPartners.length > 0 ? documentedPartners : [identifiedLender],
                distinct_partners_count: documentedPartners.length > 0 ? documentedPartners.length : (identifiedLender.includes('Unverified') ? 0 : 1),
                lsp_name: (mlResult && mlResult.official_developer) || (localDbMatch ? localDbMatch.developer : null)
            },
            pillar_3_regulatory_verification: {
                status: regStatus,
                status_label: (mlResult && mlResult.regulatory_status_label) || regStatus,
                severity: (mlResult && mlResult.severity) || (finalClassification === 'HIGH RISK' ? 'CRITICAL' : 'MODERATE'),
                is_authorized_lender: regStatus === 'CONFIRMED_REGULATED_DLA',
                grievance_officer: (mlResult && mlResult.grievance_officer) || null,
                grievance_contacts: linkedEvidence.verified_official_contacts
            },
            pillar_4_spam_call_findings: {
                threat_state: linkedEvidence.caller_findings.threat_state,
                total_reports_count: linkedEvidence.caller_findings.total_reports_count,
                strongly_supported_count: linkedEvidence.caller_findings.strongly_supported_count,
                user_claimed_count: linkedEvidence.caller_findings.user_claimed_count,
                summary: linkedEvidence.caller_findings.summary,
                recent_reports: linkedEvidence.caller_findings.reports
            },
            pillar_5_messaging_threat_findings: {
                threat_state: linkedEvidence.messaging_findings.threat_state,
                total_reports_count: linkedEvidence.messaging_findings.total_reports_count,
                strongly_supported_count: linkedEvidence.messaging_findings.strongly_supported_count,
                user_claimed_count: linkedEvidence.messaging_findings.user_claimed_count,
                summary: linkedEvidence.messaging_findings.summary,
                recent_reports: linkedEvidence.messaging_findings.reports
            },
            pillar_6_harassment_and_recovery: {
                threat_state: harassmentThreatState,
                review_extortion_detected: hasSevereReviewExtortion,
                review_complaints_count: reviewComplaintsCount,
                findings: harassmentFindings
            },
            pillar_7_financial_transparency: financialTransparency,
            pillar_8_apk_security: apkSecurity,
            storefront_risk_signals: storefrontSignals,
            pillar_9_sources_and_provenance: {
                checked_sources: (mlResult && mlResult.checked_sources) || [],
                last_verified: new Date().toISOString(),
                guarantees: [
                    "All facts separated into verified regulatory records, empirical reviews, and user allegations.",
                    "No fictional complaints or simulated external intelligence generated.",
                    "Unavailable sources are marked NOT EVALUATED rather than fabricated."
                ]
            },
            overall_threat_classification: finalClassification,
            overall_explanation: finalExplanation
        };
    }
}

module.exports = new AppIntelligenceService();

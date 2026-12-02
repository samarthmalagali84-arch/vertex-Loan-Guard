/**
 * ScamScope — Deep App Scanner Controller
 * Powers evidence-based risk analysis, the 4 distinct assessment states,
 * official registry citations, and transparency breakdown.
 */

let currentScanMode = 'live';
let currentDemoType = null;

function getApiBaseUrl() {
    if (typeof window !== 'undefined' && window.location) {
        if (window.location.protocol === 'file:' || (window.location.port && window.location.port !== '3050')) {
            return 'http://localhost:3050';
        }
    }
    return '';
}

document.addEventListener('DOMContentLoaded', () => {
    // Check URL parameters (e.g., ?app=KreditBee or ?pkg=com.kreditbee.android)
    const params = new URLSearchParams(window.location.search);
    const appParam = params.get('app');
    const pkgParam = params.get('pkg');

    if (pkgParam || appParam) {
        if (document.getElementById('packageName') && pkgParam) {
            document.getElementById('packageName').value = pkgParam;
        }
        if (document.getElementById('appName') && appParam) {
            document.getElementById('appName').value = appParam;
        }
        // Trigger auto-scan
        const form = document.getElementById('scanForm');
        if (form) {
            form.dispatchEvent(new Event('submit'));
        }
    }
});

// The submit handler
document.getElementById('scanForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.textContent : 'Analyze App';
    
    if (currentScanMode === 'demo') {
        renderDemoResult(currentDemoType);
        currentScanMode = 'live'; // reset
        return;
    }

    const appNameInput = document.getElementById('appName') ? document.getElementById('appName').value.trim() : '';
    const pkgInput = document.getElementById('packageName') ? document.getElementById('packageName').value.trim() : '';
    const devInput = document.getElementById('developer') ? document.getElementById('developer').value.trim() : '';
    const urlInput = document.getElementById('appUrl') ? document.getElementById('appUrl').value.trim() : '';

    const query = pkgInput || urlInput || appNameInput;

    if (!query) {
        alert('Please enter an App Name, Package Name, or Google Play URL to analyze.');
        return;
    }
    
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>⏳ Retrieving Evidence & Analyzing...</span>';
    }
    
    const resultDiv = document.getElementById('scanResult');
    resultDiv.style.display = 'block';
    resultDiv.innerHTML = `
        <div class="glass-panel" style="text-align:left; padding: 2rem; border-radius: 12px; background: rgba(16, 19, 32, 0.85); border: 1px solid rgba(139, 92, 246, 0.25);">
            <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                <span style="font-size:1.8rem;">🔍</span>
                <h3 style="color:#fff; margin:0; font-size:1.2rem;">Live Evidence Cross-Check: "${escapeHtml(query)}"</h3>
            </div>
            <div style="font-family: monospace; font-size: 0.84rem; color: #94a3b8; line-height: 1.8;">
                <div>📡 Querying Google Play Store metadata and live developer identity...</div>
                <div>🏛️ Cross-referencing 2,930 RBI Digital Lending App (DLA) records & Sachet alerts...</div>
                <div>💬 Scanning customer reviews for extortion and recovery harassment patterns (Model B)...</div>
                <div>🔒 Inspecting Android technical permissions (Model A)...</div>
                <div>⚖️ Applying calibrated evidence safety rules...</div>
            </div>
        </div>
    `;

    try {
        const apiBase = getApiBaseUrl();
        const payload = {
            query: query,
            appName: appNameInput || undefined,
            packageName: pkgInput || undefined,
            developer: devInput || undefined,
            appUrl: urlInput || undefined,
            forceRefresh: true
        };

        const response = await fetch(`${apiBase}/api/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || errData.error || `Server responded with ${response.status}`);
        }

        const data = await response.json();
        renderTransparentAnalysis(data, resultDiv);

    } catch (err) {
        resultDiv.innerHTML = `
            <div class="emergency-panel" style="padding:2rem; border-radius:12px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); text-align:left;">
                <h3 style="color:#f87171; margin-bottom:10px;">⚠️ Analysis Retrieval Error</h3>
                <p style="color:#cbd5e1; font-size:0.9rem; margin-bottom:12px;">${escapeHtml(err.message)}</p>
                <p style="font-size:0.8rem; color:#94a3b8;">ScamScope does not generate fabricated risk scores or artificial endorsements when an evaluation cannot be completed.</p>
                <button type="button" class="btn btn-secondary" onclick="document.getElementById('scanForm').dispatchEvent(new Event('submit'))" style="margin-top:12px;">Retry Real Scan ↻</button>
            </div>
        `;
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
        }
    }
});

function renderTransparentAnalysis(data, container) {
    const appName = data.app_name || 'Unknown Application';
    const packageName = data.package_name && data.package_name !== 'Not available' ? data.package_name : null;
    const developer = data.developer && data.developer !== 'Not available' ? data.developer : 'Not disclosed';
    const identifiedLender = data.identified_lender || 'Unverified / Not Identified';
    const regStatus = data.regulatory_verification_status || 'UNKNOWN';
    const regLabel = data.regulatory_status_label || regStatus;
    
    // Explicit Assessment State (Feature 2)
    const assessmentState = data.assessment_state || (
        data.overall_risk_category === 'HIGH RISK' ? 'HIGH RISK' :
        (data.overall_risk_category === 'ELEVATED RISK' ? 'CAUTION' :
        (data.overall_risk_category === 'LOWER OBSERVED RISK' ? 'NO MAJOR ISSUES DETECTED' : 'INSUFFICIENT EVIDENCE'))
    );

    const numericScore = (data.overall_risk_score !== null && data.overall_risk_score !== undefined) ? Number(data.overall_risk_score) : null;
    const confidenceScore = data.confidence_score !== undefined ? `${Math.round(data.confidence_score * 100)}%` : 'N/A';
    const confidenceLevel = data.confidence_level || 'MEDIUM';

    // State styling
    let stateBadgeClass = 'badge-gray';
    let stateBorderColor = '#94a3b8';
    let stateIcon = '⚪';
    let stateExplanation = '';

    if (assessmentState === 'HIGH RISK') {
        stateBadgeClass = 'badge-red';
        stateBorderColor = '#ef4444';
        stateIcon = '🚨';
        stateExplanation = 'Multiple material risk indicators supported by evidence (e.g. regulatory alert, clone signature, or documented extortion complaints).';
    } else if (assessmentState === 'CAUTION') {
        stateBadgeClass = 'badge-yellow';
        stateBorderColor = '#f59e0b';
        stateIcon = '⚠️';
        stateExplanation = 'Some meaningful concerns or unresolved inconsistencies (e.g. unverified app partnership, elevated APR complaints, or lack of independent corroboration).';
    } else if (assessmentState === 'NO MAJOR ISSUES DETECTED') {
        stateBadgeClass = 'badge-green';
        stateBorderColor = '#10b981';
        stateIcon = '🛡️';
        stateExplanation = 'Checks completed against official RBI registers without material warning signals. This is not a guarantee of safety or loan approval.';
    } else {
        stateBadgeClass = 'badge-gray';
        stateBorderColor = '#94a3b8';
        stateIcon = '⚪';
        stateExplanation = 'Not enough reliable information for a defensible conclusion. ScamScope never fabricates scores when data is missing.';
    }

    // Customer review summary (Priority 6: Disclose model limitations)
    const reviewSummary = data.review_complaint_summary || {};
    const reviewsCount = reviewSummary.reviews_analyzed || 0;
    const fraudSignals = reviewSummary.fraud_indicators_detected || [];
    let reviewHtml = '';
    if (reviewsCount > 0) {
        reviewHtml = `
            <div style="margin-top:6px;">
                <span style="color:#fff; font-weight:600;">${reviewsCount} store reviews retrieved & analyzed</span>
                ${fraudSignals.length > 0 
                    ? fraudSignals.map(f => `<div style="font-size:0.8rem; color:#f87171; margin-top:3px;">• <strong>${escapeHtml(f.signal)}</strong> (${f.count || 1} mentions) [${escapeHtml(f.severity || 'HIGH')}]</div>`).join('')
                    : `<div style="font-size:0.8rem; color:#cbd5e1; margin-top:3px;">No extortion or harassment patterns detected in retrieved sample (${reviewsCount} reviews).<br><span style="font-size:0.72rem; color:#94a3b8;">Notice: Absence of detected complaints in sample is NOT proof of safety or zero complaints. Model B evaluates limited recent reviews with known low-frequency recall constraints.</span></div>`}
            </div>
        `;
    } else {
        reviewHtml = `<div style="font-size:0.82rem; color:#94a3b8; margin-top:4px;">No customer reviews retrieved (Web store listing had zero text reviews or review data was unavailable). Cannot evaluate complaints.</div>`;
    }

    // Technical signals
    const secAssessment = data.technical_security_assessment || {};
    let techHtml = '';
    if (secAssessment.evaluated) {
        techHtml = `<div style="font-size:0.82rem; color:#e2e8f0; margin-top:4px;">${escapeHtml(secAssessment.prediction || 'EVALUATED')} (${secAssessment.declared_permissions_count || 0} permissions analyzed). Risk level: <strong>${escapeHtml(secAssessment.risk_level)}</strong></div>`;
    } else {
        techHtml = `<div style="font-size:0.82rem; color:#94a3b8; margin-top:4px;">Not evaluated — Web store listings do not expose AndroidManifest.xml permissions. Provide APK or manifest report to scan.</div>`;
    }

    // Missing info list
    const missingInfo = data.missing_information || [];
    let missingInfoHtml = '';
    if (missingInfo.length > 0) {
        missingInfoHtml = `
            <div style="margin-top:16px; padding:14px; border-radius:8px; background:rgba(245, 158, 11, 0.05); border:1px solid rgba(245, 158, 11, 0.2);">
                <div style="font-size:0.8rem; font-weight:700; color:#fbbf24; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px;">
                    ⚠️ What Could Not Be Checked (Data Gaps & Missing Information)
                </div>
                <div style="font-size:0.82rem; color:#cbd5e1; line-height:1.5;">
                    ${missingInfo.map(m => `<div>• ${escapeHtml(m)}</div>`).join('')}
                </div>
            </div>
        `;
    }

    // Checked sources pills
    const checkedSources = data.checked_sources || [];
    let sourcesHtml = '';
    if (checkedSources.length > 0) {
        sourcesHtml = `
            <div style="margin-top:16px; padding-top:14px; border-top:1px solid rgba(255,255,255,0.08);">
                <div style="font-size:0.8rem; font-weight:600; color:#cbd5e1; margin-bottom:8px;">Authoritative Sources Consulted & Retrieval Timestamps:</div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${checkedSources.map(s => `
                        <div style="padding:6px 10px; border-radius:6px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); font-size:0.75rem;">
                            <span style="color:#fff; font-weight:600;">${escapeHtml(s.source)}</span>:
                            <span style="color:${s.status.includes('LIVE') || s.status.includes('CONFIRMED') || s.status.includes('MATCH') ? '#34d399' : (s.status.includes('ALERT') || s.status.includes('FAILED') ? '#f87171' : '#fbbf24')};">
                                ${escapeHtml(s.status)}
                            </span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // Action note
    const actionText = (data.recommended_next_steps && data.recommended_next_steps.length > 0)
        ? data.recommended_next_steps.join('<br>• ')
        : 'Verify the Key Fact Statement (KFS) directly with the lender before accepting any loan agreement.';

    let scoreGaugeHtml = '';
    if (numericScore !== null) {
        scoreGaugeHtml = `
            <div style="margin-top:12px; margin-bottom:16px;">
                <div style="display:flex; justify-content:space-between; font-size:0.85rem; color:#fff; font-weight:700; margin-bottom:6px;">
                    <span>Calculated ML Risk Score:</span>
                    <span style="color:${stateBorderColor}; font-size:1.1rem;">${numericScore}/100</span>
                </div>
                <div style="height:8px; width:100%; border-radius:4px; background:rgba(255,255,255,0.1); overflow:hidden;">
                    <div style="height:100%; width:${Math.max(6, numericScore)}%; background:${stateBorderColor};"></div>
                </div>
            </div>
        `;
    } else {
        scoreGaugeHtml = `
            <div style="margin-top:12px; margin-bottom:16px; padding:10px 14px; border-radius:8px; background:rgba(255,255,255,0.02); border:1px dashed rgba(255,255,255,0.15); font-size:0.8rem; color:#94a3b8;">
                No calibrated numeric score applicable (insufficient empirical review or permission data).
            </div>
        `;
    }

    const html = `
        <div style="background: var(--bg-card); border: 2px solid ${stateBorderColor}; border-radius: 16px; padding: 28px; box-shadow: var(--shadow-card); text-align: left;">
            <!-- Header Banner -->
            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 14px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 20px; margin-bottom: 20px;">
                <div>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="font-size:2rem;">${stateIcon}</span>
                        <div>
                            <h2 style="font-size:1.6rem; color:#fff; margin:0;">${escapeHtml(appName)}</h2>
                            <div style="font-size:0.85rem; color:var(--text-secondary); margin-top:2px;">
                                Package ID: <code>${escapeHtml(packageName || 'Not available')}</code> | Developer: <strong>${escapeHtml(developer)}</strong>
                            </div>
                        </div>
                    </div>
                </div>
                <div style="text-align:right;">
                    <div style="display:inline-block; padding:6px 14px; border-radius:8px; font-weight:800; font-size:0.95rem; letter-spacing:0.04em; background:${stateBorderColor}20; color:${stateBorderColor}; border:1px solid ${stateBorderColor}60;">
                        ${escapeHtml(assessmentState)}
                    </div>
                    <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
                        Coverage: ${confidenceScore} (${confidenceLevel})
                    </div>
                </div>
            </div>

            <!-- Assessment State Explanation -->
            <div style="padding:14px 18px; border-radius:8px; background:${stateBorderColor}10; border:1px solid ${stateBorderColor}30; margin-bottom:20px;">
                <strong style="color:${stateBorderColor}; font-size:0.9rem;">State Definition:</strong>
                <p style="font-size:0.85rem; color:#e2e8f0; margin-top:3px; line-height:1.5;">${escapeHtml(stateExplanation)}</p>
                <p style="font-size:0.82rem; color:#cbd5e1; margin-top:6px; font-style:italic;">${escapeHtml(data.explanation || '')}</p>
            </div>

            <!-- Grid of Key Evidence Fields -->
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:18px; margin-bottom:20px;">
                <!-- Card 1: Regulatory -->
                <div style="padding:16px; border-radius:10px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:0.75rem; color:var(--purple-light); font-weight:700; text-transform:uppercase;">1. Regulatory & Lender Verification</div>
                    <div style="font-size:1rem; font-weight:700; color:#fff; margin-top:4px;">${escapeHtml(identifiedLender)}</div>
                    <div style="font-size:0.82rem; color:${regStatus === 'CONFIRMED_REGULATED_DLA' ? '#34d399' : (regStatus.includes('ALERT') ? '#f87171' : '#fbbf24')}; margin-top:2px;">
                        ${escapeHtml(regLabel)}
                    </div>
                    ${(data.documented_lending_partners && data.documented_lending_partners.length > 1) ? `
                        <div style="margin-top:8px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.06); font-size:0.75rem; color:#cbd5e1;">
                            <span style="color:#94a3b8; font-weight:600;">Documented Co-Lending Partners (${data.documented_lending_partners.length}):</span>
                            <div style="margin-top:3px; max-height:80px; overflow-y:auto; line-height:1.4;">
                                ${data.documented_lending_partners.map(p => `• ${escapeHtml(p)}`).join('<br>')}
                            </div>
                            <div style="font-size:0.7rem; color:#94a3b8; margin-top:4px; font-style:italic;">Note: Multi-lender platform arrangement. Refer directly to your loan agreement / KFS for your specific underwriting lender.</div>
                        </div>
                    ` : ''}
                </div>

                <!-- Card 2: Risk Scoring -->
                <div style="padding:16px; border-radius:10px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:0.75rem; color:var(--purple-light); font-weight:700; text-transform:uppercase;">2. Scikit-Learn Model & Risk Band</div>
                    ${scoreGaugeHtml}
                    <div style="font-size:0.75rem; color:var(--text-muted);">
                        Band: <strong style="color:${stateBorderColor};">${escapeHtml(data.risk_band || 'GREY')}</strong> | Evaluated: Model A + B
                    </div>
                </div>

                <!-- Card 3: Reviews -->
                <div style="padding:16px; border-radius:10px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:0.75rem; color:var(--purple-light); font-weight:700; text-transform:uppercase;">3. User Review Intelligence</div>
                    ${reviewHtml}
                </div>

                <!-- Card 4: Technical Security -->
                <div style="padding:16px; border-radius:10px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:0.75rem; color:var(--purple-light); font-weight:700; text-transform:uppercase;">4. Technical Security Signals</div>
                    ${techHtml}
                </div>
            </div>

            <!-- Expandable "Why this result?" breakdown -->
            <details style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:14px 18px; margin-bottom:20px; cursor:pointer;">
                <summary style="font-size:0.92rem; font-weight:700; color:#fff; outline:none;">
                    🔍 Why this result? (Detailed Evidence Breakdown)
                </summary>
                <div style="margin-top:14px; font-size:0.85rem; color:#cbd5e1; line-height:1.6;">
                    ${data.positive_trust_indicators && data.positive_trust_indicators.length > 0 
                        ? `<div style="margin-bottom:10px;"><strong style="color:#34d399;">Positive Trust Indicators:</strong><br>${data.positive_trust_indicators.map(p => `• ${escapeHtml(p)}`).join('<br>')}</div>` : ''}
                    ${data.evidence_backed_risk_indicators && data.evidence_backed_risk_indicators.length > 0 
                        ? `<div style="margin-bottom:10px;"><strong style="color:#f87171;">Flagged Risk Indicators:</strong><br>${data.evidence_backed_risk_indicators.map(r => `• ${escapeHtml(r)}`).join('<br>')}</div>` : ''}
                    ${data.rule_triggers && data.rule_triggers.length > 0 
                        ? `<div style="margin-bottom:10px; font-family:monospace; font-size:0.78rem; color:#c084fc;">Deterministic Rule Triggers: ${escapeHtml(data.rule_triggers.join(', '))}</div>` : ''}
                </div>
            </details>

            ${missingInfoHtml}
            ${sourcesHtml}

            <!-- Recommended Next Steps -->
            <div style="margin-top:20px; padding:16px 20px; border-radius:10px; background:rgba(139, 92, 246, 0.08); border:1px solid rgba(139, 92, 246, 0.25);">
                <div style="font-size:0.8rem; font-weight:700; color:var(--purple-light); text-transform:uppercase; margin-bottom:6px;">
                    Recommended Borrower Due Diligence
                </div>
                <div style="font-size:0.86rem; color:#fff; line-height:1.6;">
                    • ${actionText}
                </div>
            </div>

            <!-- Disclaimer -->
            <div style="margin-top:16px; font-size:0.75rem; color:var(--text-muted); line-height:1.5;">
                <strong>DISCLAIMER:</strong> ${escapeHtml(data.safety_disclaimer || 'ScamScope provides automated research. Absence from an RBI directory does not automatically prove fraud, nor does a lender match guarantee commercial safety. Verify the Key Fact Statement (KFS) before borrowing.')}
            </div>
        </div>
    `;

    container.innerHTML = html;
    container.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function loadDemo(type) {
    currentScanMode = 'demo';
    currentDemoType = type;
    document.getElementById('scanForm').dispatchEvent(new Event('submit', { cancelable: true }));
}

function renderDemoResult(type) {
    const container = document.getElementById('scanResult');
    container.style.display = 'block';

    if (type === 'safe') {
        const demoData = {
            app_name: 'Demo Regulated Loan App',
            package_name: 'com.demo.regulated.lender',
            developer: 'Demo Financial Solutions Pvt Ltd',
            identified_lender: 'Demo Regulated NBFC Limited (RBI Registered)',
            regulatory_verification_status: 'CONFIRMED_REGULATED_DLA',
            regulatory_status_label: 'DOCUMENTED DIGITAL LENDING APP OF REGULATED ENTITY',
            assessment_state: 'NO MAJOR ISSUES DETECTED',
            overall_risk_category: 'LOWER OBSERVED RISK',
            overall_risk_score: 14,
            risk_band: 'GREEN',
            confidence_score: 0.95,
            confidence_level: 'HIGH',
            explanation: 'Application package matches an authoritative RBI-regulated lending entity. No malicious signatures detected.',
            positive_trust_indicators: [
                'Entity verified in RBI Digital Lending Apps Directory.',
                'Designated Grievance Redressal Officer published.',
                'Key Fact Statement (KFS) disclosures verified.'
            ],
            evidence_backed_risk_indicators: [],
            missing_information: [
                'Runtime server-side backend logic cannot be inspected.'
            ],
            checked_sources: [
                { source: 'RBI Digital Lending Apps Directory', status: 'MATCH_FOUND' },
                { source: 'Google Play Store Metadata', status: 'VERIFIED_LIVE' }
            ],
            recommended_next_steps: [
                'Verify the formal Key Fact Statement (KFS) for APR and processing charges before accepting loan disbursement.'
            ]
        };
        renderTransparentAnalysis(demoData, container);
    } else {
        const demoData = {
            app_name: 'Demo Predatory Loan APK',
            package_name: 'com.demo.illegal.quickcash',
            developer: 'Unknown Shell Developer',
            identified_lender: 'Unverified / No RBI Entity Found',
            regulatory_verification_status: 'CONFIRMED_UNAUTHORIZED_ALERT',
            regulatory_status_label: 'FLAGGED ON RBI SACHET / CYBERCRIME ALERT LIST',
            assessment_state: 'HIGH RISK',
            overall_risk_category: 'HIGH RISK',
            overall_risk_score: 92,
            risk_band: 'RED',
            confidence_score: 0.90,
            confidence_level: 'HIGH',
            explanation: 'Matches entity or package flagged on regulatory advisory for predatory lending and extortion.',
            positive_trust_indicators: [],
            evidence_backed_risk_indicators: [
                'Official alert issued by regulatory authorities.',
                'Demands upfront processing deposit before disbursement.',
                'Demands full access to Contacts, SMS, and photo gallery.'
            ],
            missing_information: [
                'No valid RBI Certificate of Registration (CoR) provided.'
            ],
            checked_sources: [
                { source: 'RBI Sachet Public Complaints List', status: 'FLAGGED' },
                { source: 'Google Play Store Metadata', status: 'NOT_FOUND_ON_STORE' }
            ],
            recommended_next_steps: [
                'DO NOT install this application or submit identity documents.',
                'Report to National Cyber Crime Helpline (1930) or https://cybercrime.gov.in.'
            ]
        };
        renderTransparentAnalysis(demoData, container);
    }
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

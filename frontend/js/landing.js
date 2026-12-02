/**
 * ScamScope — Landing Page Interactive Controller
 * Powers live scanner preview, presets, smooth interactions, and safety alerts.
 */

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initScannerPreview();
  initNewsletter();
});

/* --------------------------------------------------------------------------
   1. Navbar & Mobile Menu
   -------------------------------------------------------------------------- */
function initNavbar() {
  const toggleBtn = document.getElementById('mobileNavToggle');
  const navMenu = document.getElementById('navMenu');

  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener('click', () => {
      const isVisible = navMenu.style.display === 'flex';
      navMenu.style.display = isVisible ? 'none' : 'flex';
      if (!isVisible) {
        navMenu.style.flexDirection = 'column';
        navMenu.style.position = 'absolute';
        navMenu.style.top = '100%';
        navMenu.style.left = '0';
        navMenu.style.width = '100%';
        navMenu.style.background = '#0a0a16';
        navMenu.style.padding = '20px 24px';
        navMenu.style.borderBottom = '1px solid rgba(139, 92, 246, 0.2)';
      }
    });
  }

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId && targetId !== '#') {
        const targetElement = document.querySelector(targetId);
        if (targetElement) {
          e.preventDefault();
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (window.innerWidth <= 768 && navMenu) {
            navMenu.style.display = 'none';
          }
        }
      }
    });
  });
}

/* --------------------------------------------------------------------------
   2. Interactive Scanner in Landing Page (Real API Driven)
   -------------------------------------------------------------------------- */
const PRESET_PACKAGES = {
  kreditbee: 'com.kreditbee.android',
  rupeeredee: 'com.rupeeredee.app',
  truebalance: 'com.balancehero.truebalance'
};

function initScannerPreview() {
  const inputEl = document.getElementById('landingScannerInput');
  const btnEl = document.getElementById('landingScannerBtn');
  const formEl = document.getElementById('landingScannerForm');
  const chips = document.querySelectorAll('.preset-chip');

  if (!inputEl) return;

  // Preset chips click — triggers live real API scan
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      const presetKey = chip.getAttribute('data-preset');
      const targetQuery = PRESET_PACKAGES[presetKey] || chip.textContent.trim();
      runRealScan(targetQuery);
    });
  });

  // Analyze button click
  if (btnEl) {
    btnEl.addEventListener('click', (e) => {
      e.preventDefault();
      runRealScan();
    });
  }

  // Form submit (Enter key)
  if (formEl) {
    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      runRealScan();
    });
  }
}

async function runRealScan(queryInput) {
  const inputEl = document.getElementById('landingScannerInput');
  const btnEl = document.getElementById('landingScannerBtn');
  const dashContainer = document.getElementById('landingScanResultDash');
  if (!inputEl || !dashContainer) return;

  const query = (queryInput || inputEl.value || '').trim();
  if (!query) {
    inputEl.focus();
    return;
  }
  inputEl.value = query;

  // Animate scanning state
  if (btnEl) {
    btnEl.innerHTML = '<span>⚡ Analyzing Real Sources...</span>';
    btnEl.style.opacity = '0.7';
    btnEl.disabled = true;
  }

  // Display live progress panel
  dashContainer.innerHTML = `
    <div style="padding: 24px; border-radius: 12px; background: rgba(16, 19, 32, 0.85); border: 1px solid rgba(139, 92, 246, 0.25); text-align: left; width: 100%;">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
        <span style="font-size: 1.4rem;">⏳</span>
        <h3 style="color: #fff; font-size: 1.1rem; margin: 0;">Live Evidence Retrieval: "${escapeHtml(query)}"</h3>
      </div>
      <div style="font-family: monospace; font-size: 0.82rem; color: #94a3b8; line-height: 1.8;">
        <div>📡 Searching Google Play Store (India) for exact package ID & developer...</div>
        <div>🏛️ Cross-referencing RBI Master NBFC Directory, Known DLAs & Sachet Alerts...</div>
        <div>💬 Extracting live customer reviews for extortion & harassment NLP intelligence...</div>
        <div>🔒 Inspecting APK permission evidence...</div>
      </div>
    </div>
  `;
  dashContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

function getApiBaseUrl() {
  if (typeof window !== 'undefined' && window.location) {
    if (window.location.protocol === 'file:') {
      return 'http://localhost:3050';
    }
    // If the frontend is served on a port other than 3050 (e.g. Live Server on 5500, 3000, etc.)
    if (window.location.port && window.location.port !== '3050') {
      return 'http://localhost:3050';
    }
  }
  return '';
}

  try {
    const apiBase = getApiBaseUrl();
    let res;
    try {
      res = await fetch(`${apiBase}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query, forceRefresh: true })
      });
    } catch (fetchErr) {
      // If relative URL failed and we weren't already explicitly targeting port 3050, try fallback to http://localhost:3050
      if (!apiBase) {
        try {
          res = await fetch('http://localhost:3050/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: query, forceRefresh: true })
          });
        } catch (fallbackErr) {
          throw fetchErr;
        }
      } else {
        throw fetchErr;
      }
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err = new Error(errData.message || errData.error || `Server responded with status ${res.status}`);
      err.status = res.status;
      err.code = errData.error || 'SERVER_ERROR';
      err.details = errData.details;
      throw err;
    }

    const data = await res.json();
    renderRealScanResult(data);
  } catch (err) {
    console.error('[SCAN ERROR]', err);

    const isNetworkError = err.name === 'TypeError' || (err.message && err.message.toLowerCase().includes('failed to fetch'));
    const isEngineUnavailable = err.status === 502 || err.status === 503 || err.code === 'ML_ENGINE_UNAVAILABLE';

    let errorTitle = 'Analysis Retrieval Failed';
    let errorMessage = err.message || 'Unknown error occurred.';
    let errorGuidance = `Could not complete real-time retrieval for "${escapeHtml(query)}". ScamScope does not fabricate scan data or risk scores.`;

    if (isNetworkError) {
      errorTitle = 'Backend Connection Failed';
      errorMessage = 'Could not connect to the ScamScope backend server at http://localhost:3050. The backend server may be offline or stopped.';
      errorGuidance = 'Verify that the ScamScope backend is running (`npm start` or `start.bat` on port 3050), then click Retry.';
    } else if (isEngineUnavailable) {
      errorTitle = 'Detection Engine Temporarily Unavailable';
      errorMessage = err.details || err.message || 'The evaluation engine encountered a temporary failure.';
      errorGuidance = 'No fabricated score or artificial safety badge has been generated. You can retry the real evaluation.';
    }

    dashContainer.innerHTML = `
      <div style="padding: 24px; border-radius: 12px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); text-align: left; width: 100%;">
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
          <span style="font-size:1.5rem;">⚠️</span>
          <h3 style="color:#f87171; font-size:1.05rem; margin:0;">${escapeHtml(errorTitle)}</h3>
        </div>
        <p style="font-size:0.85rem; color:#cbd5e1; margin-bottom:12px;">
          ${escapeHtml(errorGuidance)}
        </p>
        <div style="font-family:monospace; font-size:0.8rem; color:#fca5a5; background:rgba(0,0,0,0.3); padding:8px 12px; border-radius:6px; margin-bottom:14px; word-break:break-word;">
          ${escapeHtml(errorMessage)}
        </div>
        <button type="button" class="btn-secondary btn-sm" onclick="runRealScan('${escapeHtml(query)}')">Retry Real Scan ↻</button>
      </div>
    `;
  } finally {
    if (btnEl) {
      btnEl.innerHTML = '<span>Analyze with ScamScope</span>';
      btnEl.style.opacity = '1';
      btnEl.disabled = false;
    }
  }
}

function renderRealScanResult(data) {
  const dashContainer = document.getElementById('landingScanResultDash');
  if (!dashContainer) return;

  const appName = data.app_name || 'Unknown Application';
  const packageName = data.package_name && data.package_name !== 'Not available' ? data.package_name : null;
  const developer = data.developer && data.developer !== 'Not available' ? data.developer : 'Not disclosed';
  const identifiedLender = data.identified_lender || 'Unverified / Not Identified';
  const regStatus = data.regulatory_verification_status || 'UNKNOWN';
  const regLabel = data.regulatory_status_label || regStatus;
  const riskCategory = data.overall_risk_category || 'INSUFFICIENT EVIDENCE';
  const riskBand = data.risk_band || (riskCategory === 'INSUFFICIENT EVIDENCE' ? 'GREY' : (riskCategory === 'LOWER OBSERVED RISK' ? 'GREEN' : (riskCategory === 'HIGH RISK' ? 'RED' : 'YELLOW')));
  const numericScore = (data.overall_risk_score !== null && data.overall_risk_score !== undefined) ? Number(data.overall_risk_score) : null;
  const confidenceScore = data.confidence_score !== undefined ? `${Math.round(data.confidence_score * 100)}%` : 'N/A';
  const confidenceLevel = data.confidence_level || (numericScore === null ? 'LOW' : 'MEDIUM');

  // Explicit Assessment State (Feature 2)
  const assessmentState = data.assessment_state || (
    data.overall_risk_category === 'HIGH RISK' ? 'HIGH RISK' :
    (data.overall_risk_category === 'ELEVATED RISK' ? 'CAUTION' :
    (data.overall_risk_category === 'LOWER OBSERVED RISK' ? 'NO MAJOR ISSUES DETECTED' : 'INSUFFICIENT EVIDENCE'))
  );

  let badgeClass = 'badge-gray';
  let badgeText = assessmentState;
  let bandColor = '#94a3b8';
  let iconEmoji = '🛡️';

  if (assessmentState === 'HIGH RISK') {
    badgeClass = 'badge-red';
    badgeText = 'HIGH RISK';
    bandColor = '#ef4444';
    iconEmoji = '🚨';
  } else if (assessmentState === 'CAUTION') {
    badgeClass = 'badge-yellow';
    badgeText = 'CAUTION';
    bandColor = '#f59e0b';
    iconEmoji = '⚠️';
  } else if (assessmentState === 'NO MAJOR ISSUES DETECTED') {
    badgeClass = 'badge-green';
    badgeText = 'NO MAJOR ISSUES DETECTED';
    bandColor = '#10b981';
    iconEmoji = '🛡️';
  } else {
    badgeClass = 'badge-gray';
    badgeText = 'INSUFFICIENT EVIDENCE';
    bandColor = '#94a3b8';
    iconEmoji = '⚪';
  }

  // Format Review Intelligence text & complaint counts (Priority 6: Disclose model limitations)
  const reviewSummary = data.review_complaint_summary || {};
  const reviewsAnalyzedCount = reviewSummary.reviews_analyzed || 0;
  let reviewText = '0 customer reviews retrieved (Review data unavailable from store for this query; reviews not evaluated).';
  let complaintPatternsHtml = '<span style="color:#94a3b8;">Review data unavailable — cannot evaluate complaint signals</span>';

  if (reviewsAnalyzedCount > 0) {
    const fraudIndicators = reviewSummary.fraud_indicators_detected || [];
    if (fraudIndicators.length > 0) {
      reviewText = `${reviewsAnalyzedCount} live customer reviews analyzed via Model B NLP.`;
      complaintPatternsHtml = fraudIndicators.map(f => 
        `<div style="font-size:0.75rem; color:#f87171; margin-top:2px;">• <strong>${escapeHtml(f.signal)}</strong> (${f.count || 1} occurrences) [${escapeHtml(f.severity || 'HIGH')}]</div>`
      ).join('');
    } else {
      reviewText = `${reviewsAnalyzedCount} live customer reviews analyzed via Model B NLP. Zero complaint patterns flagged in analyzed sample.`;
      complaintPatternsHtml = '<span style="color:#cbd5e1;">No harassment patterns detected in retrieved sample (' + reviewsAnalyzedCount + ' reviews). <br><em style="font-size:0.72rem; color:#94a3b8;">Notice: Absence of detected complaints in sample does NOT prove zero complaints exist or guarantee safety; low-prevalence categories have documented recall limitations.</em></span>';
    }
  }

  // Format Technical-Security Assessment text
  const secAssessment = data.technical_security_assessment || {};
  let permissionText = 'Not Evaluated (No APK or manifest provided. Store web listings do not expose AndroidManifest.xml permissions).';
  if (secAssessment.evaluated) {
    const pred = secAssessment.prediction || 'BENIGN_PROFILE';
    const count = secAssessment.declared_permissions_count || 0;
    const level = secAssessment.risk_level || 'EVALUATED';
    permissionText = `${escapeHtml(pred)}: ${count} permissions analyzed (${escapeHtml(level)}).`;
  }

  // Regulatory display color
  let regColor = '#fbbf24';
  if (regStatus === 'CONFIRMED_REGULATED_DLA') {
    regColor = '#34d399';
  } else if (regStatus === 'CONFIRMED_UNAUTHORIZED_ALERT' || regStatus === 'SUSPECTED_IMPERSONATION_CLONE') {
    regColor = '#f87171';
  }

  // Format observations and lender relationship evidence
  let observations = [];
  if (data.positive_trust_indicators && data.positive_trust_indicators.length > 0) {
    observations.push(...data.positive_trust_indicators);
  }
  if (data.evidence_backed_risk_indicators && data.evidence_backed_risk_indicators.length > 0) {
    observations.push(...data.evidence_backed_risk_indicators);
  }
  const observationsText = observations.length > 0 
    ? observations.slice(0, 4).map(o => `• ${escapeHtml(o)}`).join('<br>')
    : 'Evidence cross-referenced against authoritative RBI registries and Google Play live data.';

  // Format search candidates only if multiple genuine variants exist
  let candidatesHtml = '';
  if (data.search_candidates && data.search_candidates.length > 1) {
    candidatesHtml = `
      <div style="margin-top: 12px; padding: 10px 12px; background: rgba(139, 92, 246, 0.08); border: 1px dashed rgba(139, 92, 246, 0.3); border-radius: 8px;">
        <div style="font-size:0.75rem; color:#c4b5fd; font-weight:600; margin-bottom:6px;">Multiple related app editions matched — Select specific candidate:</div>
        <div style="display:flex; flex-wrap:wrap; gap:6px;">
          ${data.search_candidates.map(c => `
            <button type="button" class="btn-candidate-chip" data-pkg="${escapeHtml(c.appId)}" style="font-size:0.72rem; padding:4px 8px; border-radius:4px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); color:#fff; cursor:pointer;">
              ${escapeHtml(c.title)} (<code>${escapeHtml(c.appId)}</code>)
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Format checked sources pills
  let sourcesHtml = '';
  if (data.checked_sources && data.checked_sources.length > 0) {
    sourcesHtml = `
      <div style="margin-top: 14px; font-size: 0.75rem; color: #94a3b8;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <span style="font-weight: 600; color: #e2e8f0;">Verified Data Sources:</span>
          <span style="font-size: 0.7rem; color: #64748b;">Retrieved: ${data.last_verification_timestamp ? new Date(data.last_verification_timestamp).toLocaleString() : 'Just now'}</span>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px;">
          ${data.checked_sources.map(s => `
            <span style="display: inline-block; padding: 2px 7px; border-radius: 4px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); font-size:0.72rem;">
              ${escapeHtml(s.source)}: <strong style="color: ${s.status.includes('LIVE') || s.status.includes('CONFIRMED') || s.status.includes('MATCH') ? '#34d399' : (s.status.includes('FAILED') || s.status.includes('ALERT') ? '#f87171' : '#fbbf24')};">${escapeHtml(s.status)}</strong>${s.count ? ` (${s.count})` : ''}
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Missing information and next steps
  let missingInfoHtml = '';
  if (data.missing_information && data.missing_information.length > 0) {
    missingInfoHtml = `
      <div style="margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: rgba(245, 158, 11, 0.05); border: 1px solid rgba(245, 158, 11, 0.2);">
        <div class="dash-meta-label" style="color: #fbbf24; font-size: 0.72rem;">⚠️ Missing Evidence / Information</div>
        <div style="font-size: 0.75rem; color: #cbd5e1; margin-top: 3px; line-height: 1.4;">
          ${data.missing_information.map(m => `<div>• ${escapeHtml(m)}</div>`).join('')}
        </div>
      </div>
    `;
  }

  // Play Store icon or fallback
  const iconImgHtml = data.play_store_metadata && data.play_store_metadata.icon
    ? `<img src="${escapeHtml(data.play_store_metadata.icon)}" alt="App Icon" style="width:40px; height:40px; border-radius:8px; object-fit:cover;">`
    : iconEmoji;

  const warningText = data.explanation || 'Always verify registered entity names and NBFC certificate numbers on the official RBI website before borrowing.';
  const actionText = (data.recommended_next_steps && data.recommended_next_steps.length > 0)
    ? data.recommended_next_steps[0]
    : 'Verify the Key Fact Statement (KFS) directly with the lender before accepting any loan agreement.';

  // Build the Risk Assessment panel (Numeric score bar OR Evidence Status Indicator)
  let riskAssessmentHtml = '';
  if (numericScore !== null) {
    riskAssessmentHtml = `
      <div class="risk-header-row">
        <span style="font-size:0.85rem; font-weight:700; color:#fff;">Calculated Risk Assessment</span>
        <span class="risk-level-badge ${badgeClass}">${numericScore}/100</span>
      </div>
      <div class="risk-gauge-bar">
        <div class="risk-gauge-fill" style="width: ${Math.max(6, numericScore)}%; background: ${bandColor};"></div>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:#94a3b8; margin-top:-10px; margin-bottom:14px;">
        <span>0 (Lower Risk)</span>
        <span>Score: <strong style="color:${bandColor};">${numericScore}/100</strong></span>
        <span>100 (High Risk)</span>
      </div>
    `;
  } else {
    riskAssessmentHtml = `
      <div style="padding: 14px 16px; border-radius: 8px; background: rgba(148, 163, 184, 0.08); border: 1px dashed rgba(148, 163, 184, 0.35); margin-bottom: 16px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:1.1rem;">⚪</span>
          <span style="font-size:0.85rem; font-weight:700; color:#cbd5e1;">NO VALIDATED NUMERIC SCORE AVAILABLE</span>
        </div>
        <p style="font-size:0.75rem; color:#94a3b8; margin-top:5px; line-height:1.45;">
          This application entity is unverified in RBI registries, and no empirical user reviews or APK manifest permissions are available. ScamScope does not fabricate default numeric scores.
        </p>
      </div>
    `;
  }

  dashContainer.innerHTML = `
    <!-- Left Column: App & Lender Metadata -->
    <div class="dash-left">
      <div class="dash-app-header">
        <div class="dash-app-icon" style="background: ${bandColor}; display:flex; align-items:center; justify-content:center; overflow:hidden;">
          ${iconImgHtml}
        </div>
        <div class="dash-app-title">
          <h3>
            ${escapeHtml(appName)}
            <span class="risk-level-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
          </h3>
          <p>Package ID: <code>${escapeHtml(packageName || 'Not available on Play Store')}</code></p>
        </div>
      </div>

      ${candidatesHtml}

      <!-- Unified 9-Pillar Digital Lending Threat Intelligence Grid -->
      <div class="dash-meta-grid" style="margin-top: 14px;">
        <div class="dash-meta-item">
          <div class="dash-meta-label">1. Exact App Name</div>
          <div class="dash-meta-value">${escapeHtml(appName)}</div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">2. Exact Package ID</div>
          <div class="dash-meta-value"><code>${escapeHtml(packageName || 'Not available on Play Store')}</code></div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">3. App Developer & Website</div>
          <div class="dash-meta-value">
            ${escapeHtml(developer)}
            ${data.unified_threat_report?.pillar_1_app_identity?.developer_website ? `<br><a href="${escapeHtml(data.unified_threat_report.pillar_1_app_identity.developer_website)}" target="_blank" rel="noopener noreferrer" style="color:#c084fc; font-size:0.75rem;">${escapeHtml(data.unified_threat_report.pillar_1_app_identity.developer_website)} ↗</a>` : ''}
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">4. Regulated Lending Partner(s)</div>
          <div class="dash-meta-value">
            <strong>${escapeHtml(identifiedLender)}</strong>
            ${data.documented_lending_partners && data.documented_lending_partners.length > 1 ? `
              <div style="font-size:0.73rem; color:#cbd5e1; margin-top:4px;">
                <span style="color:#34d399; font-weight:600;">Multi-Lender / LSP Network (${data.distinct_entities_count || data.documented_lending_partners.length} Entities):</span><br>
                ${data.documented_lending_partners.map(p => `• ${escapeHtml(p)}`).join('<br>')}
              </div>
            ` : ''}
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">5. Regulatory Verification Status</div>
          <div class="dash-meta-value" style="color: ${regColor};">
            <strong>${escapeHtml(regLabel)}</strong>
            ${data.unified_threat_report?.pillar_3_regulatory_verification?.grievance_officer ? `<div style="font-size:0.72rem; color:#94a3b8; margin-top:2px;">Grievance Officer: ${escapeHtml(data.unified_threat_report.pillar_3_regulatory_verification.grievance_officer)}</div>` : ''}
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">6. Spam & Harassment Call Findings</div>
          <div class="dash-meta-value">
            <span style="display:inline-block; padding:2px 8px; border-radius:12px; font-size:0.72rem; font-weight:bold; ${data.unified_threat_report?.pillar_4_spam_call_findings?.threat_state === 'HIGH RISK' ? 'background:rgba(239,68,68,0.2); color:#f87171;' : (data.unified_threat_report?.pillar_4_spam_call_findings?.threat_state === 'CAUTION' ? 'background:rgba(245,158,11,0.2); color:#fbbf24;' : 'background:rgba(52,211,153,0.15); color:#34d399;')}">
              ${escapeHtml(data.unified_threat_report?.pillar_4_spam_call_findings?.threat_state || 'NO MAJOR ISSUES DETECTED')}
            </span>
            <div style="font-size:0.75rem; color:#cbd5e1; margin-top:4px; line-height:1.4;">
              ${escapeHtml(data.unified_threat_report?.pillar_4_spam_call_findings?.summary || 'No predatory collection calls linked.')}
            </div>
            ${data.unified_threat_report?.pillar_3_regulatory_verification?.grievance_contacts?.length > 0 ? `
              <div style="margin-top:4px; font-size:0.72rem; color:#94a3b8;">
                Verified Official Contacts: ${data.unified_threat_report.pillar_3_regulatory_verification.grievance_contacts.map(c => `<code>${escapeHtml(c.contact)}</code> <span class="badge-attribution-verified" style="font-size:0.65rem; padding:1px 5px; border-radius:4px; background:rgba(52,211,153,0.2); color:#34d399;">VERIFIED_LINK</span>`).join(', ')}
              </div>
            ` : ''}
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">7. WhatsApp / SMS Threat Findings</div>
          <div class="dash-meta-value">
            <span style="display:inline-block; padding:2px 8px; border-radius:12px; font-size:0.72rem; font-weight:bold; ${data.unified_threat_report?.pillar_5_messaging_threat_findings?.threat_state === 'HIGH RISK' ? 'background:rgba(239,68,68,0.2); color:#f87171;' : (data.unified_threat_report?.pillar_5_messaging_threat_findings?.threat_state === 'CAUTION' ? 'background:rgba(245,158,11,0.2); color:#fbbf24;' : 'background:rgba(52,211,153,0.15); color:#34d399;')}">
              ${escapeHtml(data.unified_threat_report?.pillar_5_messaging_threat_findings?.threat_state || 'NO MAJOR ISSUES DETECTED')}
            </span>
            <div style="font-size:0.75rem; color:#cbd5e1; margin-top:4px; line-height:1.4;">
              ${escapeHtml(data.unified_threat_report?.pillar_5_messaging_threat_findings?.summary || 'No extortion messages or advance-fee scams linked.')}
            </div>
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">8. Real Reviews & Complaint Analysis</div>
          <div class="dash-meta-value">${escapeHtml(reviewText)}</div>
        </div>
        <div class="dash-meta-item" style="grid-column: 1 / -1;">
          <div class="dash-meta-label">9. Harassment & Recovery Conduct Evidence</div>
          <div class="dash-meta-value">
            ${complaintPatternsHtml}
            ${data.unified_threat_report?.pillar_6_harassment_and_recovery?.findings?.length > 0 ? `
              <div style="font-size:0.75rem; color:#cbd5e1; margin-top:4px; line-height:1.4;">
                ${data.unified_threat_report.pillar_6_harassment_and_recovery.findings.map(f => `<div>• ${escapeHtml(f)}</div>`).join('')}
              </div>
            ` : ''}
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">10. Financial Terms & Loan Agreement Transparency</div>
          <div class="dash-meta-value">
            ${data.unified_threat_report?.pillar_7_financial_transparency?.evaluated ? `
              <div style="font-size:0.76rem; color:#34d399; font-weight:600;">Audited from Uploaded Agreement</div>
              <div style="font-size:0.73rem; color:#cbd5e1; margin-top:2px;">
                APR: <strong>${escapeHtml(data.unified_threat_report.pillar_7_financial_transparency.extracted_terms?.annual_percentage_rate?.value || 'UNKNOWN')}</strong> • 
                Cooling-off: <strong>${escapeHtml(data.unified_threat_report.pillar_7_financial_transparency.extracted_terms?.cooling_off_period?.value || 'UNKNOWN')}</strong>
              </div>
            ` : `
              <span style="font-size:0.76rem; color:#94a3b8; font-style:italic;">NOT EVALUATED (No loan agreement or KFS PDF uploaded for this application).</span>
            `}
          </div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">11. Technical Security Assessment</div>
          <div class="dash-meta-value">${escapeHtml(permissionText)}</div>
        </div>
      </div>

      <div style="margin-top: 14px; padding: 12px 14px; border-radius: 10px; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06);">
        <div class="dash-meta-label">Lender Relationship & Trust Evidence</div>
        <p style="font-size:0.82rem; color:#cbd5e1; margin-top:4px; line-height:1.5;">${observationsText}</p>
      </div>

      <details style="margin-top: 12px; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 10px 14px; cursor: pointer;">
        <summary style="font-size: 0.8rem; font-weight: 700; color: #fff; outline: none;">
          🔍 Why this result? (Detailed Signal & Rule Breakdown)
        </summary>
        <div style="margin-top: 8px; font-size: 0.78rem; color: #cbd5e1; line-height: 1.5;">
          ${data.rule_triggers && data.rule_triggers.length > 0 ? `<div style="font-family:monospace; margin-bottom:6px; color:#c084fc;">Rule Triggers: ${escapeHtml(data.rule_triggers.join(', '))}</div>` : ''}
          ${data.regulatory_status_label ? `<div>Regulatory Status: <strong style="color:${regColor}">${escapeHtml(data.regulatory_status_label)}</strong></div>` : ''}
          ${data.safety_disclaimer ? `<div style="margin-top:6px; font-style:italic; color:#94a3b8;">${escapeHtml(data.safety_disclaimer)}</div>` : ''}
        </div>
      </details>

      ${missingInfoHtml}
      ${sourcesHtml}
    </div>

    <!-- Right Column: Risk Gauge, Confidence & Actions -->
    <div class="dash-risk-panel">
      <div>
        ${riskAssessmentHtml}

        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-radius:6px; background:rgba(255,255,255,0.03); margin-bottom:14px; font-size:0.75rem;">
          <span style="color:#94a3b8;">Evidence Completeness:</span>
          <span style="color:#fff; font-weight:600;">${confidenceScore} (<span style="color:${confidenceLevel === 'HIGH' ? '#34d399' : (confidenceLevel === 'LOW' ? '#94a3b8' : '#fbbf24')};">${confidenceLevel}</span>)</span>
        </div>
        
        <div style="margin-bottom: 14px;">
          <div class="dash-meta-label" style="color: ${bandColor};">⚠️ Regulatory & ML Analysis Summary</div>
          <p style="font-size:0.82rem; color:#e2e8f0; line-height:1.5; margin-top:3px;">${escapeHtml(warningText)}</p>
        </div>

        <div>
          <div class="dash-meta-label">Recommended Next Steps & Diligence</div>
          <p class="dash-action-note">${escapeHtml(actionText)}</p>
        </div>
      </div>

      <div style="display:flex; gap:10px; margin-top:16px;">
        <a href="scan.html?app=${encodeURIComponent(appName)}${packageName ? `&pkg=${encodeURIComponent(packageName)}` : ''}" class="btn-primary btn-sm" style="flex:1; text-align:center;">
          Open Deep Scan Report ↗
        </a>
      </div>
    </div>
  `;

  // Attach click listener for candidate chips
  dashContainer.querySelectorAll('.btn-candidate-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const pkg = chip.getAttribute('data-pkg');
      if (pkg) {
        runRealScan(pkg);
      }
    });
  });

  dashContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* --------------------------------------------------------------------------
   3. Newsletter Subscription Micro-interaction
   -------------------------------------------------------------------------- */
function initNewsletter() {
  const form = document.getElementById('newsletterForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = form.querySelector('input');
    if (input && input.value.includes('@')) {
      form.innerHTML = '<span style="font-size:0.85rem; color:#34d399; font-weight:600; padding:8px 12px;">✓ Subscribed to ScamScope Safety Alerts!</span>';
    }
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

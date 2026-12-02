/**
 * ScamScope — Threat Intelligence & Borrower Protection Suite Controller
 * Powers:
 * 1. AI Loan Agreement & Key Fact Statement (KFS) Analyzer
 * 2. SMS & WhatsApp Scam Classifier (Model C)
 * 3. Privacy-Preserving Caller Reputation & Threat Lookup
 * 4. Multi-Channel Community Reporting & Evidence Preservation
 */

document.addEventListener('DOMContentLoaded', () => {
  initThreatSuiteTabs();
  initLoanDocAnalyzer();
  initMessageScanner();
  initCallerLookup();
  initThreatReporter();
});

/* --------------------------------------------------------------------------
   1. Tab Navigation Controller
   -------------------------------------------------------------------------- */
function initThreatSuiteTabs() {
  const tabBtns = document.querySelectorAll('.threat-tab-btn');
  const tabPanes = document.querySelectorAll('.threat-tab-pane');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-threat-tab');
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.add('active');
    });
  });
}

/* --------------------------------------------------------------------------
   2. AI Loan Agreement & KFS PDF Analyzer
   -------------------------------------------------------------------------- */
function initLoanDocAnalyzer() {
  const fileInput = document.getElementById('loanDocFileInput');
  const analyzeBtn = document.getElementById('analyzeLoanDocBtn');
  const resultDiv = document.getElementById('loanDocResult');
  const demoKfsBtn = document.getElementById('demoKfsBtn');
  const demoPredatoryBtn = document.getElementById('demoPredatoryDocBtn');

  if (!fileInput || !analyzeBtn) return;

  // Preset 1: Sample Compliant KFS (Simulated)
  if (demoKfsBtn) {
    demoKfsBtn.addEventListener('click', () => {
      renderSimulatedLoanDoc({
        evaluated: true,
        status: "SUCCESS",
        document_metadata: {
          filename: "KreditBee_Krazybee_Sample_KFS.pdf",
          page_count: 3,
          analyzed_at: new Date().toISOString()
        },
        extracted_terms: {
          annual_percentage_rate: { value: "24.5% p.a.", page_number: 1, excerpt: "...All-inclusive Annual Percentage Rate (APR) is 24.5% p.a. including all upfront charges..." },
          interest_rate: { value: "18.0% p.a.", page_number: 1, excerpt: "...Rate of interest is 18.0% per annum on reducing balance basis..." },
          interest_calculation_method: { value: "reducing balance", page_number: 1, excerpt: "...calculated monthly on reducing balance basis..." },
          processing_charges: { value: "Rs. 1,250 + GST", page_number: 2, excerpt: "...One-time Processing Fee is Rs. 1,250 plus applicable GST..." },
          penal_charges: { value: "2% per month on overdue principal", page_number: 2, excerpt: "...Penal charges for late repayment: 2% per month on overdue principal. No compounding..." },
          cooling_off_period: { value: "3 days", page_number: 2, excerpt: "...A cooling-off / look-up period of 3 days is provided during which borrower may exit by repaying principal..." },
          grievance_redressal_officer: { value: "Nodal Grievance Officer, Krazybee Services Ltd", page_number: 3, excerpt: "...Grievance Redressal Officer: Mr. Sharma, Email: grievance@kreditbee.in, Phone: 080-44292200..." },
          grievance_email: { value: "grievance@kreditbee.in", page_number: 3, excerpt: "...Email: grievance@kreditbee.in..." }
        },
        rbi_compliance_audit: [
          { rule_id: "RBI_KFS_MANDATE", title: "Key Fact Statement (KFS) Inclusion", status: "COMPLIANT", severity: "LOW", authority_source: "RBI Circular Feb 2024", finding: "Standardized Key Fact Statement (KFS) is explicitly included." },
          { rule_id: "RBI_COOLING_OFF", title: "Cooling-Off Period Stated", status: "COMPLIANT", severity: "LOW", authority_source: "RBI Master Direction Sept 2022", finding: "Cooling-off period of 3 days explicitly provided." },
          { rule_id: "RBI_FAIR_PENAL_CHARGES", title: "Penal Charges Disclosed", status: "COMPLIANT", severity: "LOW", authority_source: "RBI Fair Lending Directive Jan 2024", finding: "Penal charges are reasonable, distinct, and non-compounding." },
          { rule_id: "RBI_GRIEVANCE_OFFICER", title: "Grievance Redressal Officer Stated", status: "COMPLIANT", severity: "LOW", authority_source: "RBI Master Direction Sept 2022", finding: "Dedicated Nodal Grievance Officer & email disclosed." }
        ],
        contradictions_detected: [],
        overall_contract_risk: {
          threat_state: "NO MAJOR ISSUES DETECTED",
          summary: "Key disclosures and RBI digital lending compliance benchmarks are present in the document.",
          compliant_count: 4,
          non_compliant_count: 0
        }
      });
    });
  }

  // Preset 2: Sample Predatory 7-Day Agreement (Simulated)
  if (demoPredatoryBtn) {
    demoPredatoryBtn.addEventListener('click', () => {
      renderSimulatedLoanDoc({
        evaluated: true,
        status: "SUCCESS",
        document_metadata: {
          filename: "SpeedyRupee_7Day_Agreement.pdf",
          page_count: 1,
          analyzed_at: new Date().toISOString()
        },
        extracted_terms: {
          annual_percentage_rate: { value: "UNKNOWN", page_number: null, excerpt: null },
          interest_rate: { value: "35% for 7 days", page_number: 1, excerpt: "...Daily interest 5%, total tenure 7 days..." },
          interest_calculation_method: { value: "flat rate", page_number: 1, excerpt: "...calculated as flat rate on initial amount..." },
          processing_charges: { value: "Rs. 2,200", page_number: 1, excerpt: "...Platform facilitation and cloud access fee Rs. 2,200 deducted before transfer..." },
          penal_charges: { value: "Rs. 450 per day compounding", page_number: 1, excerpt: "...Overdue penalty Rs. 450 per day added to loan principal balance..." },
          tenure: { value: "7 days", page_number: 1, excerpt: "...Repayment tenure: strictly 7 days from disbursal..." },
          cooling_off_period: { value: "UNKNOWN", page_number: null, excerpt: null },
          grievance_redressal_officer: { value: "UNKNOWN", page_number: null, excerpt: null }
        },
        rbi_compliance_audit: [
          { rule_id: "RBI_KFS_MANDATE", title: "Key Fact Statement (KFS) Missing", status: "NON_COMPLIANT", severity: "CRITICAL", authority_source: "RBI Circular Feb 2024", finding: "No standardized KFS format found in agreement." },
          { rule_id: "RBI_COOLING_OFF", title: "Cooling-off Period Missing", status: "NON_COMPLIANT", severity: "HIGH", authority_source: "RBI Master Direction Sept 2022", finding: "No cooling-off or look-up period provided." },
          { rule_id: "RBI_FAIR_PENAL_CHARGES", title: "Compounding Penal Interest Prohibited", status: "NON_COMPLIANT", severity: "CRITICAL", authority_source: "RBI Notification Jan 2024", finding: "Agreement specifies compounding penal fees added to principal, violating RBI directives." },
          { rule_id: "RBI_GRIEVANCE_OFFICER", title: "Grievance Redressal Contacts Missing", status: "NON_COMPLIANT", severity: "HIGH", authority_source: "RBI Master Direction Sept 2022", finding: "No Grievance Officer details disclosed." }
        ],
        contradictions_detected: [
          { type: "PREDATORY_SHORT_TENURE_TRAP", severity: "CRITICAL", detail: "Loan tenure is stated as '7 days'. Predatory 7-day loans violate RBI lending standards and frequently engage in contact extortion." },
          { type: "FLAT_INTEREST_RATE_DISCLOSURE", severity: "HIGH", detail: "Flat rate interest conceals true borrowing cost; effective annual APR exceeds 400%." }
        ],
        overall_contract_risk: {
          threat_state: "HIGH RISK",
          summary: "Serious regulatory violations and predatory terms detected (Compounding penal charges, missing KFS, 7-day loan trap).",
          compliant_count: 0,
          non_compliant_count: 4
        }
      });
    });
  }

  // Upload handler
  analyzeBtn.addEventListener('click', async () => {
    if (!fileInput.files || fileInput.files.length === 0) {
      alert("Please select a PDF loan agreement or Key Fact Statement to analyze.");
      return;
    }

    const file = fileInput.files[0];
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      alert("Please upload a valid PDF document.");
      return;
    }

    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = "<span>⏳ Extracting Terms & Auditing against RBI Rules...</span>";
    resultDiv.style.display = "block";
    resultDiv.innerHTML = `<div style="padding: 24px; text-align: center; color: #94a3b8;">Analyzing "${file.name}" with pypdf and RBI regulatory compliance rules...</div>`;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result.split(',')[1];
        const res = await fetch('/api/threats/loan-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pdfBase64: base64Data, filename: file.name })
        });
        const data = await res.json();
        if (data.success && data.result) {
          renderSimulatedLoanDoc(data.result);
        } else {
          resultDiv.innerHTML = `<div class="result-alert error">Error: ${data.message || data.error || 'Failed to analyze document'}</div>`;
        }
      } catch (err) {
        resultDiv.innerHTML = `<div class="result-alert error">Error connecting to analysis engine: ${err.message}</div>`;
      } finally {
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = "<span>Analyze Loan Agreement</span>";
      }
    };
    reader.readAsDataURL(file);
  });
}

function renderSimulatedLoanDoc(result) {
  const resultDiv = document.getElementById('loanDocResult');
  if (!resultDiv) return;

  const risk = result.overall_contract_risk || { threat_state: "CAUTION", summary: "Review terms carefully." };
  const badgeClass = risk.threat_state === "HIGH RISK" ? "badge-red" : (risk.threat_state === "NO MAJOR ISSUES DETECTED" ? "badge-green" : "badge-amber");

  const terms = result.extracted_terms || {};
  const audit = result.rbi_compliance_audit || [];
  const contradictions = result.contradictions_detected || [];

  let termsHtml = `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-top: 16px;">
      <div class="dash-meta-item">
        <div class="dash-meta-label">All-Inclusive APR</div>
        <div class="dash-meta-value">${terms.annual_percentage_rate?.value || 'UNKNOWN'}</div>
        <div style="font-size:0.7rem; color:#94a3b8;">Page: ${terms.annual_percentage_rate?.page_number || 'N/A'}</div>
      </div>
      <div class="dash-meta-item">
        <div class="dash-meta-label">Interest Rate & Method</div>
        <div class="dash-meta-value">${terms.interest_rate?.value || 'UNKNOWN'} (${terms.interest_calculation_method?.value || 'UNKNOWN'})</div>
        <div style="font-size:0.7rem; color:#94a3b8;">Page: ${terms.interest_rate?.page_number || 'N/A'}</div>
      </div>
      <div class="dash-meta-item">
        <div class="dash-meta-label">Processing Charges</div>
        <div class="dash-meta-value">${terms.processing_charges?.value || 'UNKNOWN'}</div>
        <div style="font-size:0.7rem; color:#94a3b8;">Page: ${terms.processing_charges?.page_number || 'N/A'}</div>
      </div>
      <div class="dash-meta-item">
        <div class="dash-meta-label">Penal Charges</div>
        <div class="dash-meta-value">${terms.penal_charges?.value || 'UNKNOWN'}</div>
        <div style="font-size:0.7rem; color:#94a3b8;">Page: ${terms.penal_charges?.page_number || 'N/A'}</div>
      </div>
      <div class="dash-meta-item">
        <div class="dash-meta-label">Cooling-Off Period</div>
        <div class="dash-meta-value" style="color:${terms.cooling_off_period?.value !== 'UNKNOWN' ? '#34d399' : '#f87171'};">
          ${terms.cooling_off_period?.value || 'UNKNOWN (Mandatory under RBI)'}
        </div>
        <div style="font-size:0.7rem; color:#94a3b8;">Page: ${terms.cooling_off_period?.page_number || 'N/A'}</div>
      </div>
      <div class="dash-meta-item">
        <div class="dash-meta-label">Grievance Redressal</div>
        <div class="dash-meta-value">${terms.grievance_email?.value || terms.grievance_redressal_officer?.value || 'UNKNOWN'}</div>
        <div style="font-size:0.7rem; color:#94a3b8;">Page: ${terms.grievance_email?.page_number || 'N/A'}</div>
      </div>
    </div>
  `;

  let auditHtml = audit.map(a => `
    <div style="padding: 12px 16px; border-radius: 8px; margin-bottom: 10px; background: rgba(255,255,255,0.02); border: 1px solid ${a.status === 'COMPLIANT' ? 'rgba(52, 211, 153, 0.25)' : 'rgba(239, 68, 68, 0.25)'};">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong style="color: ${a.status === 'COMPLIANT' ? '#34d399' : '#f87171'}; font-size:0.9rem;">
          ${a.status === 'COMPLIANT' ? '✓' : '⚠️'} ${a.title}
        </strong>
        <span style="font-size:0.72rem; color:#94a3b8;">${a.authority_source}</span>
      </div>
      <p style="font-size:0.82rem; color:#cbd5e1; margin-top:4px; line-height:1.4;">${a.finding}</p>
    </div>
  `).join('');

  let contraHtml = contradictions.length > 0 ? `
    <div style="margin-top: 16px; padding: 14px; border-radius: 8px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3);">
      <strong style="color: #f87171; font-size:0.92rem;">🚨 Warning Signals & Predatory Term Contradictions:</strong>
      <ul style="margin: 8px 0 0 18px; font-size: 0.82rem; color: #fca5a5;">
        ${contradictions.map(c => `<li><strong>${c.type}:</strong> ${c.detail}</li>`).join('')}
      </ul>
    </div>
  ` : '';

  resultDiv.style.display = "block";
  resultDiv.innerHTML = `
    <div class="glass-panel" style="padding: 24px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--border-purple);">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 16px;">
        <div>
          <h3 style="color:#fff; margin:0; font-size:1.25rem;">📄 Loan Document Audit: ${result.document_metadata?.filename || 'Document'}</h3>
          <p style="font-size:0.8rem; color:#94a3b8; margin:4px 0 0;">Pages: ${result.document_metadata?.page_count || 1} • Evaluated: ${new Date(result.document_metadata?.analyzed_at || Date.now()).toLocaleTimeString()}</p>
        </div>
        <span class="risk-level-badge ${badgeClass}" style="font-size:0.88rem; padding:6px 14px;">${risk.threat_state}</span>
      </div>

      <div style="margin-top: 16px;">
        <h4 style="font-size:0.95rem; color:#e2e8f0; margin-bottom:8px;">Extracted Disclosure Terms (Direct Excerpts)</h4>
        ${termsHtml}
      </div>

      ${contraHtml}

      <div style="margin-top: 20px;">
        <h4 style="font-size:0.95rem; color:#e2e8f0; margin-bottom:12px;">RBI Digital Lending Compliance Checklist</h4>
        ${auditHtml}
      </div>

      <div style="margin-top: 16px; padding: 12px; background: rgba(255,255,255,0.02); border-radius: 8px; font-size: 0.76rem; color: #94a3b8;">
        ⚖️ <strong>Regulatory Citation:</strong> Benchmarked against RBI Master Direction on Digital Lending (DOR.CRE.REC.65/21.04.022/2022-23) and RBI Circular on Fair Lending Practice - Penal Charges (RBI/2023-24/53).
      </div>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   3. SMS & WhatsApp Scam Classifier (Model C)
   -------------------------------------------------------------------------- */
function initMessageScanner() {
  const msgInput = document.getElementById('threatMsgInput');
  const analyzeBtn = document.getElementById('analyzeMsgBtn');
  const resultDiv = document.getElementById('threatMsgResult');
  const presetChips = document.querySelectorAll('.msg-preset-chip');

  if (!msgInput || !analyzeBtn) return;

  const PRESETS = {
    blackmail: "We have downloaded all 450 contacts and gallery photos from your phone. If you don't repay Rs 9,000 in 20 minutes, we will send your morphed nude photos to your father and all WhatsApp groups.",
    advance_fee: "Dear customer, your pre-approved loan of Rs 2,50,000 is ready. Pay Rs 2,499 processing verification fee to UPI id quickloan@paytm to disburse in 10 mins.",
    impersonation: "State Bank of India Alert: Your SBI YONO loan of Rs 2,00,000 is on hold. Update PAN immediately at http://sbi-yono-loan-kyc.in to avoid cancellation.",
    legitimate: "Your EMI of Rs 3,420 for Loan A/C [ACCOUNT_REDACTED] with Krazybee Services Private Limited is due on 05-Nov-2026. Pay via KreditBee app or official netbanking."
  };

  presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const pKey = chip.getAttribute('data-msg-preset');
      if (PRESETS[pKey]) {
        msgInput.value = PRESETS[pKey];
        runMessageScan(PRESETS[pKey]);
      }
    });
  });

  analyzeBtn.addEventListener('click', () => {
    const text = msgInput.value.trim();
    if (!text) {
      alert("Please paste an SMS or WhatsApp message text to analyze.");
      return;
    }
    runMessageScan(text);
  });
}

async function runMessageScan(text) {
  const resultDiv = document.getElementById('threatMsgResult');
  const analyzeBtn = document.getElementById('analyzeMsgBtn');

  analyzeBtn.disabled = true;
  analyzeBtn.innerHTML = "<span>⏳ Analyzing with Model C NLP Classifier...</span>";
  resultDiv.style.display = "block";
  resultDiv.innerHTML = `<div style="padding: 20px; text-align: center; color: #94a3b8;">Redacting PII and evaluating linguistic threat vectors...</div>`;

  try {
    const res = await fetch('/api/threats/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, platform: 'SMS/WhatsApp' })
    });
    const data = await res.json();
    if (data.success && data.result) {
      renderMessageResult(data.result, data.piiRedacted);
    } else {
      resultDiv.innerHTML = `<div class="result-alert error">Error: ${data.message || 'Classification failed'}</div>`;
    }
  } catch (err) {
    resultDiv.innerHTML = `<div class="result-alert error">Failed to connect to classification service: ${err.message}</div>`;
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.innerHTML = "<span>Classify Message Threat</span>";
  }
}

function renderMessageResult(result, piiRedacted) {
  const resultDiv = document.getElementById('threatMsgResult');
  if (!resultDiv) return;

  const state = result.threat_state || "CAUTION";
  const badgeClass = state === "HIGH RISK" ? "badge-red" : (state === "NO MAJOR ISSUES DETECTED" ? "badge-green" : "badge-amber");

  resultDiv.style.display = "block";
  resultDiv.innerHTML = `
    <div class="glass-panel" style="padding: 24px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--border-purple); margin-top: 16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 14px;">
        <div>
          <span style="font-size:0.75rem; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px;">Message Category</span>
          <h3 style="color:#fff; margin:2px 0 0; font-size:1.2rem;">${result.category_display || result.category}</h3>
        </div>
        <span class="risk-level-badge ${badgeClass}" style="font-size:0.86rem; padding:6px 14px;">${state}</span>
      </div>

      <div style="margin-top: 14px; font-size: 0.84rem; color: #cbd5e1; line-height: 1.5;">
        <div style="display:flex; justify-content:space-between; margin-bottom: 6px;">
          <span>Confidence: <strong>${Math.round((result.confidence || 0.85) * 100)}%</strong></span>
          <span>Method: <strong>${result.detection_method || 'Ensemble NLP'}</strong></span>
          ${piiRedacted ? '<span style="color:#34d399;">🔒 PII Automatically Redacted</span>' : ''}
        </div>
      </div>

      <div style="margin-top: 14px; padding: 14px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-subtle);">
        <strong style="color: #fbbf24; font-size: 0.86rem;">Evidence Excerpt:</strong>
        <p style="font-size: 0.82rem; color: #e2e8f0; margin-top: 4px; font-style: italic;">"${result.evidence_excerpt || result.text_analyzed}"</p>
      </div>

      <div style="margin-top: 14px; padding: 16px; border-radius: 8px; background: ${state === 'HIGH RISK' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(139, 92, 246, 0.1)'}; border: 1px solid ${state === 'HIGH RISK' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(139, 92, 246, 0.3)'};">
        <strong style="color: ${state === 'HIGH RISK' ? '#f87171' : '#c084fc'}; font-size: 0.9rem;">🛡️ Immediate Recommended Action:</strong>
        <p style="font-size: 0.84rem; color: #f1f5f9; margin-top: 6px; line-height: 1.5;">${result.action_guidance || 'Verify through official banking channels.'}</p>
        
        <div style="display:flex; gap:10px; margin-top:12px; flex-wrap:wrap;">
          <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" class="btn-secondary btn-sm" style="font-size:0.75rem;">
            Report to Cyber Crime (1930) ↗
          </a>
          <a href="https://sachet.rbi.org.in" target="_blank" rel="noopener noreferrer" class="btn-secondary btn-sm" style="font-size:0.75rem;">
            RBI Sachet Portal ↗
          </a>
        </div>
      </div>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   4. Caller Reputation & Threat Lookup
   -------------------------------------------------------------------------- */
function initCallerLookup() {
  const callerInput = document.getElementById('threatCallerInput');
  const lookupBtn = document.getElementById('lookupCallerBtn');
  const resultDiv = document.getElementById('threatCallerResult');
  const presetChips = document.querySelectorAll('.caller-preset-chip');

  if (!callerInput || !lookupBtn) return;

  presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const phone = chip.getAttribute('data-caller-preset');
      callerInput.value = phone;
      runCallerLookup(phone);
    });
  });

  lookupBtn.addEventListener('click', () => {
    const phone = callerInput.value.trim();
    if (!phone) {
      alert("Please enter a telephone number to check.");
      return;
    }
    runCallerLookup(phone);
  });
}

async function runCallerLookup(phone) {
  const resultDiv = document.getElementById('threatCallerResult');
  const lookupBtn = document.getElementById('lookupCallerBtn');

  lookupBtn.disabled = true;
  lookupBtn.innerHTML = "<span>⏳ Checking Threat Registry & Truecaller Adapter...</span>";
  resultDiv.style.display = "block";
  resultDiv.innerHTML = `<div style="padding: 20px; text-align: center; color: #94a3b8;">Computing SHA-256 hash and querying community threat intelligence...</div>`;

  try {
    const res = await fetch('/api/threats/caller', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: phone })
    });
    const data = await res.json();
    if (data.success && data.result) {
      renderCallerResult(data.result);
    } else {
      resultDiv.innerHTML = `<div class="result-alert error">Error: ${data.message || 'Lookup failed'}</div>`;
    }
  } catch (err) {
    resultDiv.innerHTML = `<div class="result-alert error">Failed to connect to caller intelligence service: ${err.message}</div>`;
  } finally {
    lookupBtn.disabled = false;
    lookupBtn.innerHTML = "<span>Check Caller Reputation</span>";
  }
}

function renderCallerResult(result) {
  const resultDiv = document.getElementById('threatCallerResult');
  if (!resultDiv) return;

  const state = result.threat_state || "INSUFFICIENT EVIDENCE";
  const badgeClass = state === "HIGH RISK" ? "badge-red" : (state === "NO MAJOR ISSUES DETECTED" ? "badge-green" : (state === "CAUTION" ? "badge-amber" : ""));
  const badgeStyle = state === "INSUFFICIENT EVIDENCE" ? "background:rgba(148, 163, 184, 0.2); color:#cbd5e1; border:1px solid #94a3b8;" : "";

  resultDiv.style.display = "block";
  resultDiv.innerHTML = `
    <div class="glass-panel" style="padding: 24px; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--border-purple); margin-top: 16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 14px;">
        <div>
          <span style="font-size:0.75rem; color:#94a3b8; text-transform:uppercase;">Masked Phone Number</span>
          <h3 style="color:#fff; margin:2px 0 0; font-size:1.25rem;">${result.masked_number || 'Protected Number'}</h3>
          <p style="font-size:0.72rem; color:#94a3b8; margin:2px 0 0;">SHA-256 Hash: <code>${(result.caller_hash || '').substring(0, 16)}...</code></p>
        </div>
        <span class="risk-level-badge ${badgeClass}" style="${badgeStyle} font-size:0.86rem; padding:6px 14px;">${state}</span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 16px;">
        <div class="dash-meta-item">
          <div class="dash-meta-label">Reports Logged</div>
          <div class="dash-meta-value">${result.report_count || 0} Submissions</div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">Verification Status</div>
          <div class="dash-meta-value">${result.verification_status || 'UNKNOWN'}</div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">Call Pattern</div>
          <div class="dash-meta-value">${result.call_frequency || 'Sporadic / New'}</div>
        </div>
        <div class="dash-meta-item">
          <div class="dash-meta-label">Associated Entity</div>
          <div class="dash-meta-value">${result.associated_app_or_lender || result.associated_app || 'Unverified Caller'}</div>
        </div>
      </div>

      <div style="margin-top: 14px; padding: 12px 14px; border-radius: 8px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-subtle);">
        <strong style="color: #fbbf24; font-size: 0.86rem;">Summary & Alleged Conduct:</strong>
        <p style="font-size: 0.82rem; color: #cbd5e1; margin-top: 4px; line-height: 1.4;">
          ${result.alleged_conduct || result.summary || 'No documented predatory conduct recorded.'}
        </p>
      </div>

      <div style="margin-top: 14px; font-size: 0.78rem; color: #94a3b8; line-height: 1.5; padding: 10px; background: rgba(255,255,255,0.02); border-radius: 6px;">
        ℹ️ <strong>Accountability Rule:</strong> In accordance with borrower protection standards, a single report does not establish fraud. Multi-party corroboration and official cyber advisories are required before elevating to HIGH RISK.
      </div>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   5. Multi-Channel Incident Reporting
   -------------------------------------------------------------------------- */
function initThreatReporter() {
  const form = document.getElementById('threatIncidentForm');
  const alertDiv = document.getElementById('threatReportAlert');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');

    const channel = document.getElementById('reportChannel')?.value || 'APP';
    const appName = document.getElementById('reportTargetName')?.value || '';
    const phone = document.getElementById('reportPhoneInput')?.value || '';
    const concernType = document.getElementById('reportConcernType')?.value || '';
    const description = document.getElementById('reportDescription')?.value || '';
    const isHarassment = document.getElementById('reportHarassmentCheck')?.checked || false;

    if (!appName && !phone) {
      alert("Please provide either an App Name or a Telephone Number.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = "<span>⏳ Submitting to Protected Community Queue...</span>";

    try {
      const res = await fetch('/api/threats/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          appName: appName || phone,
          phoneNumber: phone,
          concernType,
          description,
          isHarassment
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alertDiv.style.display = "block";
        alertDiv.className = "result-alert success";
        alertDiv.innerHTML = `
          <strong>✓ Incident Logged Successfully (Tracking ID: ${data.reportId})</strong>
          <p style="margin-top:6px; font-size:0.84rem;">
            Your report has been safely registered with automated PII redaction. It is classified as <em>unverified pending review</em> to protect against malicious false reports.
          </p>
          <div style="margin-top:8px; font-size:0.82rem; color:#fcd34d;">
            Emergency Helpline: <strong>1930</strong> (National Cyber Crime Reporting Portal)
          </div>
        `;
        form.reset();
      } else {
        alertDiv.style.display = "block";
        alertDiv.className = "result-alert error";
        alertDiv.innerHTML = `Error: ${data.message || 'Submission failed'}`;
      }
    } catch (err) {
      alertDiv.style.display = "block";
      alertDiv.className = "result-alert error";
      alertDiv.innerHTML = `Network error: ${err.message}`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = "<span>Submit Protected Report</span>";
    }
  });
}

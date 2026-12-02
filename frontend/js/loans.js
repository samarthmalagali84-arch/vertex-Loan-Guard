document.getElementById('loanSearchForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const minScore = document.getElementById('creditScore').value;
    const amount = document.getElementById('loanAmount').value;
    const applicantName = document.getElementById('applicantName').value.trim();
    const consent = document.getElementById('loanConsent').checked;
    const resultDiv = document.getElementById('loanResults');

    resultDiv.innerHTML = '<p style="color:var(--text-secondary)">Searching local partner records...</p>';

    try {
        const response = await fetch('/api/partners/search', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({minScore, amount, query: applicantName})
        });
        
        let partners;
        try {
            partners = await response.json();
        } catch (jsonErr) {
            throw new Error(`Server returned status ${response.status} with non-JSON response.`);
        }
        
        if (!response.ok) {
            throw new Error(partners.message || `Partner search service returned status ${response.status}`);
        }

        if (!Array.isArray(partners) || !partners.length) {
            resultDiv.innerHTML = '<div class="partner-card"><strong>No matching local partner records</strong><p style="color:var(--text-secondary);margin-top:8px">Try a lower credit-score range or a smaller amount.</p></div>';
            return;
        }

        const firstPartner = partners[0];
        let application = null;
        try {
            const applicationResponse = await fetch('/api/partners/applications', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    applicantName,
                    creditScore: minScore,
                    amount,
                    purpose: 'GENERAL_LOAN_COMPARISON',
                    partnerName: firstPartner.partner_name,
                    actualLender: firstPartner.actual_lender,
                    consent
                })
            });
            if (applicationResponse.ok) {
                application = await applicationResponse.json();
            }
        } catch (appErr) {
            console.warn('Could not record demo application:', appErr);
        }

        let appBanner = '';
        if (application && application.applicationId) {
            appBanner = `
                <div class="partner-card" style="border-color:rgba(153,230,0,.35)">
                    <strong style="color:var(--vertex-lime)">Demo application saved</strong>
                    <p style="margin-top:6px"><strong>Reference:</strong> ${escapeHtml(application.applicationId)}</p>
                    <p style="color:var(--text-secondary);font-size:.84rem">Stored in the local SQLite database. No loan has been approved.</p>
                </div>
            `;
        }

        resultDiv.innerHTML = appBanner + partners.map(partner => {
            const pros = parseList(partner.pros);
            const cons = parseList(partner.cons);
            const loanAmount = Number(amount || partner.min_loan_amount);
            const processingFee = loanAmount * 0.02;
            const estimatedEmi = (loanAmount * (1 + partner.apr_min / 100)) / partner.tenure_max;

            return `
                <div class="partner-card">
                    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
                        <div><h3>${escapeHtml(partner.partner_name)}</h3><p style="color:var(--text-secondary);font-size:.84rem">Actual lender: ${escapeHtml(partner.actual_lender)}</p></div>
                        <span style="color:var(--vertex-lime);font-size:.78rem">ASSOCIATION ${escapeHtml(partner.regulatory_status)}</span>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px">
                        <p><strong>Tenure:</strong> ${partner.tenure_min}–${partner.tenure_max} months</p>
                        <p><strong>APR:</strong> ${partner.apr_min}%–${partner.apr_max}%</p>
                        <p><strong>Processing fee example:</strong> ₹${processingFee.toLocaleString('en-IN')}</p>
                        <p><strong>Estimated EMI:</strong> ₹${estimatedEmi.toFixed(2)}</p>
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px">
                        <div><strong style="color:var(--vertex-lime)">Pros</strong><ul style="margin-top:6px;color:var(--text-secondary);font-size:.84rem">${pros.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>
                        <div><strong style="color:#ef4444">Cons</strong><ul style="margin-top:6px;color:var(--text-secondary);font-size:.84rem">${cons.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>
                    </div>
                    <p style="font-size:.78rem;color:var(--text-muted);margin-top:12px">This is an indicative demo partner listing, not a commercial loan offer.</p>
                </div>
            `;
        }).join('');
    } catch (error) {
        resultDiv.innerHTML = `<div class="partner-card"><strong style="color:var(--status-danger)">Search failed</strong><p style="color:var(--text-secondary);margin-top:8px">${escapeHtml(error.message)}</p></div>`;
    }
});

function parseList(value) {
    try {
        const parsed = JSON.parse(value || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function escapeHtml(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

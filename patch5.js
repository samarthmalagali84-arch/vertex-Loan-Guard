const fs = require('fs');
let code = fs.readFileSync('frontend/js/scanner.js', 'utf8');

const startIdx = code.indexOf('function renderAIReport');
const endIdx = code.indexOf('function showScreen(screenId)', startIdx);

const newRenderAIReport = `function renderAIReport(data, container) {
    const app = data.app || {};
    const dev = data.developer || {};
    const reg = data.regulatory || {};
    const exp = data.customerExperience || {};
    const loan = data.loanTerms || {};
    const contact = data.contact || {};
    const cacheStatus = data.cacheStatus || { status: 'LIVE' };
    const verdict = data.userVerdict || {};

    let cacheHtml = '';
    if (cacheStatus.cached) {
        let title = cacheStatus.status === 'STALE_FALLBACK' ? '⚠️ Live refresh unavailable - Showing previous research' : '🗄️ Cached research';
        let dateStr = new Date(cacheStatus.researchedAt).toLocaleString();
        cacheHtml = \`
            <div style="background: rgba(43, 48, 59, 0.8); padding: 0.75rem 1rem; border-radius: 8px; margin-bottom: 1.5rem; font-size: 0.85rem; color: #a0aec0; border: 1px solid rgba(255,255,255,0.1); display:flex; justify-content:space-between;">
                <div><span style="color: \${cacheStatus.status === 'STALE_FALLBACK' ? '#f56565' : '#48bb78'}; font-weight: bold;">\${title}</span></div>
                <div>\${dateStr}</div>
            </div>
        \`;
    }

    const severityColors = {
        'SAFE': '#48bb78',
        'LOW': '#4299e1',
        'MEDIUM': '#ecc94b',
        'HIGH': '#ed8936',
        'CRITICAL': '#f56565'
    };

    let verdictAnimation = '';
    const v = verdict.verdict;
    if (v === 'VERIFIED') {
        verdictAnimation = '<div style="font-size: 3rem; margin-bottom: 1rem;">🛡️</div>';
    } else if (v === 'CAUTION') {
        verdictAnimation = '<div style="font-size: 3rem; margin-bottom: 1rem; animation: pulse 2s infinite;">🟡</div>';
    } else if (v === 'HIGH_RISK') {
        verdictAnimation = '<div style="font-size: 3rem; margin-bottom: 1rem; animation: pulse 1s infinite;">🚨</div>';
    } else if (v === 'IDENTITY_MISMATCH') {
        verdictAnimation = '<div style="font-size: 3rem; margin-bottom: 1rem; display:flex; gap: 10px; justify-content:center;">📱 <span style="color:#f56565">≠</span> 🏢</div>';
    } else if (v === 'STRONG_FRAUD_INDICATORS') {
        verdictAnimation = '<div style="font-size: 3rem; margin-bottom: 1rem; animation: shake 0.5s infinite;">☠️</div>';
    } else {
        verdictAnimation = '<div style="font-size: 3rem; margin-bottom: 1rem;">🔍</div>';
    }

    const actionButtons = (verdict.recommendedActions || []).map(a => \`<button style="background: rgba(255,255,255,0.1); border:1px solid rgba(255,255,255,0.2); color: white; padding: 8px 12px; border-radius: 4px; font-size: 0.8rem; cursor:pointer;">\${a}</button>\`).join('');

    let reasonsHtml = (verdict.reasons || []).map(r => \`<li style="margin-bottom: 0.5rem;">\${r}</li>\`).join('');

    let html = \`
        <style>
            @keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } }
            @keyframes shake { 0% { transform: translate(1px, 1px) rotate(0deg); } 10% { transform: translate(-1px, -2px) rotate(-1deg); } 20% { transform: translate(-3px, 0px) rotate(1deg); } 30% { transform: translate(3px, 2px) rotate(0deg); } 40% { transform: translate(1px, -1px) rotate(1deg); } 50% { transform: translate(-1px, 2px) rotate(-1deg); } 60% { transform: translate(-3px, 1px) rotate(0deg); } 70% { transform: translate(3px, 1px) rotate(-1deg); } 80% { transform: translate(-1px, -1px) rotate(1deg); } 90% { transform: translate(1px, 2px) rotate(0deg); } 100% { transform: translate(1px, -2px) rotate(-1deg); } }
            
            .verdict-card {
                text-align: center; 
                border-top: 5px solid \${severityColors[verdict.severity] || '#666'}; 
                margin-bottom: 2rem;
                background: rgba(20, 25, 35, 0.6);
                padding: 2rem;
                border-radius: 12px;
                backdrop-filter: blur(10px);
                border-left: 1px solid rgba(255,255,255,0.05);
                border-right: 1px solid rgba(255,255,255,0.05);
                border-bottom: 1px solid rgba(255,255,255,0.05);
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            }
        </style>

        \${cacheHtml}

        <!-- 1. BIG VERDICT -->
        <div class="verdict-card">
            \${verdictAnimation}
            <h1 style="color: \${severityColors[verdict.severity] || '#fff'}; font-size: 2rem; margin-bottom: 0.5rem; text-transform: uppercase;">\${verdict.verdict ? verdict.verdict.replace(/_/g, ' ') : 'RESEARCH COMPLETE'}</h1>
            
            <!-- 2. ONE-SENTENCE EXPLANATION -->
            <h2 style="font-size: 1.2rem; font-weight: 500; margin-bottom: 1rem; color: #e2e8f0;">\${verdict.headline || ''}</h2>
            <p style="color: #a0aec0; max-width: 600px; margin: 0 auto 1.5rem auto; line-height: 1.5;">\${verdict.summary || ''}</p>
            
            <!-- RECOMMENDED ACTIONS -->
            <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-bottom: 1.5rem;">
                \${actionButtons}
            </div>
            
            <!-- EVIDENCE COMPLETENESS -->
            <div style="font-size: 0.85rem; color: #718096; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 1rem; margin-top: 1rem;">
                Evidence Completeness: \${verdict.evidenceCompleteness || 'Unknown'} (\${verdict.evidenceCount || 0} fields verified)
            </div>
        </div>

        <!-- 3. WHY LOANGUARD SAYS THIS -->
        \${reasonsHtml ? \`
        <div class="glass-panel" style="margin-bottom: 2rem;">
            <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">WHY LOANGUARD SAYS THIS</h3>
            <ul style="padding-left: 1.5rem; color: #e2e8f0; line-height: 1.6;">\${reasonsHtml}</ul>
        </div>\` : ''}

        <div class="grid-2" style="margin-bottom:2rem;">
            <!-- 4. APP IDENTITY -->
            <div class="glass-panel">
                <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">APP IDENTITY</h3>
                <p><strong>Name:</strong> \${app.name && !app.name.includes('NOT_AVAILABLE') ? app.name : 'Not publicly available from the sources checked.'}</p>
                <p><strong>Package:</strong> \${app.package && !app.package.includes('NOT_AVAILABLE') ? app.package : 'Not publicly available from the sources checked.'}</p>
            </div>

            <!-- 5. DEVELOPER -->
            <div class="glass-panel">
                <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">DEVELOPER</h3>
                <p><strong>Name:</strong> \${dev.name && !dev.name.includes('NOT_AVAILABLE') ? dev.name : 'Not publicly available from the sources checked.'}</p>
                <p><strong>Website:</strong> \${dev.website && !dev.website.includes('NOT_AVAILABLE') ? dev.website : 'Not publicly available from the sources checked.'}</p>
            </div>
        </div>

        <!-- 6. LENDER & 7. RBI ASSOCIATION -->
        <div class="glass-panel" style="margin-bottom: 2rem;">
            <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">LENDER & REGULATORY</h3>
            <p><strong>Status:</strong> \${reg.status && !reg.status.includes('NOT_AVAILABLE') ? reg.status : 'Not publicly available from the sources checked.'}</p>
            <p><strong>Lending Entities:</strong> \${(data.lenders || []).map(l => l.name).join(', ') || 'Not publicly available from the sources checked.'}</p>
            <p><strong>Reasoning:</strong> \${reg.reason && !reg.reason.includes('NOT_AVAILABLE') ? reg.reason : 'Not publicly available from the sources checked.'}</p>
        </div>

        <!-- 8. LOAN TERMS & 9. PRIVACY -->
        <div class="grid-2" style="margin-bottom: 2rem;">
            <div class="glass-panel">
                <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">LOAN TERMS</h3>
                <p><strong>Max Interest:</strong> \${loan.maxApr && !loan.maxApr.includes('NOT_AVAILABLE') ? loan.maxApr : 'Not publicly available from the sources checked.'}</p>
                <p><strong>Min Repayment:</strong> \${loan.minRepaymentDays && !loan.minRepaymentDays.includes('NOT_AVAILABLE') ? loan.minRepaymentDays : 'Not publicly available from the sources checked.'}</p>
            </div>
            <div class="glass-panel">
                <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">PRIVACY / DATA SAFETY</h3>
                <p><strong>Data Collected:</strong> \${(data.privacy && data.privacy.dataCollection && data.privacy.dataCollection.length > 0) ? data.privacy.dataCollection.join(', ') : 'Not publicly available from the sources checked.'}</p>
            </div>
        </div>

        <!-- 10. WRITTEN REVIEW ANALYSIS -->
        <div class="glass-panel" style="margin-bottom: 2rem;">
            <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">USER EXPERIENCES</h3>
            <p style="line-height: 1.5; margin-bottom: 1rem;">\${exp.summary && !exp.summary.includes('NOT_AVAILABLE') ? exp.summary : 'Not publicly available from the sources checked.'}</p>
            <p><strong>Red Flags:</strong> \${(exp.redFlags && exp.redFlags.length > 0) ? exp.redFlags.join(', ') : 'None highlighted by analysis.'}</p>
        </div>

        <!-- 11. TECHNICAL SECURITY SIGNALS -->
        \${data.technicalSecuritySignals ? \`
        <div class="glass-panel" style="margin-bottom: 2rem;">
            <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">TECHNICAL SECURITY SIGNALS</h3>
            \${Object.entries(data.technicalSecuritySignals).map(([provider, info]) => \`
                <div style="margin-bottom: 0.75rem; background: rgba(0,0,0,0.2); padding: 0.75rem; border-radius: 6px;">
                    <strong>\${provider.toUpperCase()}:</strong> \${info.finding || info.status || 'NO DATA'}
                </div>
            \`).join('')}
        </div>
        \` : ''}

        <!-- 12. CONTACT & GRIEVANCE -->
        <div class="glass-panel" style="margin-bottom: 2rem;">
            <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">CONTACT & GRIEVANCE</h3>
            <p><strong>Email:</strong> \${(contact.email && !contact.email.includes('NOT_AVAILABLE')) ? contact.email : (dev.email && !dev.email.includes('NOT_AVAILABLE') ? dev.email : 'Not publicly available from the sources checked.')}</p>
            <p><strong>Phone:</strong> \${(contact.phone && !contact.phone.includes('NOT_AVAILABLE')) ? contact.phone : 'Not publicly available from the sources checked.'}</p>
            <p><strong>Address:</strong> \${(contact.address && !contact.address.includes('NOT_AVAILABLE')) ? contact.address : (dev.address && !dev.address.includes('NOT_AVAILABLE') ? dev.address : 'Not publicly available from the sources checked.')}</p>
        </div>
        
        <!-- 13. EVIDENCE SOURCES -->
        <div class="glass-panel" style="margin-bottom: 2rem;">
            <h3 style="margin-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.5rem;">EVIDENCE SOURCES</h3>
            <p style="font-size: 0.9rem; color: #a0aec0;">LoanGuard research is based on automated analysis of publicly available signals. Information may be incomplete or change over time.</p>
        </div>
    \`;

    container.innerHTML = html;
}
`;

code = code.substring(0, startIdx) + newRenderAIReport + code.substring(endIdx);
fs.writeFileSync('frontend/js/scanner.js', code);
console.log('Updated scanner.js renderAIReport.');

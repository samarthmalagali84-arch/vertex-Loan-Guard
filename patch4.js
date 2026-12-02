const fs = require('fs');
let code = fs.readFileSync('backend/routes/researchRoutes.js', 'utf8');

if (!code.includes('const { calculateVerdict }')) {
    code = code.replace("const { normalizeExternalEvidence } = require('../services/evidenceNormalizer');", 
        "const { normalizeExternalEvidence } = require('../services/evidenceNormalizer');\nconst { calculateVerdict } = require('../services/verdictEngine');"
    );
}

// In performLiveResearch, after json is parsed
let oldEnd = `
        const finalReport = JSON.parse(jsonText);
        
        job.overallResearchStatus = 'COMPLETE';
                job.status = 'completed';
        
        // Cache the result
`;

let newEnd = `
        const finalReport = JSON.parse(jsonText);
        
        // --- INJECT VERDICT ENGINE ---
        updateProgress('⚖️ GENERATING USER VERDICT...');
        finalReport.userVerdict = calculateVerdict(finalReport, evidencePack);
        updateProgress('✓ Verdict generated');
        // -----------------------------
        
        job.overallResearchStatus = 'COMPLETE';
                job.status = 'completed';
        
        // Cache the result
`;

code = code.replace(oldEnd, newEnd);
fs.writeFileSync('backend/routes/researchRoutes.js', code);
console.log('Injected verdict engine into researchRoutes.js');

const fs = require('fs');
let code = fs.readFileSync('backend/routes/researchRoutes.js', 'utf8');

let oldLogic = `    let externalResults = [];
    if (playData && playData.developerWebsite) {
        externalResults = await collectExternalEvidence(playData.developerWebsite, null);
    } else if (playData && playData.url) {
        externalResults = await collectExternalEvidence(playData.url, null);
    }`;

let newLogic = `    let externalResults = [];
    if (targetWebsite) {
        externalResults = await collectExternalEvidence(targetWebsite, null);
    } else if (playData && playData.url) {
        externalResults = await collectExternalEvidence(playData.url, null);
    }`;

code = code.replace(oldLogic, newLogic);
fs.writeFileSync('backend/routes/researchRoutes.js', code);
console.log('Fixed external provider logic.');

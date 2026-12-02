// inject-chat.js — one-time script to add the chat widget to all HTML pages
const fs = require('fs');
const path = require('path');

const frontendDir = path.join(__dirname, 'frontend');
const htmlFiles = fs.readdirSync(frontendDir).filter(f => f.endsWith('.html'));

const SCRIPT_TAG = '    <script src="js/loanguard-chat.js"></script>';
const MARKER = 'loanguard-chat.js';

let updated = 0;
let skipped = 0;

htmlFiles.forEach(file => {
    const filePath = path.join(frontendDir, file);
    let content = fs.readFileSync(filePath, 'utf8');

    if (content.includes(MARKER)) {
        console.log(`SKIP (already has widget): ${file}`);
        skipped++;
        return;
    }

    // Insert before </body>
    if (content.includes('</body>')) {
        content = content.replace('</body>', `${SCRIPT_TAG}\n</body>`);
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`✓ Added chat widget to: ${file}`);
        updated++;
    } else {
        console.log(`WARN: No </body> found in ${file}`);
    }
});

console.log(`\nDone. Updated: ${updated}, Skipped: ${skipped}`);

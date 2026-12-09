const assert = require('assert');
const fs = require('fs');
const path = require('path');

function runUiVerificationTests() {
    console.log('==================================================================');
    console.log(' BorrowBeacon — UI Redesign & Legacy Preservation Tests');
    console.log('==================================================================');

    const root = path.resolve(__dirname, '../..');
    const hero = fs.readFileSync(path.join(root, 'src/components/sections/hero-section.tsx'), 'utf8');
    const header = fs.readFileSync(path.join(root, 'src/components/shell/header.tsx'), 'utf8');
    const footer = fs.readFileSync(path.join(root, 'src/components/shell/footer.tsx'), 'utf8');
    const siteFrame = fs.readFileSync(path.join(root, 'src/components/shell/site-frame.tsx'), 'utf8');
    const logo = fs.readFileSync(path.join(root, 'src/components/ui/logo.tsx'), 'utf8');
    const globals = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
    const themeProvider = fs.readFileSync(path.join(root, 'src/components/providers/theme-provider.tsx'), 'utf8');
    const page = fs.readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');
    const scanSection = fs.readFileSync(path.join(root, 'src/components/sections/scan-section.tsx'), 'utf8');
    const scannerx = fs.readFileSync(path.join(root, 'src/app/scannerx/page.tsx'), 'utf8');
    const bbAiWorkspace = fs.readFileSync(path.join(root, 'src/components/assistant/bb-ai-workspace.tsx'), 'utf8');
    const bbAiPage = fs.readFileSync(path.join(root, 'src/app/bb-ai/page.tsx'), 'utf8');
    const assistantPage = fs.readFileSync(path.join(root, 'src/app/assistant/page.tsx'), 'utf8');
    const assistantClient = fs.readFileSync(path.join(root, 'src/lib/assistant-client.ts'), 'utf8');
    const assistantMsgList = fs.readFileSync(path.join(root, 'src/components/assistant/assistant-message-list.tsx'), 'utf8');
    const borrowLoans = fs.readFileSync(path.join(root, 'src/app/borrow-loans/page.tsx'), 'utf8');
    const accountPage = fs.readFileSync(path.join(root, 'src/app/account/page.tsx'), 'utf8');
    const referCard = fs.readFileSync(path.join(root, 'src/components/account/refer-borrowbeacon.tsx'), 'utf8');
    const rbiInfoPage = fs.readFileSync(path.join(root, 'src/components/rbi/rbi-info-content.tsx'), 'utf8');

    let passed = 0;

    // 1. Dark black & neon purple BorrowBeacon theme with Gold logo
    assert.ok(globals.includes('#05030a'), 'Globals CSS must enforce deep black background');
    assert.ok(themeProvider.includes('defaultTheme="dark"') && themeProvider.includes('forcedTheme="dark"'), 'ThemeProvider must default/enforce dark fintech theme');
    assert.ok(logo.includes('BorrowBeacon') && logo.includes('Check Before You Borrow') && logo.includes('/images/borrowbeacon-logo.png'), 'Logo must render extracted transparent borrowbeacon-logo.png cleanly');
    assert.ok(!/\bVERTEX\b/.test(logo) && !/\bVERTEX\b/.test(header) && !/\bVERTEX\b/.test(footer), 'Shell branding must not show VERTEX');
    passed++;

    // 2. Navigation structure (Left gold logo, Center Home/ScannerX+/BB-AI/Borrow Loans/RBI Info/More, Right My Account)
    for (const label of ['Home', 'ScannerX+', 'BB-AI', 'Borrow Loans', 'RBI Info', 'More', 'My Account']) {
        assert.ok(header.includes(label), `Header navigation must include ${label}`);
    }
    passed++;

    // 3. Hero copy, 3D cubes backdrop, search-to-Scan routing, and long-scroll sections
    assert.ok(hero.includes('Check') && hero.includes('before you borrow.'), 'Hero must display exact Check before you borrow heading');
    assert.ok(siteFrame.includes('PurpleCubesHero') && !hero.includes('PurpleCubesHero'), 'Purple floating 3D cubes backdrop must be rendered once globally in SiteFrame');
    assert.ok(hero.includes('/scan?q='), 'Hero search bar must route to dedicated Scan Now results page');
    assert.ok(page.includes('Powerful') && page.includes('How It') && page.includes('RBI Safeguards') && page.includes('Borrow'), 'Home must include all approved long-scroll sections');
    passed++;

    // 4. Dedicated Scan Now results & borrowing guidance + ScannerX+ 4 cards
    assert.ok(scanSection.includes('Consider borrowing only after reviewing the loan terms.') && scanSection.includes('Do not proceed. This app shows significant warning signs.') && scanSection.includes('Unable to verify this lender. Proceed with caution.'), 'Scan results must implement clear conditional borrowing recommendations');
    for (const cardTitle of ['WhatsApp Message Scanner', 'APK Scanner', 'SMS Scanner', 'Fake Loan Call Scanner']) {
        assert.ok(scannerx.includes(cardTitle), `ScannerX+ must render ${cardTitle}`);
    }
    passed++;

    // 5. BB-AI ChatGPT-style interface + voice + legacy /assistant route preservation + provider 503 error alert
    assert.ok(bbAiWorkspace.includes('New Chat') && bbAiWorkspace.includes('Chat History'), 'BB-AI must include sidebar chat history & New Chat');
    assert.ok(bbAiPage.includes('BbAiWorkspace') && assistantPage.includes('BbAiWorkspace'), 'Both /bb-ai and /assistant must render BbAiWorkspace');
    assert.ok(assistantClient.includes("Hello! I'm your BorrowBeacon AI assistant."), 'BB-AI must show required welcome heading');
    assert.ok(assistantMsgList.includes('assistant-provider-error') && assistantMsgList.includes('Live AI Provider Unavailable'), 'Assistant UI must visibly surface 503 Live AI Provider Unavailable errors');
    passed++;

    // 6. Borrow Loans sliding cards + My Account + Refer BorrowBeacon 5 share options + RBI Info disclosure
    assert.ok(borrowLoans.includes('Find the Right') && borrowLoans.includes('Explore Student Loans') && borrowLoans.includes('Explore Personal Loans'), 'Borrow Loans must present sliding Student and Personal Loan cards');
    assert.ok(accountPage.includes('No loan activity yet.') && accountPage.includes('Edit Profile') && accountPage.includes('Change Password') && accountPage.includes('Logout'), 'My Account must support profile edits, password change, logout, and empty activity message');
    for (const platform of ['WhatsApp', 'SMS', 'X / Twitter', 'Instagram', 'Facebook']) {
        assert.ok(referCard.includes(platform), `Refer BorrowBeacon must include ${platform} sharing`);
    }
    assert.ok(rbiInfoPage.includes('sachet.rbi.org.in') && rbiInfoPage.includes('cybercrime.gov.in') && /not.*endorsed/i.test(rbiInfoPage), 'RBI Info must link official portals and state independent non-endorsement');
    passed++;

    console.log(`✅ All ${passed}/${passed} BorrowBeacon UI & navigation verification checks passed.`);
}

if (require.main === module) {
    runUiVerificationTests();
}

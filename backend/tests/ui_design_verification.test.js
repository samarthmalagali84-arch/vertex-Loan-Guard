const assert = require('assert');
const fs = require('fs');
const path = require('path');

function runUiVerificationTests() {
    console.log('==================================================================');
    console.log(' VERTEX — Active Next.js UI & Hero Design Verification Tests');
    console.log('==================================================================');

    const root = path.resolve(__dirname, '../..');
    const hero = fs.readFileSync(path.join(root, 'src/components/sections/hero-section.tsx'), 'utf8');
    const header = fs.readFileSync(path.join(root, 'src/components/shell/header.tsx'), 'utf8');
    const globals = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
    const themeProvider = fs.readFileSync(path.join(root, 'src/components/providers/theme-provider.tsx'), 'utf8');
    const page = fs.readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');
    const scanSection = fs.readFileSync(path.join(root, 'src/components/sections/scan-section.tsx'), 'utf8');
    const assistantSection = fs.readFileSync(path.join(root, 'src/components/sections/assistant-section.tsx'), 'utf8');
    const assistantPage = fs.readFileSync(path.join(root, 'src/app/assistant/page.tsx'), 'utf8');
    const assistantClient = fs.readFileSync(path.join(root, 'src/lib/assistant-client.ts'), 'utf8');
    const assistantMsgList = fs.readFileSync(path.join(root, 'src/components/assistant/assistant-message-list.tsx'), 'utf8');

    let passed = 0;

    // 1. Exact measured hero gradient
    assert.ok(
        hero.includes('linear-gradient(135deg, #3B44E0 0%, #4953F5 30%, #5E66F7 55%, #7B5CF0 80%, #9B6DFA 100%)'),
        'Hero gradient stops and 135deg angle must match approved specification'
    );
    passed++;

    // 2. Fine 48px white grid at 0.4 line opacity on 0.18 overlay
    assert.ok(hero.includes('48px 48px'), 'Hero grid must use 48px spacing');
    assert.ok(hero.includes('rgba(255, 255, 255, 0.4)'), 'Hero grid lines must use 0.4 white opacity');
    assert.ok(hero.includes('opacity: 0.18'), 'Hero grid overlay must use 0.18 opacity');
    passed++;

    // 3. Exact 144px bottom fade overlay into #fff
    assert.ok(hero.includes('height: "144px"'), 'Bottom fade overlay must be 144px tall');
    assert.ok(
        hero.includes('linear-gradient(to top, #fff 0%, rgba(255,255,255,.88) 12%, rgba(255,255,255,.65) 28%, rgba(255,255,255,.4) 45%, rgba(255,255,255,.2) 62%, rgba(255,255,255,.08) 78%, rgba(255,255,255,.02) 92%, transparent 100%)'),
        'Hero bottom fade must match exact smooth transition gradient into #fff'
    );
    passed++;

    // 4. White navigation & light default theme
    assert.ok(header.includes('bg-white/95'), 'Header must use crisp white navigation styling');
    assert.ok(themeProvider.includes('defaultTheme="light"'), 'ThemeProvider must default to light theme');
    assert.ok(globals.includes('--background: 0 0% 100%'), 'Globals CSS must use white #ffffff default background');
    passed++;

    // 5. Illustrative label on safety report preview + real scan wiring
    assert.ok(/Illustrative Sample Report Preview/i.test(hero), 'Safety report preview must be explicitly labeled illustrative');
    assert.ok(hero.includes('vertex-quick-scan'), 'Hero scan form must dispatch live quick-scan trigger');
    assert.ok(scanSection.includes('vertex-quick-scan') && scanSection.includes('/api/scans'), 'ScanSection must handle quick scan and call /api/scans');
    passed++;

    // 6. Homepage section ordering
    const heroIdx = page.indexOf('<HeroSection />');
    const scanIdx = page.indexOf('<ScanSection />');
    const projectsIdx = page.indexOf('<ProjectsSection />');
    const assistantIdx = page.indexOf('<AssistantSection />');
    assert.ok(heroIdx !== -1 && scanIdx > heroIdx && projectsIdx > scanIdx && assistantIdx > projectsIdx);
    passed++;

    // 7. Focused loan-safety assistant UI copy & explicit provider-failure UI across both chat pages
    for (const [label, srcText] of [
        ['assistant-section.tsx', assistantSection],
        ['app/assistant/page.tsx', assistantPage]
    ]) {
        assert.ok(srcText.includes('ASSISTANT_UI_COPY'), `${label} must use focused loan-safety UI copy`);
        assert.ok(srcText.includes('AssistantMessageList'), `${label} must render shared AssistantMessageList with provider error state`);
        assert.ok(!/GENERAL-PURPOSE AI|Explain Python|capital of Japan|port 3050/i.test(srcText), `${label} must not advertise general AI or port 3050 fallback text`);
    }
    assert.ok(/not general AI/i.test(assistantClient), 'Assistant client copy must state VERTEX is strictly for loan safety, not general AI');
    assert.ok(!/Explain Python|capital of Japan|port 3050/i.test(assistantClient), 'Assistant client copy must have zero off-topic prompts');
    assert.ok(assistantMsgList.includes('assistant-provider-error') && assistantMsgList.includes('Live AI Provider Unavailable'), 'Shared message list must visibly render AI provider failures');
    passed++;

    console.log(`✅ All ${passed}/${passed} active UI design & scan wiring tests passed.`);
}

if (require.main === module) {
    runUiVerificationTests();
}

module.exports = { runUiVerificationTests };

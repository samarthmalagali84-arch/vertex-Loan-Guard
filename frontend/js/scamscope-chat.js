/**
 * ScamScope Chat Widget
 * A fully self-contained conversational interface that wraps the ScamScope backend.
 * This is isolated from the rest of the frontend — it does NOT touch any existing
 * scanner.js, main-3d.js, or theme.js logic.
 *
 * Architecture:
 *   User → Chat Widget → /api/chat/* → Existing ScamScope Research Engine
 *
 * No API keys are exposed here. All secrets are on the backend.
 */

(function () {
    'use strict';

    // ─────────────────────────────────────────────────────────
    // CONFIGURATION
    // ─────────────────────────────────────────────────────────
    const CONFIG = {
        apiBase: '/api/chat',
        pollIntervalMs: 2000,
        maxPollAttempts: 45, // 90 seconds max
        version: '1.0.0'
    };

    // ─────────────────────────────────────────────────────────
    // CONVERSATION STATE
    // ─────────────────────────────────────────────────────────
    let conversationState = {
        flow: null,        // 'analyze-app' | 'lender-search' | 'scam-check' | 'student-help' | null
        step: null,
        data: {},          // collected data for current flow
        pollJobId: null,
        pollCount: 0,
        pollTimer: null
    };

    // ─────────────────────────────────────────────────────────
    // INJECT STYLES
    // ─────────────────────────────────────────────────────────
    function injectStyles() {
        if (document.getElementById('lg-chat-styles')) return;
        const style = document.createElement('style');
        style.id = 'lg-chat-styles';
        style.textContent = `
            /* ScamScope Chat Widget Styles */
            #lg-chat-btn {
                position: fixed;
                bottom: 28px;
                right: 28px;
                width: 60px;
                height: 60px;
                border-radius: 50%;
                background: linear-gradient(135deg, #d4af37 0%, #b8960c 100%);
                border: none;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.6rem;
                box-shadow: 0 4px 24px rgba(212,175,55,0.4);
                z-index: 9998;
                transition: transform 0.3s, box-shadow 0.3s;
                color: #050a15;
            }
            #lg-chat-btn:hover {
                transform: scale(1.08);
                box-shadow: 0 6px 32px rgba(212,175,55,0.6);
            }
            #lg-chat-btn .lg-chat-badge {
                position: absolute;
                top: -2px;
                right: -2px;
                background: #f87171;
                color: white;
                border-radius: 50%;
                width: 18px;
                height: 18px;
                font-size: 0.65rem;
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: bold;
                display: none;
            }
            #lg-chat-window {
                position: fixed;
                bottom: 100px;
                right: 28px;
                width: 380px;
                max-width: calc(100vw - 32px);
                height: 600px;
                max-height: calc(100vh - 120px);
                border-radius: 20px;
                display: none;
                flex-direction: column;
                z-index: 9999;
                overflow: hidden;
                box-shadow: 0 16px 64px rgba(0,0,0,0.4);
                animation: lgChatSlideUp 0.3s ease-out;
                /* Glass morphism matching ScamScope theme */
                background: var(--bg-primary, #050a15);
                border: 1px solid var(--border-color, rgba(255,255,255,0.1));
                backdrop-filter: blur(20px);
                -webkit-backdrop-filter: blur(20px);
            }
            #lg-chat-window.visible { display: flex; }
            @keyframes lgChatSlideUp {
                from { opacity: 0; transform: translateY(20px) scale(0.95); }
                to   { opacity: 1; transform: translateY(0) scale(1); }
            }

            /* Header */
            .lg-chat-header {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 16px 18px;
                background: linear-gradient(135deg, #0b132b 0%, #1a2744 100%);
                border-bottom: 1px solid var(--border-color, rgba(255,255,255,0.1));
                flex-shrink: 0;
            }
            .lg-chat-header-icon {
                width: 40px;
                height: 40px;
                border-radius: 50%;
                background: linear-gradient(135deg, #d4af37, #b8960c);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.2rem;
                flex-shrink: 0;
                color: #050a15;
            }
            .lg-chat-header-info { flex: 1; }
            .lg-chat-header-title {
                font-weight: 700;
                font-size: 0.95rem;
                color: #f8fafc;
                letter-spacing: 0.02em;
            }
            .lg-chat-header-status {
                font-size: 0.75rem;
                color: #4ade80;
                display: flex;
                align-items: center;
                gap: 4px;
            }
            .lg-chat-header-status::before {
                content: '';
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #4ade80;
                display: inline-block;
                animation: lgPulse 2s infinite;
            }
            @keyframes lgPulse {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.4; }
            }
            .lg-chat-close {
                background: none;
                border: none;
                color: #94a3b8;
                cursor: pointer;
                font-size: 1.3rem;
                padding: 4px;
                border-radius: 6px;
                transition: color 0.2s, background 0.2s;
                line-height: 1;
            }
            .lg-chat-close:hover { color: #f8fafc; background: rgba(255,255,255,0.08); }

            /* Messages area */
            .lg-chat-messages {
                flex: 1;
                overflow-y: auto;
                padding: 16px;
                display: flex;
                flex-direction: column;
                gap: 12px;
                scrollbar-width: thin;
                scrollbar-color: rgba(255,255,255,0.1) transparent;
            }
            .lg-chat-messages::-webkit-scrollbar { width: 4px; }
            .lg-chat-messages::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 4px; }

            /* Message bubbles */
            .lg-msg {
                max-width: 85%;
                font-size: 0.875rem;
                line-height: 1.5;
                animation: lgFadeIn 0.25s ease-out;
            }
            @keyframes lgFadeIn {
                from { opacity: 0; transform: translateY(8px); }
                to   { opacity: 1; transform: translateY(0); }
            }
            .lg-msg.bot { align-self: flex-start; }
            .lg-msg.user { align-self: flex-end; }

            .lg-msg-bubble {
                padding: 10px 14px;
                border-radius: 16px;
                word-break: break-word;
            }
            .lg-msg.bot .lg-msg-bubble {
                background: var(--bg-secondary, rgba(11,19,43,0.7));
                border: 1px solid var(--border-color, rgba(255,255,255,0.08));
                color: var(--text-main, #f8fafc);
                border-bottom-left-radius: 4px;
            }
            .lg-msg.user .lg-msg-bubble {
                background: linear-gradient(135deg, #d4af37, #b8960c);
                color: #050a15;
                border-bottom-right-radius: 4px;
                font-weight: 500;
            }

            /* Typing indicator */
            .lg-typing {
                display: flex;
                align-items: center;
                gap: 4px;
                padding: 12px 14px;
                background: var(--bg-secondary, rgba(11,19,43,0.7));
                border: 1px solid var(--border-color, rgba(255,255,255,0.08));
                border-radius: 16px;
                border-bottom-left-radius: 4px;
                align-self: flex-start;
                width: fit-content;
            }
            .lg-typing span {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #d4af37;
                animation: lgTyping 1.2s infinite;
            }
            .lg-typing span:nth-child(2) { animation-delay: 0.2s; }
            .lg-typing span:nth-child(3) { animation-delay: 0.4s; }
            @keyframes lgTyping {
                0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
                30% { transform: translateY(-5px); opacity: 1; }
            }

            /* Quick action chips */
            .lg-quick-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin-top: 8px;
            }
            .lg-chip {
                padding: 6px 12px;
                border-radius: 20px;
                border: 1px solid rgba(212,175,55,0.4);
                background: rgba(212,175,55,0.08);
                color: var(--accent-color, #d4af37);
                font-size: 0.78rem;
                cursor: pointer;
                transition: all 0.2s;
                white-space: nowrap;
            }
            .lg-chip:hover {
                background: rgba(212,175,55,0.2);
                border-color: rgba(212,175,55,0.7);
                transform: scale(1.02);
            }

            /* Report cards */
            .lg-report-card {
                background: rgba(0,0,0,0.3);
                border: 1px solid var(--border-color, rgba(255,255,255,0.1));
                border-radius: 12px;
                overflow: hidden;
                margin-top: 4px;
                width: 100%;
                max-width: 340px;
            }
            .lg-report-verdict {
                padding: 14px;
                text-align: center;
                border-bottom: 1px solid var(--border-color, rgba(255,255,255,0.1));
            }
            .lg-report-verdict-icon { font-size: 2rem; margin-bottom: 4px; }
            .lg-report-verdict-text {
                font-weight: 700;
                font-size: 0.9rem;
                letter-spacing: 0.05em;
            }
            .lg-report-section {
                padding: 10px 14px;
                border-bottom: 1px solid var(--border-color, rgba(255,255,255,0.06));
                font-size: 0.8rem;
            }
            .lg-report-section:last-child { border-bottom: none; }
            .lg-report-label {
                font-size: 0.7rem;
                color: #94a3b8;
                text-transform: uppercase;
                letter-spacing: 0.08em;
                margin-bottom: 3px;
            }
            .lg-report-value { color: #e2e8f0; line-height: 1.4; }
            .lg-report-link {
                color: #d4af37;
                text-decoration: none;
                font-size: 0.75rem;
                display: inline-block;
                margin-top: 4px;
            }
            .lg-report-link:hover { text-decoration: underline; }
            .lg-badge {
                display: inline-block;
                padding: 2px 8px;
                border-radius: 20px;
                font-size: 0.7rem;
                font-weight: 600;
                margin-top: 3px;
            }
            .lg-badge-green { background: rgba(74,222,128,0.15); color: #4ade80; border: 1px solid rgba(74,222,128,0.3); }
            .lg-badge-yellow { background: rgba(251,191,36,0.15); color: #fbbf24; border: 1px solid rgba(251,191,36,0.3); }
            .lg-badge-red { background: rgba(248,113,113,0.15); color: #f87171; border: 1px solid rgba(248,113,113,0.3); }
            .lg-badge-gray { background: rgba(148,163,184,0.15); color: #94a3b8; border: 1px solid rgba(148,163,184,0.3); }

            /* Progress bar */
            .lg-progress-bar {
                height: 3px;
                background: linear-gradient(90deg, #d4af37 0%, #fcd34d 100%);
                border-radius: 2px;
                animation: lgProgressIndeterminate 1.5s infinite;
                background-size: 200% 100%;
            }
            @keyframes lgProgressIndeterminate {
                0% { background-position: 200% 0; }
                100% { background-position: -200% 0; }
            }

            /* Input area */
            .lg-chat-input-area {
                padding: 12px 16px;
                border-top: 1px solid var(--border-color, rgba(255,255,255,0.1));
                display: flex;
                gap: 8px;
                align-items: flex-end;
                flex-shrink: 0;
                background: var(--bg-primary, #050a15);
            }
            .lg-chat-input {
                flex: 1;
                background: var(--bg-secondary, rgba(11,19,43,0.7));
                border: 1px solid var(--border-color, rgba(255,255,255,0.1));
                border-radius: 12px;
                padding: 10px 14px;
                color: var(--text-main, #f8fafc);
                font-size: 0.875rem;
                resize: none;
                outline: none;
                min-height: 42px;
                max-height: 100px;
                font-family: inherit;
                transition: border-color 0.2s;
                line-height: 1.4;
            }
            .lg-chat-input:focus { border-color: rgba(212,175,55,0.5); }
            .lg-chat-input::placeholder { color: #475569; }
            .lg-chat-send {
                width: 42px;
                height: 42px;
                border-radius: 12px;
                background: linear-gradient(135deg, #d4af37, #b8960c);
                border: none;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.1rem;
                transition: opacity 0.2s, transform 0.2s;
                flex-shrink: 0;
                color: #050a15;
            }
            .lg-chat-send:hover { opacity: 0.9; transform: scale(1.05); }
            .lg-chat-send:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }

            /* Footer disclaimer */
            .lg-chat-footer {
                text-align: center;
                font-size: 0.65rem;
                color: #475569;
                padding: 6px 16px 10px;
                flex-shrink: 0;
                background: var(--bg-primary, #050a15);
            }

            /* Mobile */
            @media (max-width: 480px) {
                #lg-chat-window {
                    bottom: 0;
                    right: 0;
                    left: 0;
                    width: 100%;
                    max-width: 100%;
                    height: 100dvh;
                    max-height: 100dvh;
                    border-radius: 0;
                }
                #lg-chat-btn { bottom: 16px; right: 16px; }
            }
        `;
        document.head.appendChild(style);
    }

    // ─────────────────────────────────────────────────────────
    // BUILD DOM
    // ─────────────────────────────────────────────────────────
    function buildWidget() {
        if (document.getElementById('lg-chat-btn')) return;

        // Floating button
        const btn = document.createElement('button');
        btn.id = 'lg-chat-btn';
        btn.setAttribute('aria-label', 'Open ScamScope Assistant');
        btn.innerHTML = '🛡️<span class="lg-chat-badge" id="lg-chat-badge">1</span>';
        btn.addEventListener('click', toggleChat);
        document.body.appendChild(btn);

        // Chat window
        const win = document.createElement('div');
        win.id = 'lg-chat-window';
        win.setAttribute('role', 'dialog');
        win.setAttribute('aria-label', 'ScamScope Assistant');
        win.innerHTML = `
            <div class="lg-chat-header">
                <div class="lg-chat-header-icon">🛡️</div>
                <div class="lg-chat-header-info">
                    <div class="lg-chat-header-title">ScamScope Assistant</div>
                    <div class="lg-chat-header-status">Online — Before You Borrow, Verify First</div>
                </div>
                <button class="lg-chat-close" id="lg-chat-close" aria-label="Close chat">✕</button>
            </div>
            <div id="lg-progress-bar" style="height:3px; background:transparent; transition:background 0.3s;"></div>
            <div class="lg-chat-messages" id="lg-messages" role="log" aria-live="polite" aria-atomic="false"></div>
            <div class="lg-chat-input-area">
                <textarea
                    class="lg-chat-input"
                    id="lg-chat-input"
                    placeholder="Type a message or choose an option above…"
                    rows="1"
                    aria-label="Chat message input"
                ></textarea>
                <button class="lg-chat-send" id="lg-chat-send" aria-label="Send message">➤</button>
            </div>
            <div class="lg-chat-footer">
                Evidence-based analysis · Not financial advice · ScamScope v${CONFIG.version}
            </div>
        `;
        document.body.appendChild(win);

        // Events
        document.getElementById('lg-chat-close').addEventListener('click', toggleChat);
        document.getElementById('lg-chat-send').addEventListener('click', handleSend);
        const inputEl = document.getElementById('lg-chat-input');
        inputEl.addEventListener('keydown', e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
        });
        inputEl.addEventListener('input', () => {
            inputEl.style.height = 'auto';
            inputEl.style.height = Math.min(inputEl.scrollHeight, 100) + 'px';
        });
    }

    // ─────────────────────────────────────────────────────────
    // TOGGLE CHAT
    // ─────────────────────────────────────────────────────────
    let isOpen = false;
    let hasOpened = false;

    function toggleChat() {
        isOpen = !isOpen;
        const win = document.getElementById('lg-chat-window');
        const btn = document.getElementById('lg-chat-btn');
        win.classList.toggle('visible', isOpen);
        btn.setAttribute('aria-expanded', String(isOpen));

        if (isOpen) {
            // Hide badge
            const badge = document.getElementById('lg-chat-badge');
            if (badge) badge.style.display = 'none';

            if (!hasOpened) {
                hasOpened = true;
                showWelcome();
            }
            setTimeout(() => document.getElementById('lg-chat-input')?.focus(), 300);
        }
    }

    // ─────────────────────────────────────────────────────────
    // MESSAGES
    // ─────────────────────────────────────────────────────────
    function addMessage(html, sender = 'bot') {
        const msgs = document.getElementById('lg-messages');
        if (!msgs) return;

        const msgDiv = document.createElement('div');
        msgDiv.className = `lg-msg ${sender}`;

        const bubble = document.createElement('div');
        bubble.className = 'lg-msg-bubble';
        bubble.innerHTML = html;
        msgDiv.appendChild(bubble);

        msgs.appendChild(msgDiv);
        msgs.scrollTop = msgs.scrollHeight;
        return msgDiv;
    }

    function addUserMessage(text) {
        return addMessage(escHtml(text), 'user');
    }

    function showTyping() {
        const msgs = document.getElementById('lg-messages');
        if (!msgs) return null;
        const tyDiv = document.createElement('div');
        tyDiv.className = 'lg-typing lg-msg-typing';
        tyDiv.id = 'lg-typing-indicator';
        tyDiv.innerHTML = '<span></span><span></span><span></span>';
        msgs.appendChild(tyDiv);
        msgs.scrollTop = msgs.scrollHeight;
        return tyDiv;
    }

    function removeTyping() {
        document.getElementById('lg-typing-indicator')?.remove();
    }

    function setProgress(active) {
        const bar = document.getElementById('lg-progress-bar');
        if (!bar) return;
        bar.innerHTML = active ? '<div class="lg-progress-bar"></div>' : '';
    }

    function escHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // ─────────────────────────────────────────────────────────
    // WELCOME MESSAGE
    // ─────────────────────────────────────────────────────────
    function showWelcome() {
        const chips = [
            { label: '🔍 Check a Loan App', action: 'check-app' },
            { label: '🏦 Find Trusted Lender', action: 'lender-search' },
            { label: '🎓 Student Loan Help', action: 'student-help' },
            { label: '🚨 Scam / Harassment Help', action: 'scam-help' },
            { label: '📞 Suspicious Call or Message', action: 'scam-help' },
            { label: '💰 Understand Loan Charges', action: 'loan-charges' },
            { label: '🔐 Privacy & Permissions', action: 'privacy-info' },
            { label: 'ℹ️ How ScamScope Works', action: 'how-it-works' }
        ];

        const chipsHtml = chips.map(c =>
            `<button class="lg-chip" data-action="${escHtml(c.action)}">${escHtml(c.label)}</button>`
        ).join('');

        addMessage(`
            <strong>Hi, I'm ScamScope Assistant 👋</strong><br><br>
            <em>Before you borrow, verify first.</em><br><br>
            I can help you:<br>
            • Check a loan app for red flags<br>
            • Find verified lending options<br>
            • Report suspicious calls or harassment<br>
            • Get student loan guidance<br>
            • Understand loan charges and privacy risks<br><br>
            <strong>What would you like to check?</strong>
            <div class="lg-quick-actions">${chipsHtml}</div>
        `);

        // Bind chip clicks
        setTimeout(bindChips, 50);
    }

    function bindChips() {
        document.querySelectorAll('#lg-messages .lg-chip').forEach(chip => {
            if (chip.dataset.bound) return;
            chip.dataset.bound = '1';
            chip.addEventListener('click', () => handleChipAction(chip.dataset.action));
        });
    }

    // ─────────────────────────────────────────────────────────
    // CHIP ACTIONS
    // ─────────────────────────────────────────────────────────
    function handleChipAction(action) {
        switch (action) {
            case 'check-app':
                startAppCheckFlow();
                break;
            case 'lender-search':
                startLenderSearchFlow();
                break;
            case 'student-help':
                startStudentHelpFlow();
                break;
            case 'scam-help':
                startScamHelpFlow();
                break;
            case 'loan-charges':
                showLoanChargesInfo();
                break;
            case 'privacy-info':
                showPrivacyInfo();
                break;
            case 'how-it-works':
                showHowItWorks();
                break;
            default:
                addMessage('I didn\'t understand that option. Please try again or type your question.');
        }
    }

    // ─────────────────────────────────────────────────────────
    // FLOW: CHECK APP
    // ─────────────────────────────────────────────────────────
    function startAppCheckFlow() {
        conversationState.flow = 'analyze-app';
        conversationState.step = 'awaiting-identifier';
        conversationState.data = {};
        addMessage(`
            <strong>🔍 App Safety Check</strong><br><br>
            Please enter one of the following:<br>
            • <strong>App name</strong> (e.g., <em>KreditBee</em>)<br>
            • <strong>Google Play URL</strong><br>
            • <strong>Package ID</strong> (e.g., <em>com.kreditbee.android</em>)<br><br>
            I'll research this app live using available public sources.
        `);
    }

    async function runAppAnalysis(identifier) {
        addUserMessage(identifier);
        conversationState.step = 'researching';

        const typing = showTyping();
        setProgress(true);

        addMessage(`
            🔎 Researching <strong>${escHtml(identifier)}</strong>…<br>
            <small style="color:#94a3b8;">Checking Google Play, official sources, security signals, and user reviews. This may take up to 60 seconds for new apps.</small>
        `);

        try {
            const startResp = await fetch(`${CONFIG.apiBase}/analyze-app`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: identifier })
            });

            if (!startResp.ok) {
                const err = await startResp.json().catch(() => ({}));
                removeTyping();
                setProgress(false);
                showError(err.message || 'Could not start research.');
                resetFlow();
                return;
            }

            const startData = await startResp.json();
            const jobId = startData.jobId;

            if (!jobId) {
                removeTyping();
                setProgress(false);
                showError('Research engine did not return a job ID. Please try again.');
                resetFlow();
                return;
            }

            conversationState.pollJobId = jobId;
            conversationState.pollCount = 0;
            pollJob(jobId, typing);

        } catch (e) {
            removeTyping();
            setProgress(false);
            showError('Unable to connect to ScamScope research server. Please make sure the backend is running.');
            resetFlow();
        }
    }

    function pollJob(jobId, typingEl) {
        if (conversationState.pollCount >= CONFIG.maxPollAttempts) {
            removeTyping();
            setProgress(false);
            showResearchError('Research timed out (no response after 90 seconds). This may mean the AI service is temporarily unavailable. Please try again.');
            resetFlow();
            return;
        }

        conversationState.pollCount++;

        fetch(`${CONFIG.apiBase}/report/${jobId}`)
            .then(r => {
                const httpStatus = r.status;
                return r.json().then(data => ({ httpStatus, data }));
            })
            .then(({ httpStatus, data }) => {
                // ── DEBUG: log every poll response to browser console ──
                console.log(`[CHAT DEBUG] Poll #${conversationState.pollCount} jobId=${jobId} httpStatus=${httpStatus} job.status=${data.status} job.error=${data.error || 'none'} job.code=${data.code || 'none'} report=${!!data.report}`);

                // Non-200 response — extract real error
                if (httpStatus !== 200) {
                    removeTyping();
                    setProgress(false);
                    const errMsg = data.error || data.message || `Server returned HTTP ${httpStatus}`;
                    console.error(`[CHAT DEBUG] Non-200 response: ${httpStatus}`, data);
                    showResearchError(errMsg);
                    resetFlow();
                    return;
                }

                // Still running — keep polling
                if (data.status === 'queued' || data.status === 'researching') {
                    conversationState.pollTimer = setTimeout(() => pollJob(jobId, typingEl), CONFIG.pollIntervalMs);
                    return;
                }

                removeTyping();
                setProgress(false);

                // Research failed — show the REAL error message, not a generic one
                if (data.status === 'failed') {
                    const realError = data.error || data.message || 'Research failed for an unknown reason.';
                    console.error(`[CHAT DEBUG] Research failed:`, data);
                    showResearchError(realError);
                    resetFlow();
                    return;
                }

                // Success — render the report
                if (data.status === 'completed' && data.report) {
                    renderReport(data.report);
                    resetFlow();
                    return;
                }

                // Catch-all: log EXACTLY what we received so we can debug it
                console.error('[CHAT DEBUG] Unhandled response — full data:', JSON.stringify(data));
                const fallbackError = data.error || data.message || `Unhandled state: ${data.status || 'no status'}`;
                showResearchError(fallbackError);
                resetFlow();
            })
            .catch(err => {
                removeTyping();
                setProgress(false);
                console.error('[CHAT DEBUG] Poll fetch error:', err);
                showResearchError('Lost connection to ScamScope research server. Please check that the server is running.');
                resetFlow();
            });
    }


    function renderReport(report) {
        const v = report.verdict || {};
        const id = report.identity || {};
        const reg = report.regulatory || {};
        const reviews = report.reviews || {};
        const loan = report.loanTerms || {};
        const contact = report.contact || {};
        const meta = report.researchMeta || {};
        const lenders = report.lenders || [];

        // Verdict color
        const verdictColors = {
            'VERIFIED': '#4ade80',
            'LOW_CONCERN': '#4ade80',
            'CAUTION': '#fbbf24',
            'HIGH_RISK': '#f97316',
            'STRONG_FRAUD_INDICATORS': '#f87171',
            'IDENTITY_MISMATCH': '#f87171',
            'INSUFFICIENT_EVIDENCE': '#94a3b8'
        };
        const color = verdictColors[v.level] || '#94a3b8';
        const icons = {
            'VERIFIED': '🛡️', 'LOW_CONCERN': '✅', 'CAUTION': '⚠️',
            'HIGH_RISK': '🚨', 'STRONG_FRAUD_INDICATORS': '☠️',
            'IDENTITY_MISMATCH': '⚠️', 'INSUFFICIENT_EVIDENCE': '🔍'
        };
        const icon = icons[v.level] || '🔍';

        function row(label, val, badgeClass) {
            if (!val) return '';
            const badge = badgeClass ? `<span class="lg-badge ${badgeClass}">${escHtml(val)}</span>` : `<span class="lg-report-value">${escHtml(String(val))}</span>`;
            return `<div class="lg-report-section"><div class="lg-report-label">${escHtml(label)}</div>${badge}</div>`;
        }

        function regBadge(status) {
            if (!status) return 'lg-badge-gray';
            const s = status.toUpperCase();
            if (s.includes('VERIFIED')) return 'lg-badge-green';
            if (s.includes('NOT')) return 'lg-badge-red';
            return 'lg-badge-yellow';
        }

        // Sources
        const sourcesHtml = (report.sources || []).filter(s => s.url && s.url !== 'Internal Check' && s.url !== 'Automated Security Scan').slice(0, 4)
            .map(s => `<a class="lg-report-link" href="${escHtml(s.url)}" target="_blank" rel="noopener noreferrer">↗ ${escHtml(s.title || s.url)}</a>`).join('<br>');

        // Reasons
        const reasonsHtml = (v.reasons || []).map(r => `<li>${escHtml(r)}</li>`).join('');

        const html = `
            <div class="lg-report-card">
                <div class="lg-report-verdict" style="border-top: 4px solid ${color};">
                    <div class="lg-report-verdict-icon">${icon}</div>
                    <div class="lg-report-verdict-text" style="color: ${color};">${escHtml((v.level || 'UNKNOWN').replace(/_/g, ' '))}</div>
                    <div style="font-size:0.78rem; color:#94a3b8; margin-top:4px;">${escHtml(v.headline || '')}</div>
                </div>
                ${row('App Name', id.name)}
                ${row('Developer', id.developer)}
                ${id.developerWebsite ? `<div class="lg-report-section"><div class="lg-report-label">Website</div><a class="lg-report-link" href="${escHtml(id.developerWebsite)}" target="_blank" rel="noopener noreferrer">↗ ${escHtml(id.developerWebsite)}</a></div>` : ''}
                ${row('Package ID', id.package)}
                ${row('Regulatory Status', reg.status || 'Not verified', regBadge(reg.status))}
                ${reg.entity ? row('Regulatory Entity', reg.entity) : ''}
                ${lenders.length > 0 ? row('Lending Partners', lenders.map(l => l.name).join(', ')) : ''}
                ${reviews.rating ? row('Play Store Rating', `${reviews.rating} ⭐ (${(reviews.reviewCount || 0).toLocaleString('en-IN')} reviews)`) : ''}
                ${reviews.summary && reviews.summary !== 'Limited review evidence available.' ? `<div class="lg-report-section"><div class="lg-report-label">Review Summary</div><div class="lg-report-value" style="font-size:0.78rem;">${escHtml(reviews.summary.substring(0, 200))}</div></div>` : ''}
                ${loan.interest ? row('Interest Rate', loan.interest) : ''}
                ${loan.fees ? row('Fees', loan.fees) : ''}
                ${loan.tenure ? row('Tenure', loan.tenure) : ''}
                ${contact.email ? `<div class="lg-report-section"><div class="lg-report-label">Support Email</div><a class="lg-report-link" href="mailto:${escHtml(contact.email)}">${escHtml(contact.email)}</a></div>` : ''}
                ${reasonsHtml ? `<div class="lg-report-section"><div class="lg-report-label">Why ScamScope says this</div><ul style="padding-left:1rem; font-size:0.78rem; color:#e2e8f0; margin-top:4px;">${reasonsHtml}</ul></div>` : ''}
                ${sourcesHtml ? `<div class="lg-report-section"><div class="lg-report-label">Evidence Sources</div>${sourcesHtml}</div>` : ''}
                <div class="lg-report-section" style="font-size:0.7rem; color:#475569;">
                    ${meta.cached ? '🗄️ Cached research' : '⚡ Live research'} · ${new Date(meta.researchedAt || Date.now()).toLocaleString('en-IN')} · ${meta.evidenceCount || 0} evidence items
                </div>
            </div>
        `;

        const msgDiv = document.createElement('div');
        msgDiv.className = 'lg-msg bot';
        msgDiv.innerHTML = html;
        document.getElementById('lg-messages').appendChild(msgDiv);
        document.getElementById('lg-messages').scrollTop = 99999;

        // Follow-up chips
        setTimeout(() => {
            addMessage(`
                <em style="font-size:0.8rem; color:#94a3b8;">This is an evidence-based assessment, not a guarantee of loan safety. Always verify with official sources before borrowing.</em>
                <div class="lg-quick-actions">
                    <button class="lg-chip" data-action="check-app">🔍 Check Another App</button>
                    <button class="lg-chip" data-action="lender-search">🏦 Find Verified Lenders</button>
                    <button class="lg-chip" data-action="scam-help">🚨 Report a Problem</button>
                </div>
            `);
            bindChips();
        }, 400);
    }

    // ─────────────────────────────────────────────────────────
    // FLOW: LENDER SEARCH
    // ─────────────────────────────────────────────────────────
    function startLenderSearchFlow() {
        conversationState.flow = 'lender-search';
        conversationState.step = 'awaiting-amount';
        conversationState.data = {};
        addMessage(`
            <strong>🏦 Find Verified Lenders</strong><br><br>
            How much would you like to borrow? (in ₹)<br>
            <small style="color:#94a3b8;">Example: 20000 or 50000</small><br><br>
            <small>Or type <strong>any amount</strong> to see all verified options.</small>
        `);
    }

    async function runLenderSearch(amount) {
        addUserMessage(amount);
        const typing = showTyping();
        setProgress(true);

        try {
            const resp = await fetch(`${CONFIG.apiBase}/lender-search`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount: parseInt(amount) || 0 })
            });
            const data = await resp.json();
            removeTyping();
            setProgress(false);

            if (!data.found || !data.partners || data.partners.length === 0) {
                addMessage(`
                    I couldn't find verified lenders matching ₹${escHtml(amount)} in our current database.<br><br>
                    Try visiting <a class="lg-report-link" href="/loans.html">our Loans page</a> for more options.
                    <div class="lg-quick-actions">
                        <button class="lg-chip" data-action="lender-search">🔄 Try Different Amount</button>
                        <button class="lg-chip" data-action="how-it-works">ℹ️ How This Works</button>
                    </div>
                `);
                bindChips();
            } else {
                let html = `Found <strong>${data.count}</strong> verified option(s):<br><br>`;
                data.partners.forEach((p, i) => {
                    html += `
                        <div class="lg-report-card" style="margin-bottom:8px;">
                            <div class="lg-report-section">
                                <div class="lg-report-label">${i + 1}. ${escHtml(p.name)}</div>
                                <div class="lg-report-value">${escHtml(p.lender || 'See official site')}</div>
                            </div>
                            <div class="lg-report-section">
                                <div class="lg-report-label">Loan Range</div><div class="lg-report-value">${escHtml(p.amountRange)}</div>
                            </div>
                            <div class="lg-report-section">
                                <div class="lg-report-label">Interest Rate (APR)</div><div class="lg-report-value">${escHtml(p.aprRange)}</div>
                            </div>
                            <div class="lg-report-section">
                                <div class="lg-report-label">Tenure</div><div class="lg-report-value">${escHtml(p.tenureRange)}</div>
                            </div>
                            ${p.officialUrl ? `<div class="lg-report-section"><a class="lg-report-link" href="${escHtml(p.officialUrl)}" target="_blank" rel="noopener noreferrer">↗ Official Website</a></div>` : ''}
                        </div>
                    `;
                });
                html += `<small style="color:#94a3b8; font-size:0.7rem;">${escHtml(data.partners[0]?.disclaimer || '')}</small>`;
                addMessage(html);
                setTimeout(() => {
                    addMessage(`
                        <div class="lg-quick-actions">
                            <button class="lg-chip" data-action="check-app">🔍 Verify a Loan App</button>
                            <button class="lg-chip" data-action="student-help">🎓 Student Loan Help</button>
                        </div>
                    `);
                    bindChips();
                }, 300);
            }
        } catch (e) {
            removeTyping();
            setProgress(false);
            showError('Could not reach the lender database. Please try again.');
        }
        resetFlow();
    }

    // ─────────────────────────────────────────────────────────
    // FLOW: SCAM HELP
    // ─────────────────────────────────────────────────────────
    function startScamHelpFlow() {
        conversationState.flow = 'scam-help';
        conversationState.step = 'awaiting-description';
        conversationState.data = {};
        addMessage(`
            <strong>🚨 Scam / Harassment Help</strong><br><br>
            I'm here to help. Please briefly describe what happened:<br><br>
            <small style="color:#94a3b8;">Examples: threatening calls, demands for extra payment, edited images, suspicious loan messages, etc.</small><br><br>
            ⚠️ <em>If you are in immediate physical danger, contact emergency services (112) immediately.</em>
        `);
    }

    async function runScamCheck(description) {
        addUserMessage(description);
        const typing = showTyping();
        setProgress(true);

        const harassmentKeywords = ['threat', 'threaten', 'harass', 'contact', 'image', 'photo', 'edited', 'blackmail', 'abuse', 'call', 'message'];
        const hasHarassment = harassmentKeywords.some(k => description.toLowerCase().includes(k));

        try {
            const resp = await fetch(`${CONFIG.apiBase}/scam-check`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    description,
                    harassmentReported: hasHarassment
                })
            });
            const data = await resp.json();
            removeTyping();
            setProgress(false);

            let html = `<strong>🚨 Immediate Guidance</strong><br><br>`;
            if (data.immediateSteps) {
                data.immediateSteps.forEach(s => { html += `${escHtml(s)}<br>`; });
            }

            if (data.harassmentNote) {
                html += `<br><strong style="color:#f87171;">${escHtml(data.harassmentNote)}</strong><br>`;
            }

            html += `<br><strong>📞 Where to Report:</strong><br>`;
            if (data.reportingOptions) {
                data.reportingOptions.forEach(r => {
                    const isUrl = r.contact && r.contact.startsWith('http');
                    html += isUrl
                        ? `• ${escHtml(r.name)}: <a class="lg-report-link" href="${escHtml(r.contact)}" target="_blank" rel="noopener noreferrer">${escHtml(r.contact)}</a><br>`
                        : `• ${escHtml(r.name)}: <strong>${escHtml(r.contact)}</strong><br>`;
                });
            }

            if (data.importantNote) {
                html += `<br><small style="color:#94a3b8;">${escHtml(data.importantNote)}</small>`;
            }

            addMessage(html);
            setTimeout(() => {
                addMessage(`
                    <div class="lg-quick-actions">
                        <button class="lg-chip" data-action="check-app">🔍 Check the App That Contacted You</button>
                        <button class="lg-chip" data-action="scam-help">📝 Report Another Incident</button>
                    </div>
                `);
                bindChips();
            }, 300);

        } catch (e) {
            removeTyping();
            setProgress(false);
            showError('Could not submit your report. Please try again.');
        }
        resetFlow();
    }

    // ─────────────────────────────────────────────────────────
    // FLOW: STUDENT HELP
    // ─────────────────────────────────────────────────────────
    function startStudentHelpFlow() {
        conversationState.flow = 'student-help';
        conversationState.step = 'awaiting-college';
        conversationState.data = {};
        addMessage(`
            <strong>🎓 Student Loan Help</strong><br><br>
            I can help you understand education loan options. Tell me about yourself:<br><br>
            • Which <strong>college/institution</strong> are you enrolled in?<br>
            • What <strong>amount</strong> do you need?<br>
            • What is it <strong>for</strong>? (Fees, Hostel, Books, Emergency)<br><br>
            You can type all three together or answer one at a time.
        `);
    }

    async function runStudentHelp(input) {
        addUserMessage(input);
        const typing = showTyping();
        setProgress(true);

        // Simple extraction
        const amountMatch = input.match(/[₹]?\s*(\d[\d,]+)/);
        const amount = amountMatch ? amountMatch[1].replace(/,/g, '') : null;
        const college = input.length > 3 ? input : null;

        try {
            const resp = await fetch(`${CONFIG.apiBase}/student-loan-help`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ college, amount, purpose: 'Education' })
            });
            const data = await resp.json();
            removeTyping();
            setProgress(false);

            if (data.status === 'NEEDS_MORE_INFO') {
                addMessage(`I need a bit more information:<br><br>` + data.questions.map(q => `• ${escHtml(q)}`).join('<br>'));
                return;
            }

            let html = `<strong>🎓 Student Loan Guidance</strong><br><br>`;
            if (data.amountGuidance) html += `${escHtml(data.amountGuidance)}<br><br>`;

            html += `<strong>📋 Typically Required Documents:</strong><br>`;
            (data.documentsTypicallyRequired || []).forEach(d => { html += `• ${escHtml(d)}<br>`; });

            html += `<br><strong>💡 General Options:</strong><br>`;
            (data.generalOptions || []).forEach(o => {
                html += `<br><strong>${escHtml(o.name)}</strong><br>`;
                html += `${escHtml(o.note)}<br>`;
                if (o.url) html += `<a class="lg-report-link" href="${escHtml(o.url)}" target="_blank" rel="noopener noreferrer">↗ Learn More</a><br>`;
            });

            if (data.disclaimer) {
                html += `<br><small style="color:#94a3b8;">${escHtml(data.disclaimer)}</small>`;
            }

            addMessage(html);
            setTimeout(() => {
                addMessage(`
                    <div class="lg-quick-actions">
                        <button class="lg-chip" data-action="lender-search">🏦 See Verified Lenders</button>
                        <button class="lg-chip" data-action="check-app">🔍 Check a Loan App</button>
                    </div>
                `);
                bindChips();
            }, 300);

        } catch (e) {
            removeTyping();
            setProgress(false);
            showError('Could not retrieve student loan guidance. Please try again.');
        }
        resetFlow();
    }

    // ─────────────────────────────────────────────────────────
    // STATIC INFORMATIONAL RESPONSES
    // ─────────────────────────────────────────────────────────
    function showLoanChargesInfo() {
        addMessage(`
            <strong>💰 Understanding Loan Charges</strong><br><br>
            When evaluating a loan, always check:<br><br>
            <strong>APR (Annual Percentage Rate)</strong> — The true annual cost including interest + fees. Higher APR = more expensive.<br><br>
            <strong>Processing Fee</strong> — Upfront fee deducted from your loan. Legitimate lenders clearly disclose this.<br><br>
            <strong>Late Payment Fee</strong> — Charged if you miss a repayment. Check the exact amount in the loan agreement.<br><br>
            <strong>Prepayment Penalty</strong> — Some lenders charge if you repay early. Ask before signing.<br><br>
            <strong>Mandate/Auto-debit</strong> — Many apps set up auto-debit via e-NACH. Ensure the amount and date are correct.<br><br>
            ⚠️ <strong>Red flags:</strong> Vague or hidden charges, no KFS (Key Facts Statement), pressure to pay "processing fee" before disbursement.
            <div class="lg-quick-actions">
                <button class="lg-chip" data-action="check-app">🔍 Check a Specific App</button>
                <button class="lg-chip" data-action="lender-search">🏦 Find Trusted Lenders</button>
            </div>
        `);
        bindChips();
    }

    function showPrivacyInfo() {
        addMessage(`
            <strong>🔐 Privacy & Permissions — What to Watch For</strong><br><br>
            Legitimate lending apps should NOT need:<br>
            ✕ Access to your <strong>contacts</strong> (this enables harassment)<br>
            ✕ Access to your <strong>gallery / photos</strong><br>
            ✕ Access to your <strong>call logs</strong> or <strong>SMS</strong><br>
            ✕ Persistent <strong>location</strong> access<br><br>
            Legitimate lending apps typically need:<br>
            ✓ Camera (for KYC/document capture)<br>
            ✓ Storage (for uploading documents)<br>
            ✓ Notifications (for payment reminders)<br><br>
            Before installing any loan app:<br>
            1. Check the permissions on Google Play (Data Safety section)<br>
            2. Read the privacy policy for data sharing/selling clauses<br>
            3. Look for third-party sharing disclosures<br><br>
            <em>ScamScope analyzes publicly available Data Safety information from Google Play as part of its research.</em>
            <div class="lg-quick-actions">
                <button class="lg-chip" data-action="check-app">🔍 Check App Privacy</button>
                <button class="lg-chip" data-action="scam-help">🚨 Report Data Misuse</button>
            </div>
        `);
        bindChips();
    }

    function showHowItWorks() {
        addMessage(`
            <strong>ℹ️ How ScamScope Works</strong><br><br>
            ScamScope is an <strong>evidence-based</strong> loan safety platform.<br><br>
            <strong>For each app scan, ScamScope:</strong><br>
            1. 🔍 Identifies the app on Google Play (package ID, developer, ratings)<br>
            2. 🌐 Fetches the official developer website<br>
            3. 👥 Analyzes written user reviews for recurring themes<br>
            4. 🛡️ Checks external security signals<br>
            5. 🧠 Uses AI to reason over collected evidence<br>
            6. ⚖️ Generates a structured verdict with transparency<br>
            7. 🗄️ Caches results to avoid unnecessary API calls<br><br>
            <strong>ScamScope does NOT:</strong><br>
            ✕ Guarantee a loan is safe based on star ratings alone<br>
            ✕ Fabricate regulatory information<br>
            ✕ Use or store your personal financial data<br>
            ✕ Approve or reject loans<br><br>
            <em>ScamScope is an independent technology prototype. It is not an RBI-regulated lender or advisor.</em>
            <div class="lg-quick-actions">
                <button class="lg-chip" data-action="check-app">🔍 Try a Scan Now</button>
                <button class="lg-chip" data-action="lender-search">🏦 Find Verified Lenders</button>
            </div>
        `);
        bindChips();
    }

    // ─────────────────────────────────────────────────────────
    // ERROR HELPERS
    // ─────────────────────────────────────────────────────────
    function showError(msg) {
        addMessage(`
            <span style="color:#f87171;">⚠️ ${escHtml(msg)}</span>
            <div class="lg-quick-actions">
                <button class="lg-chip" data-action="check-app">🔄 Try Again</button>
                <button class="lg-chip" data-action="how-it-works">ℹ️ How This Works</button>
            </div>
        `);
        bindChips();
    }

    function showResearchError(errMsg) {
        let displayMsg = errMsg;
        if (errMsg.includes('AI_QUOTA_REACHED') || errMsg.includes('RESOURCE_EXHAUSTED')) {
            displayMsg = 'Live AI research quota is currently exhausted for today. Cached results will still be shown for previously researched apps.';
        } else if (errMsg.includes('TEMPORARILY_UNAVAILABLE')) {
            displayMsg = 'Live AI research is temporarily unavailable (high demand). Please try again in a few minutes. No fake data has been shown.';
        } else if (errMsg.includes('No cached report')) {
            displayMsg = 'Research is temporarily unavailable and no cached report exists for this app. Please try again later.';
        }

        addMessage(`
            <span style="color:#fbbf24;">⚠️ Research Status</span><br><br>
            ${escHtml(displayMsg)}<br><br>
            <small style="color:#94a3b8;">ScamScope will never substitute fake or demo data when live research fails.</small>
            <div class="lg-quick-actions">
                <button class="lg-chip" data-action="check-app">🔄 Try a Different App</button>
                <button class="lg-chip" data-action="scam-help">🚨 Report Concern Directly</button>
            </div>
        `);
        bindChips();
    }

    // ─────────────────────────────────────────────────────────
    // INPUT HANDLER
    // ─────────────────────────────────────────────────────────
    function handleSend() {
        const inputEl = document.getElementById('lg-chat-input');
        if (!inputEl) return;
        const text = inputEl.value.trim();
        if (!text) return;

        inputEl.value = '';
        inputEl.style.height = 'auto';

        routeInput(text);
    }

    function routeInput(text) {
        const flow = conversationState.flow;
        const step = conversationState.step;

        if (flow === 'analyze-app' && step === 'awaiting-identifier') {
            runAppAnalysis(text);
            return;
        }

        if (flow === 'lender-search' && step === 'awaiting-amount') {
            runLenderSearch(text);
            return;
        }

        if (flow === 'scam-help' && step === 'awaiting-description') {
            runScamCheck(text);
            return;
        }

        if (flow === 'student-help' && step === 'awaiting-college') {
            runStudentHelp(text);
            return;
        }

        // Detect intent from free text
        const lc = text.toLowerCase();

        // 1. App Safety Check intent: package names, store URLs, or check/verify keywords, or common app names
        const isAppCheck = lc.includes('check') || lc.includes('verify') || lc.includes('safe') || 
                           lc.includes('scam') || lc.includes('play.google') || /com\.[a-z0-9_]/.test(lc) ||
                           lc.includes('kreditbee') || lc.includes('true balance') || lc.includes('truebalance') ||
                           lc.includes('pocketly') || lc.includes('mpokket') || lc.includes('rupeeredee') ||
                           lc.includes('loan app') || lc.startsWith('is ');

        if (isAppCheck) {
            const appQuery = text.replace(/^(is |check |verify |scan |analyze |is this |tell me about )/i, '')
                                 .replace(/( safe\??| scam\??| real\??| legit\??)$/i, '')
                                 .trim();
            conversationState.flow = 'analyze-app';
            conversationState.step = 'awaiting-identifier';
            runAppAnalysis(appQuery || text);
            return;
        }

        // 2. Harassment / Scam Help intent
        if (lc.includes('threaten') || lc.includes('harass') || lc.includes('threatening') || 
            lc.includes('blackmail') || lc.includes('contact list') || lc.includes('edited photo') || 
            lc.includes('demand') || lc.includes('fraud') || lc.includes('recovery')) {
            conversationState.flow = 'scam-help';
            conversationState.step = 'awaiting-description';
            runScamCheck(text);
            return;
        }

        // 3. Student loan intent
        if (lc.includes('student') || lc.includes('college') || lc.includes('education loan')) {
            startStudentHelpFlow();
            return;
        }

        // 4. Lender search intent
        if (lc.includes('lender') || lc.includes('borrow') || lc.includes('partner') || lc.match(/₹?\s*\d[\d,]{3,}/)) {
            startLenderSearchFlow();
            return;
        }

        // Generic fallback
        addUserMessage(text);
        addMessage(`
            I'm not sure how to help with that specifically. Here's what I can do:
            <div class="lg-quick-actions">
                <button class="lg-chip" data-action="check-app">🔍 Check a Loan App</button>
                <button class="lg-chip" data-action="lender-search">🏦 Find Trusted Lender</button>
                <button class="lg-chip" data-action="scam-help">🚨 Report Scam / Harassment</button>
                <button class="lg-chip" data-action="student-help">🎓 Student Loan Help</button>
                <button class="lg-chip" data-action="how-it-works">ℹ️ How ScamScope Works</button>
            </div>
        `);
        bindChips();
    }

    // ─────────────────────────────────────────────────────────
    // RESET FLOW
    // ─────────────────────────────────────────────────────────
    function resetFlow() {
        if (conversationState.pollTimer) clearTimeout(conversationState.pollTimer);
        conversationState.flow = null;
        conversationState.step = null;
        conversationState.data = {};
        conversationState.pollJobId = null;
        conversationState.pollCount = 0;
        conversationState.pollTimer = null;
    }

    // ─────────────────────────────────────────────────────────
    // INITIALISE
    // ─────────────────────────────────────────────────────────
    function init() {
        injectStyles();
        buildWidget();

        // Show badge after 3 seconds to draw attention on first visit
        setTimeout(() => {
            if (!hasOpened) {
                const badge = document.getElementById('lg-chat-badge');
                if (badge) badge.style.display = 'flex';
            }
        }, 3000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Expose public API for external page events
    window.ScamScopeChat = {
        open: () => { if (!isOpen) toggleChat(); },
        close: () => { if (isOpen) toggleChat(); },
        startAppCheck: (query) => {
            if (!isOpen) toggleChat();
            setTimeout(() => {
                conversationState.flow = 'analyze-app';
                conversationState.step = 'awaiting-identifier';
                if (query) runAppAnalysis(query);
                else startAppCheckFlow();
            }, 400);
        },
        version: CONFIG.version
    };

})();

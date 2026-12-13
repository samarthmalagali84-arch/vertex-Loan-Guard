/**
 * BorrowBeacon — Feature 8: Scam Awareness Training Service
 *
 * Structured curriculum covering all core Indian digital-lending safety & fraud resilience topics,
 * grounded in RBI Digital Lending Directions 2025, RBI Financial Awareness Messages & CERT-In guidance.
 *
 * Integrity rules:
 *   - Quiz grading runs strictly server-side; correct options are never leaked before submission.
 *   - Completion certificates are issued ONLY when all 6 required modules are genuinely passed (>= 70%).
 */

const crypto = require('crypto');
const db = require('../database/database');
const { generateReportPdfBuffer } = require('./sharedDocumentService');
const { recordAuditLog } = require('./auditAndQuotaService');

const PASS_THRESHOLD_PCT = 70;

const CURRICULUM = [
    {
        slug: 'kfs-apr-hidden-fees',
        order: 1,
        title: 'Key Fact Statement (KFS), APR vs Flat Rate & Fee Traps',
        difficulty: 'BEGINNER',
        estimatedMinutes: 7,
        topicsCovered: ['KFS verification', 'APR vs nominal rates', 'Processing fees', 'Hidden fee deduction'],
        officialSource: 'RBI Digital Lending Directions, 2025 & RBI KFS Circular',
        summary: 'Learn how to compare flat vs reducing interest rates, spot pre-deducted fee traps, and verify a standardized Key Fact Statement before tapping Accept.',
        lessonSections: [
            {
                heading: 'Why Flat Interest Misleads Borrowers',
                body: 'A "2% per month flat" loan sounds like 24%, yet interest stays calculated on the full original principal throughout the tenure—raising true annualized reducing-balance cost toward ~41–44% plus fees. Always demand the Annual Percentage Rate (APR) in the KFS.'
            },
            {
                heading: 'Cooling-Off / Look-Up Period Rights',
                body: 'RBI Digital Lending Directions require a cooling-off window (at least 1–3 days depending on tenure) during which a borrower can exit by paying only principal + proportionate APR without arbitrary foreclosure penalties.'
            }
        ],
        quiz: [
            {
                id: 'q1',
                scenario: 'An app advertises "Rs 20,000 instant loan at 1.5% monthly" but credits Rs 15,800 to your bank while asking Rs 23,600 over 60 days—and has no KFS.',
                question: 'What is the strongest red flag here?',
                options: [
                    'The lender refuses to disclose a standardized KFS and true APR before disbursal',
                    'Monthly loans are always illegal in India',
                    'Any interest rate above 12% is void without court approval'
                ],
                correctIndex: 0,
                topicTag: 'KFS & APR Disclosure',
                explanation: 'Under RBI Digital Lending Directions, regulated lenders must deliver a standardized KFS with exact APR and all deductions upfront.'
            },
            {
                id: 'q2',
                scenario: 'You accepted a regulated NBFC digital loan yesterday and noticed extra processing costs you did not expect.',
                question: 'Which RBI protection lets you cancel cleanly within the disclosed exit window?',
                options: [
                    'Cooling-off / look-up period by repaying principal plus proportionate APR',
                    'Deleting the mobile app before the first EMI',
                    'Ignoring KYC SMS messages'
                ],
                correctIndex: 0,
                topicTag: 'Cooling-Off Rights',
                explanation: 'The mandatory cooling-off period protects borrowers from impulsive sign-ups without punitive exit penalties.'
            },
            {
                id: 'q3',
                scenario: 'A loan agent tells you to pay Rs 2,500 via personal UPI for "GST & file insurance" BEFORE disbursing a Rs 50,000 loan.',
                question: 'How should you respond?',
                options: [
                    'Pay once so verification unlocks',
                    'Stop immediately—legitimate regulated lenders do not collect upfront personal UPI release fees',
                    'Send half now and half after'
                ],
                correctIndex: 1,
                topicTag: 'Advance-Fee Scams',
                explanation: 'Upfront advance fees via personal UPI/wallets are a textbook loan scam. Preserve screenshots and report on 1930 / cybercrime.gov.in if paid.'
            },
            {
                id: 'q4',
                scenario: 'You see two lenders: Lender A discloses "18% reducing-balance p.a." and Lender B says "15% flat rate p.a." over the same 12-month monthly EMI tenure.',
                question: 'Which statement is mathematically true?',
                options: [
                    'Lender B (15% flat) has a nearly ~27% effective reducing APR, much costlier than 18% reducing',
                    'Flat rates are always cheaper than reducing rates',
                    'Both produce identical total interest in rupees'
                ],
                correctIndex: 0,
                topicTag: 'Flat vs Reducing Rates',
                explanation: 'Because flat rates charge interest on initial principal even after half is repaid, effective reducing APR is roughly 1.8x the quoted flat figure.'
            }
        ]
    },
    {
        slug: 'rbi-dla-and-ghost-lenders',
        order: 2,
        title: 'RBI-Regulated Lenders, LSP Verification & Fake Lookalike Apps',
        difficulty: 'BEGINNER',
        estimatedMinutes: 6,
        topicsCovered: ['NBFC/Bank verification', 'Direct fund flow', 'Sachet checks', 'Play Store package spoofing'],
        officialSource: 'RBI Registered Entities Directory & RBI Digital Lending Directions, 2025',
        summary: 'Understand how legitimate Fintechs partner with RBI-regulated Banks/NBFCs, how fund flows must happen directly, and how fraudsters clone genuine brand names.',
        lessonSections: [
            {
                heading: 'Direct Bank Account Disbursement Rule',
                body: 'All loan disbursals and repayments under RBI rules must move directly between your bank account and the Regulated Entity (Bank/NBFC) account—not through third-party pool wallets or personal employee UPI handles.'
            },
            {
                heading: 'Why Brand Name Alone Is Not Proof',
                body: 'Scam operators clone trusted fintech logos on Telegram links or fake APKs. Always check the Android package ID, Play Store developer legal name, and named NBFC partner.'
            }
        ],
        quiz: [
            {
                id: 'q1',
                scenario: 'A WhatsApp recruiter sends an APK named "KreditBeee_Instant.apk" not listed on Google Play under the verified developer package.',
                question: 'What is the safest verification step?',
                options: [
                    'Install the APK with Contacts off',
                    'Refuse sideloaded APKs and verify the exact package ID on official store listings and RBI DLA records',
                    'Trust the brand logo shown in WhatsApp'
                ],
                correctIndex: 1,
                topicTag: 'Lookalike Package Spoofing',
                explanation: 'Logos can be copied effortlessly; the official Play Store package ID and registered Regulated Entity relationship are what identify genuine apps.'
            },
            {
                id: 'q2',
                scenario: 'An app isn\'t found yet inside one local directory you searched.',
                question: 'What does absence from a single list mean?',
                options: [
                    'It is automatically an illegal scam app',
                    'Directory absence alone is inconclusive—verify its exact NBFC partner, RBI registration, and KFS directly',
                    'It means RBI waived regulation for that app'
                ],
                correctIndex: 1,
                topicTag: 'Directory Interpretation',
                explanation: 'Absence from an incomplete list neither proves illegality nor guarantees safety. Look for verified Regulated Entity licensing and complete KFS disclosures.'
            },
            {
                id: 'q3',
                scenario: 'Your loan disbursement comes from "Rohan Verma Savings A/C" rather than the NBFC corporate account named in the sanction letter.',
                question: 'What does RBI Digital Lending regulation say about this?',
                options: [
                    'It violates direct RE-to-borrower fund-flow rules and signals likely unregistered/predatory operation',
                    'Lenders may use employee savings accounts freely',
                    'Only cheque loans follow direct bank flow rules'
                ],
                correctIndex: 0,
                topicTag: 'Direct Fund Flow',
                explanation: 'Disbursal and repayment must pass directly between borrower and Regulated Entity accounts without third-party pass-through accounts.'
            },
            {
                id: 'q4',
                scenario: 'You want to check if an unregistered loan app already has public enforcement alerts.',
                question: 'Which official RBI portal tracks unauthorized lending/deposit schemes?',
                options: [
                    'RBI Sachet (https://sachet.rbi.org.in)',
                    'Random social media Telegram channels',
                    'App store 5-star review sections'
                ],
                correctIndex: 0,
                topicTag: 'RBI Sachet Verification',
                explanation: 'RBI Sachet aggregates state-level coordination alerts and citizen complaints against unauthorized entities.'
            }
        ]
    },
    {
        slug: 'sms-whatsapp-phishing-traps',
        order: 3,
        title: 'Loan Offer SMS, WhatsApp Extortion & Shortlink Phishing',
        difficulty: 'INTERMEDIATE',
        estimatedMinutes: 6,
        topicsCovered: ['SMS/WhatsApp phishing', 'Unsolicited micro-credit traps', 'Fake approval letters'],
        officialSource: 'CERT-In Financial Cyber Safety Booklets & BorrowBeacon ScannerX+',
        summary: 'Identify forged sanction letters, unsolicited "Pre-Approved Rs 5 Lakh in 2 mins" WhatsApp traps, lookalike shortlinks, and urgent cyber-arrest bluffing.',
        lessonSections: [
            {
                heading: 'Unsolicited WhatsApp Loan Offers',
                body: 'Messages from personal mobile numbers offering zero-document instant loans with shortened links (bit.ly / tinyurl / unknown APKs) are leading sources of phishing and advance-fee fraud.'
            },
            {
                heading: 'Zero-Notice Arrest / Legal Notice Bluffs',
                body: 'Fraudsters send WhatsApp PDFs mimicking police cyber cells or Lok Adalat seals threatening arrest within 2 hours unless you pay to a personal UPI ID.'
            }
        ],
        quiz: [
            {
                id: 'q1',
                scenario: 'SMS from VM-INSTLN: "Congratulations! Rs 3,00,000 loan approved. Click http://kyc-fast-claim.top to verify Aadhaar + UPI PIN within 30 mins."',
                question: 'Which combination exposes this as phishing?',
                options: [
                    'Asking for UPI PIN to receive money and an unverified third-party domain',
                    'Using the word Congratulations',
                    'Mentioning 30 minutes'
                ],
                correctIndex: 0,
                topicTag: 'Phishing & UPI PIN Traps',
                explanation: 'Receiving money NEVER requires entering a UPI PIN or verifying through unofficial third-party lookalike links.'
            },
            {
                id: 'q2',
                scenario: 'A WhatsApp message threatens: "Take loan or we will circulate your contacts list and file police arrest warrant today."',
                question: 'What immediate digital steps should you take?',
                options: [
                    'Reply apologizing and pay a settlement token',
                    'Screenshot chat + phone number, preserve in Evidence Vault, block, and report on 1930 / cybercrime.gov.in if extortion continues',
                    'Clear chat history immediately so the threat vanishes'
                ],
                correctIndex: 1,
                topicTag: 'WhatsApp Extortion Handling',
                explanation: 'Preserving chat screenshots before blocking maintains crucial evidence for cybercrime reporting.'
            },
            {
                id: 'q3',
                scenario: 'An unknown small amount (Rs 1,200) suddenly gets credited to your UPI bank account without you applying, followed by demands for Rs 2,500 in 5 days.',
                question: 'What is this tactic called?',
                options: [
                    'Unsolicited auto-disbursal entrapment (7-day predatory trap)',
                    'RBI automatic financial inclusion bonus',
                    'Standard bank overdraft fee'
                ],
                correctIndex: 0,
                topicTag: 'Auto-Disbursal Traps',
                explanation: 'Keep bank transaction UTR proof, do not negotiate via blackmail threats, and report the unauthorized transaction + app at cybercrime.gov.in.'
            },
            {
                id: 'q4',
                scenario: 'You receive a PDF "Digital Arrest / RBI NOC Penalty Notice" on WhatsApp demanding instant QR payment.',
                question: 'Is this legally authentic?',
                options: [
                    'No—RBI and Indian police never issue "digital arrest" settlement QR codes over WhatsApp',
                    'Yes, if it contains an RBI watermark',
                    'Yes, if sent after 7 PM'
                ],
                correctIndex: 0,
                topicTag: 'Authority Impersonation',
                explanation: 'Logos and seals can be pasted onto fake PDFs easily. Verify complaints strictly through official portals or local police stations.'
            }
        ]
    },
    {
        slug: 'apk-malware-and-permissions',
        order: 4,
        title: 'Sideloaded APK Malware & Excessive Device Permissions',
        difficulty: 'INTERMEDIATE',
        estimatedMinutes: 7,
        topicsCovered: ['Contacts/SMS/Media bans', 'Accessibility abuse', 'KYC one-time access vs harvesting'],
        officialSource: 'RBI Digital Lending Directions, 2025 (Para 12 Data Privacy)',
        summary: 'Separate lawful one-time e-KYC Camera/Location permission from prohibited Contact-List, Call-Log, SMS, and Gallery harvesting inside loan apps.',
        lessonSections: [
            {
                heading: 'Permissible vs Prohibited Permissions (RBI 2025)',
                body: 'One-time access to Camera, Microphone, or Location purely for onboarding e-KYC WITH explicit consent is allowed. Accessing mobile Contact Lists, Call Logs, SMS files, or Photo Gallery is strictly prohibited for DLAs/LSPs.'
            },
            {
                heading: 'Why Sideloaded APKs Are Dangerous',
                body: 'WhatsApp-shared APKs bypass Play Store security scanning and frequently request Accessibility or SMS permissions used to exfiltrate contacts and OTPs silently.'
            }
        ],
        quiz: [
            {
                id: 'q1',
                scenario: 'During onboarding, a legitimate Play Store bank app asks for one-time Camera + Location during Video KYC.',
                question: 'Does this automatically mean the app is spyware?',
                options: [
                    'Yes—all camera/location prompts are illegal',
                    'No—one-time e-KYC camera/location with explicit consent is permitted; disallow Contacts/SMS/Gallery harvesting',
                    'Only if you are on Wi-Fi'
                ],
                correctIndex: 1,
                topicTag: 'One-Time KYC vs Harvesting',
                explanation: 'BorrowBeacon distinguishes legitimate one-time KYC checks from prohibited ongoing access to contacts, call logs, SMS, and media.'
            },
            {
                id: 'q2',
                scenario: 'A loan app policy says "We never sell personal data" in paragraph 1, while paragraph 8 grants "marketing & affiliate partners rights to contact you".',
                question: 'How should Privacy Detective treat this?',
                options: [
                    'High risk contradictory disclosure requiring clarification before consent',
                    'Safe because paragraph 1 denies selling data',
                    'Normal standard wording with zero risk'
                ],
                correctIndex: 0,
                topicTag: 'Policy Contradictions',
                explanation: 'Contradictory sharing clauses undermine meaningful borrower consent and must be highlighted cleanly.'
            },
            {
                id: 'q3',
                scenario: 'An APK downloaded from Telegram requests READ_CONTACTS, READ_SMS, and BIND_ACCESSIBILITY_SERVICE.',
                question: 'What immediate danger does this combination carry?',
                options: [
                    'Potential contact harvesting for extortion and silent reading of SMS alerts/OTPs',
                    'Faster battery charging',
                    'Automatic CIBIL score boost'
                ],
                correctIndex: 0,
                topicTag: 'Excessive APK Permissions',
                explanation: 'Contacts + SMS + Accessibility outside official app stores is a classic signature of predatory loan spyware.'
            },
            {
                id: 'q4',
                scenario: 'You already installed a suspicious APK and suspect contact-list access.',
                question: 'What is the smart sequence before removing it?',
                options: [
                    'Preserve app name/APK hash/threatening messages in Evidence Vault first, revoke permissions in Android Settings, then uninstall',
                    'Install an unknown "cleaner booster" from an ad',
                    'Share your Aadhaar again to verify removal'
                ],
                correctIndex: 0,
                topicTag: 'Safe Device Containment',
                explanation: 'Keeping evidence metadata before uninstalling protects your ability to file a complete cybercrime complaint.'
            }
        ]
    },
    {
        slug: 'recovery-harassment-and-blackmail',
        order: 5,
        title: 'Recovery Agent Boundaries, Contact Abuse & Blackmail Defense',
        difficulty: 'ADVANCED',
        estimatedMinutes: 7,
        topicsCovered: ['Calling hours 8 AM–7 PM', 'Contact shaming ban', 'Photo morphing defense', 'Fake recovery impersonation'],
        officialSource: 'RBI Fair Practices Code & National Cyber Crime Portal (1930)',
        summary: 'Know exact legal boundaries on loan collection in India, how to handle third-party shaming or morphed photos, and why paying blackmail worsens extortion.',
        lessonSections: [
            {
                heading: 'RBI Fair Recovery Boundaries',
                body: 'Collection agents must respect borrower privacy, identify their authorizing Regulated Entity, call only within reasonable hours (08:00 AM–07:00 PM), and never threaten, abuse, or contact friends/family/employers.'
            },
            {
                heading: 'Handling Morphed Image Blackmail',
                body: 'Do NOT keep paying extortion demands—scammers treat payment as proof the tactic works. Preserve screenshots/caller numbers in Evidence Vault and report immediately via 1930 / cybercrime.gov.in.'
            }
        ],
        quiz: [
            {
                id: 'q1',
                scenario: 'A recovery caller phones at 11:15 PM threatening to visit your office and message all your relatives unless you pay tonight.',
                question: 'Which rule does this breach if it is a regulated lender?',
                options: [
                    'RBI calling-hour limits (08:00 AM–07:00 PM) and prohibition on intimidation or contacting third parties',
                    'Nothing, night recovery calls are normal',
                    'Only applies to home loans'
                ],
                correctIndex: 0,
                topicTag: 'Recovery Calling Hours',
                explanation: 'Both timing (after 7 PM) and intimidation / shaming to third parties breach RBI Fair Practices rules.'
            },
            {
                id: 'q2',
                scenario: 'An extortionist sends a morphed photo and says "Pay Rs 8,000 within 1 hour or I send this to everyone in your contact list."',
                question: 'Why do cybercrime guidelines advise NOT paying extortion?',
                options: [
                    'Paying rarely guarantees deletion and typically triggers escalating follow-up demands',
                    'Paying automatically deletes copies on scammer servers',
                    'Cybercrime portal only accepts paid cases'
                ],
                correctIndex: 0,
                topicTag: 'Anti-Blackmail Protocol',
                explanation: 'Evidence preservation, 1930 / cybercrime.gov.in filing, and calm proactive alerts to trusted contacts remove the scammer\'s leverage.'
            },
            {
                id: 'q3',
                scenario: 'A recovery agent appears physically outside your house acting violently or blocking your door.',
                question: 'Which emergency helpline takes top immediate priority?',
                options: [
                    'Dial 112 (Emergency Police / Physical Safety)',
                    'Wait 30 days for Ombudsman reply',
                    'Uninstall banking apps'
                ],
                correctIndex: 0,
                topicTag: 'Physical Threat Triage',
                explanation: 'Immediate physical safety comes first: move to safety and dial 112.'
            },
            {
                id: 'q4',
                scenario: 'You are genuinely struggling to pay an EMI on a legitimate RBI-regulated loan.',
                question: 'What is the constructive legal step?',
                options: [
                    'Contact the regulated lender\'s official customer support / GRO in writing to request restructuring, without borrowing from unverified 7-day apps',
                    'Take three illegal short-term loans to pay one EMI',
                    'Share your debit card PIN with an unknown mediator'
                ],
                correctIndex: 0,
                topicTag: 'Safe Repayment Hardship Handling',
                explanation: 'Debt-stacking from predatory apps traps borrowers; written communication with the official NBFC/Bank and grievance redressal keeps options open.'
            }
        ]
    },
    {
        slug: 'mandates-and-official-reporting',
        order: 6,
        title: 'e-NACH Auto-Debit Traps & Official India Escalation Channels',
        difficulty: 'ADVANCED',
        estimatedMinutes: 6,
        topicsCovered: ['e-NACH bounce fees', '1930 vs cybercrime.gov.in', 'RBI CMS vs RBI Sachet'],
        officialSource: 'RBI CMS (cms.rbi.org.in), RBI Sachet, I4C Cyber Crime (1930)',
        summary: 'Understand e-NACH auto-debit mandate risks and choose the exact right Indian authority depending on whether an issue is cyber fraud, regulated NBFC misconduct, or an illegal app.',
        lessonSections: [
            {
                heading: 'Choosing the Right Official Portal',
                body: 'Use 1930 / cybercrime.gov.in for financial scams, extortion, blackmail, and fraudulent payments. Use RBI CMS (cms.rbi.org.in) for regulated Bank/NBFC complaints (after 30 days from GRO complaint or non-response). Use RBI Sachet (sachet.rbi.org.in) to report illegal/unregistered lenders.'
            },
            {
                heading: 'e-NACH / Auto-Debit Vigilance',
                body: 'Never authorize blank or open-ended e-NACH mandates without matching KFS tenure and EMI amounts, and monitor repeated bounce-charge stacking.'
            }
        ],
        quiz: [
            {
                id: 'q1',
                scenario: 'Your complaint is against an RBI-registered NBFC whose Grievance Officer ignored your written dispute on hidden penal interest for 35 days.',
                question: 'Which portal handles Ombudsman escalation for regulated entities?',
                options: [
                    'RBI Complaint Management System — https://cms.rbi.org.in',
                    'A paid WhatsApp "loan settlement lawyer"',
                    'Play Store review comments'
                ],
                correctIndex: 0,
                topicTag: 'RBI CMS Escalation',
                explanation: 'RBI CMS handles escalated complaints against Regulated Entities (Banks/NBFCs) under the RBI Integrated Ombudsman Scheme.'
            },
            {
                id: 'q2',
                scenario: 'You transferred Rs 12,000 via UPI 20 minutes ago to a fake loan verification fraudster.',
                question: 'What is the fastest official action to try freezing stolen funds?',
                options: [
                    'Call 1930 immediately and log details at https://cybercrime.gov.in alongside bank notification',
                    'Wait 30 days before filing anything',
                    'Install an APK sent by another agent promising recovery'
                ],
                correctIndex: 0,
                topicTag: '1930 Golden Hour Reporting',
                explanation: 'Fast reporting on 1930 / cybercrime.gov.in enables citizen financial cyber-fraud lien action across banking rails.'
            },
            {
                id: 'q3',
                scenario: 'An unregistered app not backed by any NBFC is demanding illegal interest in your city.',
                question: 'Besides 1930 for harassment/fraud, which RBI portal specifically logs illegal/unauthorized entities?',
                options: [
                    'RBI Sachet — https://sachet.rbi.org.in',
                    'Income Tax e-filing only',
                    'A random credit score website'
                ],
                correctIndex: 0,
                topicTag: 'RBI Sachet Reporting',
                explanation: 'RBI Sachet is built to report unregistered/unauthorized entities operating illegally.'
            },
            {
                id: 'q4',
                scenario: 'You have collected 4 threatening screenshots, a loan agreement PDF, and a caller number.',
                question: 'How does BorrowBeacon help preserve these cleanly before filing?',
                options: [
                    'Save them in Evidence Vault with SHA-256 verification and export a single PDF manifest dossier for your complaint',
                    'BorrowBeacon replaces the police and arrests callers directly',
                    'Uploading screenshots deletes your bank account history'
                ],
                correctIndex: 0,
                topicTag: 'Evidence Preparation',
                explanation: 'BorrowBeacon helps organize dated records and SHA-256 hashes cleanly so your submissions to 1930, RBI CMS, or GRO are clear and factual.'
            }
        ]
    }
];

function getSanitizedCurriculumForClient() {
    return CURRICULUM.map((m) => ({
        slug: m.slug,
        order: m.order,
        title: m.title,
        difficulty: m.difficulty,
        estimatedMinutes: m.estimatedMinutes,
        topicsCovered: m.topicsCovered,
        officialSource: m.officialSource,
        summary: m.summary,
        lessonSections: m.lessonSections,
        questionCount: m.quiz.length,
        quiz: m.quiz.map((q) => ({
            id: q.id,
            scenario: q.scenario,
            question: q.question,
            options: q.options,
            topicTag: q.topicTag
            // correctIndex intentionally stripped until user actually submits an answer
        }))
    }));
}

async function getUserProgress(userId = null) {
    const curriculum = getSanitizedCurriculumForClient();
    if (!userId) {
        return {
            curriculum,
            progress: null,
            certificate: null,
            passThresholdPct: PASS_THRESHOLD_PCT
        };
    }

    await db.initialize();
    const uid = String(userId);
    const attempts = await db.all(
        'SELECT * FROM awareness_quiz_attempts WHERE user_id = ? ORDER BY completed_at DESC LIMIT 100',
        uid
    );
    const cert = await db.get(
        'SELECT * FROM awareness_certificates WHERE user_id = ? ORDER BY issued_at DESC LIMIT 1',
        uid
    );

    const moduleBest = new Map();
    const weakTopics = new Map();

    for (const a of attempts) {
        const prev = moduleBest.get(a.module_slug);
        if (!prev || Number(a.accuracy_pct) > Number(prev.accuracy_pct)) {
            moduleBest.set(a.module_slug, a);
        }
        try {
            const wrongs = JSON.parse(a.wrong_topics_json || '[]');
            for (const wt of wrongs) {
                weakTopics.set(wt, (weakTopics.get(wt) || 0) + 1);
            }
        } catch {}
    }

    const moduleStatuses = CURRICULUM.map((m) => {
        const best = moduleBest.get(m.slug);
        return {
            slug: m.slug,
            title: m.title,
            difficulty: m.difficulty,
            attempted: Boolean(best),
            passed: Boolean(best && best.passed),
            bestAccuracyPct: best ? Number(best.accuracy_pct) : 0,
            completedAt: best ? best.completed_at : null
        };
    });

    const passedCount = moduleStatuses.filter((s) => s.passed).length;
    const totalModules = CURRICULUM.length;
    const overallAccuracyPct = attempts.length > 0
        ? Number((attempts.reduce((acc, a) => acc + Number(a.accuracy_pct || 0), 0) / attempts.length).toFixed(1))
        : 0;

    // Recommend unpassed modules or modules matching user's wrong topics
    const topWeak = [...weakTopics.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t);
    const recommendedModules = moduleStatuses
        .filter((s) => !s.passed)
        .slice(0, 3)
        .map((s) => ({ slug: s.slug, title: s.title, reason: 'Required module not yet passed' }));

    return {
        curriculum,
        passThresholdPct: PASS_THRESHOLD_PCT,
        progress: {
            passedCount,
            totalModules,
            eligibleForCertificate: passedCount === totalModules,
            overallAccuracyPct,
            attemptCount: attempts.length,
            weakTopics: topWeak,
            recommendedModules,
            moduleStatuses
        },
        certificate: cert ? {
            id: cert.id,
            certificateCode: cert.certificate_code,
            holderName: cert.holder_name,
            overallAccuracyPct: cert.overall_accuracy_pct,
            issuedAt: cert.issued_at
        } : null
    };
}

async function submitModuleQuiz(userId, { moduleSlug, answers = {} }, ip = null) {
    const mod = CURRICULUM.find((m) => m.slug === String(moduleSlug || '').trim());
    if (!mod) throw new Error('Unknown awareness training module.');

    const feedback = [];
    const wrongTopics = [];
    let correctCount = 0;

    for (const q of mod.quiz) {
        const submittedIdx = answers[q.id] !== undefined ? Number(answers[q.id]) : -1;
        const isCorrect = submittedIdx === q.correctIndex;
        if (isCorrect) correctCount += 1;
        else wrongTopics.push(q.topicTag);

        feedback.push({
            questionId: q.id,
            submittedIndex: submittedIdx,
            correctIndex: q.correctIndex,
            correct: isCorrect,
            topicTag: q.topicTag,
            explanation: q.explanation
        });
    }

    const total = mod.quiz.length;
    const accuracyPct = Number(((correctCount / total) * 100).toFixed(1));
    const passed = accuracyPct >= PASS_THRESHOLD_PCT;
    const attemptId = `AWA-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    await db.initialize();
    await db.run(
        `INSERT INTO awareness_quiz_attempts (
            id, user_id, module_slug, difficulty, score, total_questions,
            accuracy_pct, passed, wrong_topics_json, answers_json, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        attemptId,
        String(userId),
        mod.slug,
        mod.difficulty,
        correctCount,
        total,
        accuracyPct,
        passed ? 1 : 0,
        JSON.stringify([...new Set(wrongTopics)]),
        JSON.stringify(answers),
        now
    );

    await recordAuditLog({
        userId,
        module: 'AWARENESS_TRAINING',
        action: 'SUBMIT_QUIZ',
        resourceId: attemptId,
        details: { moduleSlug: mod.slug, accuracyPct, passed },
        ip
    });

    const updated = await getUserProgress(userId);
    return {
        attemptId,
        moduleSlug: mod.slug,
        score: correctCount,
        totalQuestions: total,
        accuracyPct,
        passed,
        passThresholdPct: PASS_THRESHOLD_PCT,
        feedback,
        wrongTopics: [...new Set(wrongTopics)],
        progress: updated.progress
    };
}

async function issueCertificateForUser(userId, holderName, ip = null) {
    const state = await getUserProgress(userId);
    if (!state.progress.eligibleForCertificate) {
        const remaining = state.progress.moduleStatuses.filter((m) => !m.passed).map((m) => m.title);
        const err = new Error(`Certificate locked until all ${state.progress.totalModules} core modules are passed (>= ${PASS_THRESHOLD_PCT}%). Remaining: ${remaining.join(', ')}`);
        err.statusCode = 400;
        throw err;
    }

    if (state.certificate) return state.certificate;

    await db.initialize();
    const uid = String(userId);
    const certId = `CERT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const certCode = `BB-SAFE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const safeHolder = String(holderName || 'BorrowBeacon Learner').trim().slice(0, 120);

    const avgBest = Number(
        (state.progress.moduleStatuses.reduce((acc, m) => acc + m.bestAccuracyPct, 0) / state.progress.moduleStatuses.length).toFixed(1)
    );

    await db.run(
        `INSERT INTO awareness_certificates (
            id, user_id, certificate_code, holder_name, modules_completed_json, overall_accuracy_pct, issued_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        certId,
        uid,
        certCode,
        safeHolder,
        JSON.stringify(state.progress.moduleStatuses),
        avgBest,
        now
    );
    await recordAuditLog({ userId: uid, module: 'AWARENESS_TRAINING', action: 'ISSUE_CERTIFICATE', resourceId: certId, details: { certCode, avgBest }, ip });

    return {
        id: certId,
        certificateCode: certCode,
        holderName: safeHolder,
        overallAccuracyPct: avgBest,
        issuedAt: now
    };
}

async function exportCertificatePdf(userId, ip = null) {
    await db.initialize();
    const cert = await db.get('SELECT * FROM awareness_certificates WHERE user_id = ? ORDER BY issued_at DESC LIMIT 1', String(userId));
    if (!cert) {
        const err = new Error('Complete and pass all 6 Scam Awareness modules before downloading a certificate.');
        err.statusCode = 400;
        throw err;
    }
    let mods = [];
    try { mods = JSON.parse(cert.modules_completed_json || '[]'); } catch {}
    const pdfBuffer = await generateReportPdfBuffer('AWARENESS_CERTIFICATE', {
        certificateCode: cert.certificate_code,
        recipientName: cert.holder_name,
        completedCount: mods.length,
        averageScore: cert.overall_accuracy_pct,
        issuedAt: cert.issued_at,
        modules: mods.map((m) => ({
            title: m.title,
            difficulty: m.difficulty,
            scorePct: m.bestAccuracyPct,
            completedAt: m.completedAt
        }))
    });
    await recordAuditLog({ userId, module: 'AWARENESS_TRAINING', action: 'EXPORT_CERTIFICATE_PDF', resourceId: cert.id, ip });
    return { pdfBuffer, certCode: cert.certificate_code };
}

module.exports = {
    PASS_THRESHOLD_PCT,
    CURRICULUM,
    getUserProgress,
    submitModuleQuiz,
    issueCertificateForUser,
    exportCertificatePdf
};

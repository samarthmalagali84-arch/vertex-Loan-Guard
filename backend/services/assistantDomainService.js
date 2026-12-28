/**
 * VERTEX — Loan Safety & Cybercrime Support Assistant Domain Helpers
 *
 * Keeps the assistant strictly scoped to digital lending safety, lender verification,
 * loan offers / KFS, abusive recovery, privacy misuse, repayment issues, and cyber-fraud support.
 */

const db = require('../database/database');
const { querySachetAlerts } = require('./threatIntelService');

const GENERIC_QUERY_WORDS = new Set([
    'a', 'an', 'and', 'any', 'app', 'approved', 'apr', 'are', 'bad', 'bank', 'borrow',
    'borrowing', 'can', 'cash', 'check', 'cibil', 'company', 'contacts', 'credit',
    'cybercrime', 'details', 'digital', 'dla', 'emi', 'emis', 'fake', 'fast', 'fee',
    'fees', 'finance', 'fir', 'genuine', 'good', 'gro', 'harassment', 'help', 'how',
    'info', 'information', 'instant', 'is', 'it', 'kfs', 'kyc', 'legal', 'legit',
    'lender', 'lending', 'link', 'loan', 'loans', 'lookup', 'lsp', 'money', 'month',
    'my', 'nbfc', 'new', 'noc', 'offer', 'offers', 'ombudsman', 'online', 'otp', 'our',
    'package', 'pay', 'photos', 'please', 'police', 'quick', 'rbi', 'real', 'recovery',
    'registered', 'repay', 'repayment', 'sachet', 'safe', 'safety', 'scam', 'some',
    'store', 'tell', 'that', 'the', 'their', 'these', 'this', 'those', 'trusted',
    'unknown', 'upi', 'url', 'utr', 'verify', 'what', 'which', 'who', 'why', 'with',
    'you', 'your'
]);

const INDIC_TRANSLITERATED_BRANDS = [
    { pattern: /(?:ಕ್ರೆಡಿಟ್\s*ಬೀ|क्रेडिट\s*बी|క్రెడిట్\s*బీ|கிரெடிட்பீ|ക്രെഡിറ്റ്ബീ)/i, canonical: 'KreditBee' },
    { pattern: /(?:ಕ್ರೇಜಿಬೀ|क्रेज़ीबी)/i, canonical: 'Krazybee' },
    { pattern: /(?:ನವಿ|नवी|నవి|நவி|നവി)/i, canonical: 'Navi' },
    { pattern: /(?:ಫೈಬ್|फाइब|ఫైబ్|ஃபைப்|ഫൈബ്)/i, canonical: 'Fibe' },
    { pattern: /(?:ಕಿಶ್ತ್|किश्त|కిష్ట్|கிஷ்த்|കിഷ്ത്)/i, canonical: 'Kissht' },
    { pattern: /(?:ಬ್ರಾಂಚ್|ब्रांच|బ్రాంచ్|பிரான்ச்|ബ്രാഞ്ച്)/i, canonical: 'Branch' },
    { pattern: /(?:ಟ್ರೂ\s*ಬ್ಯಾಲೆನ್ಸ್|ट्रू\s*बैलेंस|ట్రూ\s*బ్యాలెన్స్|ட்ரூ\s*பேலன்ஸ்|ട്രൂ\s*ബാലൻസ്)/i, canonical: 'True Balance' },
    { pattern: /(?:ಮನಿ\s*ವ್ಯೂ|मनी\s*व्यू|మనీ\s*వ్యూ|மனி\s*வியூ|മണി\s*വ്യൂ)/i, canonical: 'MoneyView' },
    { pattern: /(?:ಫಟಕ್\s*ಪೇ|फटक\s*पे|ఫటక్\s*పే)/i, canonical: 'FatakPay' },
    { pattern: /(?:ಎಂ\s*ಪಾಕೆಟ್|एम\s*पॉकेट|ఎంపాకెట్)/i, canonical: 'mPokket' },
    { pattern: /(?:ಸ್ಲೈಸ್|स्लाइस|స్లైస్)/i, canonical: 'slice' },
    { pattern: /(?:ಕ್ಯಾಶ್\s*ಇ|कैशई|క్యాష్\s*ఈ)/i, canonical: 'CASHe' },
    { pattern: /(?:ಲೋನ್\s*ಫ್ರಂಟ್|लोन\s*फ्रंट)/i, canonical: 'LoanFront' },
    { pattern: /(?:ಪಾಕೆಟ್ಲಿ|पॉकेटली)/i, canonical: 'Pocketly' },
    { pattern: /(?:ಲೇಜಿ\s*ಪೇ|लेज़ी\s*पे)/i, canonical: 'LazyPay' }
];

const INDIC_LOAN_SAFETY_KEYWORDS = [
    // Kannada
    'ಲೋನ್', 'ಸಾಲ', 'ಬಡ್ಡಿ', 'ಆಪ್', 'ಸುರಕ್ಷಿತ', 'ನಂಬಿಕ', 'ಮೋಸ', 'ವಂಚನೆ', 'ನಕಲಿ', 'ಕಿರುಕುಳ',
    'ಬೆದರಿಕೆ', 'ವಸೂಲಿ', 'ಏಜೆಂಟ್', 'ಕಾಂಟ್ಯಾಕ್ಟ್', 'ಫೋಟೋ', 'ಶುಲ್ಕ', 'ದೂರು', 'ಸೈಬರ್', 'ಬ್ಯಾಂಕ್',
    'ಕಂತು', 'ಇಎಂಐ', 'ಹಣ', 'ರುಪಾಯಿ', 'ಆರ್‌ಬಿಐ', 'ಆರ್ಬಿಐ', 'ಸಚೇತ್', 'ಒಂಬುಡ್ಸ್', 'ಕ್ರೆಡಿಟ್', 'ಸಿಬಿಲ್',
    // Hindi & Marathi
    'लोन', 'कर्ज', 'कर्ज़', 'ऋण', 'ब्याज', 'व्याज', 'ऐप', 'अ‍ॅप', 'एप', 'सुरक्षित', 'फर्जी', 'नकली',
    'धोखा', 'फ्रॉड', 'ठगी', 'धमकी', 'उत्पीड़न', 'छळ', 'रिकवरी', 'वसूली', 'एजेंट', 'कॉन्टैक्ट',
    'फोटो', 'फ़ोटो', 'शुल्क', 'फीस', 'शिकायत', 'तक्रार', 'साइबर', 'बैंक', 'किस्त', 'ईएमआई',
    'पैसा', 'पैसे', 'रुपये', 'आरबीआई', 'क्रेडिट', 'सिबिल',
    // Telugu
    'లోన్', 'రుణం', 'వడ్డీ', 'యాప్', 'సురక్షిత', 'మోసం', 'నకిలీ', 'వేధింపు', 'బెదిరింపు', 'రికవరీ',
    'వసూలు', 'ఏజెంట్', 'కాంటాక్ట్', 'ఫోటో', 'ఫీజు', 'ఫిర్యాదు', 'సైబర్', 'బ్యాంకు', 'వాయిదా', 'ఈఎంఐ', 'ఆర్బీఐ',
    // Tamil
    'கடன்', 'லோன்', 'வட்டி', 'செயலி', 'ஆப்', 'பாதுகாப்ப', 'மோசடி', 'போலி', 'மிரட்டல்', 'தொல்லை',
    'வசூல்', 'ஏஜென்ட்', 'தொடர்பு', 'புகைப்படம்', 'கட்டணம்', 'புகார்', 'சைபர்', 'வங்கி', 'தவணை', 'ஆர்பிஐ',
    // Malayalam
    'ലോൺ', 'വായ്പ', 'പലിശ', 'ആപ്പ്', 'സുരക്ഷിത', 'തട്ടിപ്പ്', 'വ്യാജ', 'ഭീഷണി', 'പീഡനം', 'റിക്കവറി',
    'ഏജന്റ്', 'കോൺടാക്റ്റ്', 'ഫോട്ടോ', 'ഫീസ്', 'പരാതി', 'സൈബർ', 'ബാങ്ക്', 'ഇഎംഐ', 'ആർബിஐ',
    // Romanized Indian regional lending terms
    'saala', 'badige', 'baddi', 'vanchane', 'kirukula', 'bedarike', 'duru',
    'karz', 'byaj', 'rikavari', 'vasuli', 'dhamki', 'shikayat', 'takrar'
].join('|');

const IN_SCOPE_REGEX = new RegExp([
    '\\b(?:loan|loans|lender|lenders|lending|borrow|borrower|borrowing|nbfc|dla|lsp|emi|repay|repaying|repayment|overdue|default|restructur\\w*|moratorium|foreclos\\w*|settlement|cibil|credit\\s+score|credit\\s+bureau|disburs\\w*|upfront\\s+fee|advance\\s+fee|processing\\s+fee|security\\s+deposit|cooling[-\\s]*off|look[-\\s]*up|kfs|key\\s+fact\\s+statement|apr|interest\\s+rate|noc|closure\\s+certificate)\\b',
    '\\b(?:rbi|sachet|ombudsman|rb-ios|vidyalakshmi|vidya\\s+lakshmi|gro|grievance\\s+redressal)\\b',
    '\\b(?:recovery\\s+agents?|collectors?|debt\\s+collect\\w*|calling\\s+hours|08:00|19:00|after\\s+7|harass\\w*|blackmail\\w*|extort\\w*|morph\\w*|contact\\s*list|phone\\s*book|my\\s+contacts|contacts\\s+access|photo\\s+misuse|gallery\\s+access|shaming|fake\\s+police|fake\\s+notice|legal\\s+notice|arrest\\s+warrant)\\b',
    '\\b(?:threaten\\w*|abusing|abusive)\\b[^.!?\n]{0,60}\\b(?:contacts|family|parents|friends|employer|photos|pay|repay|money|agent|collector|loan|app)\\b',
    '\\b(?:loan\\s+scam|loan\\s+fraud|fake\\s+loan|predatory|cyber\\s*crime|cyber\\s*fraud|cyber\\s+police|1930|cybercrime\\.gov|sachet\\.rbi|cms\\.rbi|utr|apk\\s+loan|loan\\s+app|loan\\s+offer)\\b',
    'play\\.google\\.com\\/store\\/apps',
    '\\bcom\\.[a-z0-9_]+\\.[a-z0-9_.]+\\b',
    '\\b(kreditbee|krazybee|navi|pocketly|branch|kissht|moneyview|lazypay|smartcoin|paysense|fatakpay|true\\s*balance|mpokket|cashe|fibe|ring|dhani|stucred|fastcash7days|loanfront)\\b',
    INDIC_LOAN_SAFETY_KEYWORDS,
    ...INDIC_TRANSLITERATED_BRANDS.map(b => b.pattern.source)
].join('|'), 'i');

const EXPLICIT_OFF_TOPIC_REGEX = new RegExp([
    '\\b(?:python|javascript|typescript|java\\b|c\\+\\+|golang|rust\\b|html|css|react|angular|vue|sql\\s+query|algorithm|binary\\s+search|inheritance|polymorphism|recursion|leetcode|compile|syntax\\s+error|flexbox)\\b',
    '\\b(?:capital\\s+of|president\\s+of|prime\\s+minister|population\\s+of|history\\s+of|geography|continent|solar\\s+system|quantum|relativity|photosynthesis|periodic\\s+table|calculus|derivative|integral|trigonometry|factorial|quadratic)\\b',
    '\\b(?:recipe|cook|pasta|biryani|weather|forecast|cricket|football|world\\s+cup|ipl\\b|movie|song|lyrics|poem|essay|novel|translate\\s+this|horoscope|workout|diet\\s+plan)\\b'
].join('|'), 'i');

const MATH_EXPRESSION_REGEX = /^\s*(?:what\s+is\s+|calculate\s+|solve\s+)?\d+(?:\.\d+)?\s*[\+\-\*\/×÷\^]\s*\d+(?:\.\d+)?\s*\??\s*$/i;

const LEGITIMACY_QUESTION_REGEX = /\b(?:safe|legit|legitimate|genuine|real|fake|scam|trust|trusted|approved|registered|verified|authentic|check|verify|lookup|recommend)\b|ಸುರಕ್ಷಿತ|ನಿಜ|ನಕಲಿ|ಮೋಸ|ವಂಚನೆ|सुरक्षित|असली|नकली|फर्जी|ధోఖా|సురక్షిత|నకిలీ|మోసం|பாதுகாப்ப|போலி|மோசடி|സുരക്ഷിത|വ്യാജ|തട്ടിപ്പ്/i;

function isLoanSafetyFollowUp(userPrompt, conversationHistory = []) {
    if (!Array.isArray(conversationHistory) || conversationHistory.length === 0) {
        return false;
    }
    const hadLoanContext = conversationHistory.some((turn) => {
        const txt = String(turn?.content || turn?.text || '');
        return IN_SCOPE_REGEX.test(txt) && !/only helps with loan safety/i.test(txt);
    });
    if (!hadLoanContext) return false;
    const trimmed = String(userPrompt || '').trim();
    if (trimmed.length <= 90 && !EXPLICIT_OFF_TOPIC_REGEX.test(trimmed) && !MATH_EXPRESSION_REGEX.test(trimmed)) {
        return true;
    }
    return /\b(?:they|them|their|this|that|it|next|step|portal|complaint|grievance|same|hindi|kannada|marathi|telugu|tamil|malayalam)\b/i.test(trimmed)
        && !EXPLICIT_OFF_TOPIC_REGEX.test(trimmed)
        && !MATH_EXPRESSION_REGEX.test(trimmed);
}

/**
 * Classifies whether a user query is within VERTEX's loan safety & cybercrime domain
 * and determines the most specific sub-intent for retrieval and prompt framing.
 */
function classifyAssistantIntent(userPrompt, conversationHistory = []) {
    const text = String(userPrompt || '').trim();
    if (!text) return 'OUT_OF_SCOPE';

    const hasLoanSignal = IN_SCOPE_REGEX.test(text);
    const hasOffTopicSignal = EXPLICIT_OFF_TOPIC_REGEX.test(text) || MATH_EXPRESSION_REGEX.test(text);

    if (hasOffTopicSignal && !hasLoanSignal) {
        return 'OUT_OF_SCOPE';
    }

    if (!hasLoanSignal && !isLoanSafetyFollowUp(text, conversationHistory)) {
        return 'OUT_OF_SCOPE';
    }

    if (/\b(?:harass\w*|threat\w*|abus\w*|call(?:ing)?\s+(?:late|night|early|after\s+7|hours)|08:00|19:00|recovery\s+agents?|collectors?|shame|shaming|defam\w*|fake\s+police|arrest|legal\s+notice)\b|ಕಿರುಕುಳ|ಬೆದರಿಕೆ|ವಸೂಲಿ|धमकी|उत्पीड़न|वसूली|छळ|వేధింపు|బెదిరింపు|மிரட்டல்|தொல்லை|ഭീഷണി|പീഡനം/i.test(text)) {
        if (/\b(?:contact|contacts|phone\s*book|family|parents|friends|employer|colleagues|photo|photos|image|morph|gallery|sms|call\s+logs|permission)\b|ಕಾಂಟ್ಯಾಕ್ಟ್|ಫೋಟೋ|कॉन्टैक्ट|फोटो|కాంటాక్ట్|ఫోటో|தொடர்பு|புகைப்படம்|കോൺടാക്റ്റ്|ഫോട്ടോ/i.test(text)) {
            return 'PRIVACY_MISUSE';
        }
        return 'RECOVERY_HARASSMENT';
    }

    if (/\b(?:contact\s*list|contacts\s+access|phone\s*book|photo|photos|gallery|morph\w*|blackmail|extort\w*|permissions?|accessing\s+(?:my|the)\s+(?:contacts|sms|photos|call))\b|ಕಾಂಟ್ಯಾಕ್ಟ್|ಫೋಟೋ|कॉन्टैक्ट|फोटो|కాంటాక్ట్|ఫోటో|தொடர்பு|புகைப்படம்|കോൺടാക്റ്റ്|ഫോട്ടോ/i.test(text)) {
        return 'PRIVACY_MISUSE';
    }

    if (/\b(?:upfront|advance|processing\s+fee|security\s+deposit|file\s+charge|insurance\s+fee|gst\s+charge|release\s+charge|pay\s+first|before\s+(?:disbursal|loan))\b|ಮುಂಗಡ\s*ಶುಲ್ಕ|अग्रिम\s*शुल्क|आगाऊ\s*फी|ముందస్తు\s*ఫీజు|முன்பணம்|മുൻകൂർ\s*ഫീസ്/i.test(text)) {
        return 'SCAM_OR_UPFRONT_FEE';
    }

    if (/\b(?:struggl\w+|difficult\w*|unable\s+to\s+(?:pay|repay)|cannot\s+(?:pay|repay)|can't\s+(?:pay|repay)|miss(?:ed|ing)?\s+emi|overdue|default\w*|restructur\w*|settlement|moratorium|repay(?:ment)?\s+(?:problem|issue|trouble|help))\b|ಮರುಪಾವತಿ|ಕಂತು|ईएमआई|किस्त|వాయిదా|தவணை|തിരിച്ചടവ്/i.test(text)) {
        return 'REPAYMENT_DIFFICULTY';
    }

    if (/\b(?:complain\w*|grievance|ombudsman|rb-ios|sachet|1930|cybercrime|fir\b|report|escalat\w*|gro\b|where\s+to\s+report)\b|ದೂರು|ಸೈಬರ್|शिकायत|तक्रार|ఫిర్యాదు|புகார்|പരാതി/i.test(text) && !LEGITIMACY_QUESTION_REGEX.test(text)) {
        return 'COMPLAINT_ESCALATION';
    }

    if (LEGITIMACY_QUESTION_REGEX.test(text) || /play\.google\.com\/store\/apps/i.test(text) || /\bcom\.[a-z0-9_]+\.[a-z0-9_.]+\b/i.test(text)) {
        return 'APP_LEGITIMACY';
    }

    if (/\b(?:kfs|key\s+fact|apr|cooling[- ]?off|look[- ]?up|offer|terms|interest\s+rate|student\s+loan|education\s+loan)\b/i.test(text)) {
        return 'OFFER_KFS_CHECK';
    }

    return 'GENERAL_LOAN_SAFETY';
}

const OUT_OF_SCOPE_REPLIES = {
    'en-IN': {
        reply: `BorrowBeacon AI (BB-AI) only handles **loan safety and related cybercrime support**—it is not a general AI assistant for coding, math, or general trivia.\n\nPlease ask a question about a **loan app, loan offer or Key Fact Statement (KFS), suspicious lender, upfront fee demand, abusive recovery agents, contact/photo privacy misuse, repayment difficulties, or where to file a complaint/cyber-fraud report**.`,
        suggestions: [
            'Is KreditBee safe? Which lender backs it?',
            'An app is threatening to call my contacts',
            'They asked for an upfront fee before disbursal',
            'I am having trouble repaying my EMI'
        ]
    },
    'hi-IN': {
        reply: `BorrowBeacon AI (BB-AI) केवल **लोन सुरक्षा और उससे जुड़े साइबर धोखाधड़ी सहायता** के लिए है—यह गणित, कोडिंग या सामान्य ज्ञान के लिए सामान्य AI नहीं है।\n\nकृपया किसी **लोन ऐप, लोन ऑफर / Key Fact Statement (KFS), संदिग्ध ऋणदाता, अग्रिम शुल्क की मांग, रिकवरी उत्पीड़न, कॉन्टैक्ट्स/फोटो के दुरुपयोग, ईएमआई चुकाने की कठिनाई, या शिकायत दर्ज करने** से जुड़ा प्रश्न पूछें।`,
        suggestions: [
            'क्या यह लोन ऐप सुरक्षित है?',
            'रिकवरी एजेंट मेरे कॉन्टैक्ट्स को कॉल करने की धमकी दे रहा है',
            'लोन से पहले प्रोसेसिंग फीस मांगी जा रही है'
        ]
    },
    'kn-IN': {
        reply: `BorrowBeacon AI (BB-AI) ಕೇವಲ **ಸಾಲದ ಸುರಕ್ಷತೆ ಮತ್ತು ಸಂಬಂಧಿತ ಸೈಬರ್ ವಂಚನೆ ಸಹಾಯಕ್ಕಾಗಿ ಮಾತ್ರ**—ಇದು ಗಣಿತ, ಕೋಡಿಂಗ್ ಅಥವಾ ಸಾಮಾನ್ಯ ಜ್ಞಾನದ ಸಾಮಾನ್ಯ AI ಅಲ್ಲ.\n\nದಯವಿಟ್ಟು **ಲೋನ್ ಆಪ್, ಸಾಲದ ಆಫರ್ / KFS, ಅನುಮಾನಾಸ್ಪದ ಸಾಲದಾತ, ಮುಂಗಡ ಶುಲ್ಕದ ಬೇಡಿಕೆ, ವಸೂಲಾತಿ ಕಿರುಕುಳ, ಕಾಂಟ್ಯಾಕ್ಟ್/ಫೋಟೋ ದುರ್ಬಳಕೆ, ಮರುಪಾವತಿ ತೊಂದರೆ, ಅಥವಾ ದೂರು ದಾಖಲಿಸುವ ಕುರಿತು** ಪ್ರಶ್ನೆ ಕೇಳಿ.`,
        suggestions: [
            'ಈ ಲೋನ್ ಆಪ್ ಸುರಕ್ಷಿತವೇ?',
            'ಏಜೆಂಟ್ ನನ್ನ ಕಾಂಟ್ಯಾಕ್ಟ್‌ಗಳಿಗೆ ಕರೆ ಮಾಡುವುದಾಗಿ ಬೆದರಿಕೆ ಹಾಕುತ್ತಿದ್ದಾರೆ',
            'ಸಾಲದ ಮೊದಲು ಮುಂಗಡ ಶುಲ್ಕ ಕೇಳುತ್ತಿದ್ದಾರೆ'
        ]
    },
    'mr-IN': {
        reply: `BorrowBeacon AI (BB-AI) फक्त **कर्ज सुरक्षा आणि संबंधित सायबर फसवणूक मदतीसाठी** आहे—हे गणित, कोडिंग किंवा सामान्य ज्ञानासाठी सामान्य AI नाही.\n\nकृपया **लोन अ‍ॅप, कर्ज ऑफर / KFS, संशयास्पद सावकार, आगाऊ शुल्काची मागणी, वसुली छळ, कॉन्टॅक्ट्स/फोटोचा गैरवापर, परतफेड अडचण, किंवा तक्रार नोंदणी** याबद्दल प्रश्न विचारा.`,
        suggestions: [
            'हे लोन अ‍ॅप सुरक्षित आहे का?',
            'रिकव्हरी एजंट माझ्या कॉन्टॅक्ट्सना कॉल करण्याची धमकी देत आहे',
            'कर्जापूर्वी आगाऊ फी मागितली जात आहे'
        ]
    },
    'te-IN': {
        reply: `BorrowBeacon AI (BB-AI) కేవలం **లోన్ భద్రత మరియు సంబంధిత సైబర్ మోసాల సహాయం కోసం మాత్రమే**—ఇది గణితం, కోడింగ్ లేదా సాధారణ జ్ఞానం కోసం సాధారణ AI కాదు.\n\nదయచేసి **లోన్ యాప్, లోన్ ఆఫర్ / KFS, అనుమానాస్పద రుణదాత, ముందస్తు ఫీజు డిమాండ్, రికవరీ వేధింపులు, కాంటాక్ట్స్/ఫోటో దుర్వినియోగం, EMI చెల్లింపు ఇబ్బందులు, లేదా ఫిర్యాదు వివరాల** గురించి ప్రశ్న అడగండి.`,
        suggestions: [
            'ఈ లోన్ యాప్ సురక్షితమేనా?',
            'రికవరీ ఏజెంట్ నా కాంటాక్ట్స్‌కు కాల్ చేస్తామని బెదిరిస్తున్నాడు',
            'లోన్ ఇవ్వకముందే ముందస్తు ఫీజు అడుగుతున్నారు'
        ]
    },
    'ta-IN': {
        reply: `BorrowBeacon AI (BB-AI) **கடன் பாதுகாப்பு மற்றும் தொடர்புடைய சைபர் மோசடி உதவிக்காக மட்டுமே**—கணிதம், கோடிங் அல்லது பொது அறிவுக்கான பொது AI அல்ல.\n\nதயவுசெய்து **கடன் செயலி, கடன் சலுகை / KFS, சந்தேகத்திற்குரிய கடன் வழங்குநர், முன்பணக் கட்டணக் கோரிக்கை, வசூல் தொல்லை, தொடர்புகள்/புகைப்பட தவறான பயன்பாடு, தவணை செலுத்தும் சிரமம், அல்லது புகார் அளிப்பது** குறித்து கேளுங்கள்.`,
        suggestions: [
            'இந்த கடன் செயலி பாதுகாப்பானதா?',
            'வசூல் முகவர் என் தொடர்புகளுக்கு அழைப்பதாக மிரட்டுகிறார்',
            'கடன் வழங்கும் முன் முன்பணம் கேட்கிறார்கள்'
        ]
    },
    'ml-IN': {
        reply: `BorrowBeacon AI (BB-AI) **വായ്പാ സുരക്ഷയ്ക്കും ബന്ധപ്പെട്ട സൈബർ തട്ടിപ്പ് സഹായത്തിനും മാത്രമുള്ളതാണ്**—ഇത് ഗണിതം, കോഡിംഗ്, പൊതുവിജ്ഞാനം എന്നിവയ്ക്കുള്ള പൊതു AI അല്ല.\n\nദയവായി ഒരു **ലോൺ ആപ്പ്, വായ്പാ ഓഫർ / KFS, സംശയാസ്പദമായ വായ്പാ ദാതാവ്, മുൻകൂർ ഫീസ് ആവശ്യം, റിക്കവറി പീഡനം, കോൺടാക്റ്റുകൾ/ഫോട്ടോ ദുരുപയോഗം, തിരിച്ചടവ് ബുദ്ധിമുട്ട്, അല്ലെങ്കിൽ പരാതി നൽകൽ** എന്നിവയെക്കുറിച്ച് ചോദിക്കുക.`,
        suggestions: [
            'ഈ ലോൺ ആപ്പ് സുരക്ഷിതമാണോ?',
            'എന്റെ കോൺടാക്റ്റുകളിലേക്ക് വിളിക്കുമെന്ന് ഏജന്റ് ഭീഷണിപ്പെടുത്തുന്നു',
            'വായ്പയ്ക്ക് മുമ്പ് മുൻകൂർ ഫീസ് ആവശ്യപ്പെടുന്നു'
        ]
    }
};

function buildOutOfScopeResponse(langCode = 'en-IN') {
    const localized = OUT_OF_SCOPE_REPLIES[langCode] || OUT_OF_SCOPE_REPLIES['en-IN'];
    return {
        reply: localized.reply,
        suggestions: localized.suggestions
    };
}

/**
 * Extracts a candidate app package ID, Play Store app ID, or named app/lender token
 * without falsely treating pronouns like "this" or "that" as a company name.
 */
function extractEntityIdentifier(userMessage) {
    const text = String(userMessage || '').trim();
    if (!text) return { packageName: null, queryTerm: null };

    // 1. Play Store URL (?id=com.example.app)
    const playUrlMatch = text.match(/play\.google\.com\/store\/apps\/details\?[^\s]*\bid=([a-zA-Z0-9._]+)/i);
    if (playUrlMatch && playUrlMatch[1]) {
        return { packageName: playUrlMatch[1].trim(), queryTerm: playUrlMatch[1].trim() };
    }

    // 2. Reverse-DNS Android package name (e.g. com.kreditbee.android)
    const packageMatch = text.match(/\b(com\.[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+|[a-zA-Z][a-zA-Z0-9_]*\.(?:co|in|app|fin|loan)\.[a-zA-Z0-9_.]+)\b/);
    if (packageMatch && packageMatch[1]) {
        return { packageName: packageMatch[1].trim(), queryTerm: packageMatch[1].trim() };
    }

    // 3. Explicit multi-word or single-word app/lender mention in verification phrasing
    const patterns = [
        /(?:is|check|verify|audit|lookup|about|regarding)\s+(?:the\s+)?["']?([a-zA-Z0-9][a-zA-Z0-9._-]*(?:\s+[a-zA-Z0-9._-]+){0,2})["']?\s+(?:loan\s+app|app|lender|nbfc|company|safe|genuine|legit|legitimate|registered|approved|fake|real|rbi)/i,
        /^(?:what\s+about|how\s+about|check|verify|audit)\s+["']?([a-zA-Z0-9][a-zA-Z0-9._-]*(?:\s+[a-zA-Z0-9._-]+){0,1})["']?\s*\??$/i,
        /(?:from|by|via|called|named)\s+["']?([A-Za-z][A-Za-z0-9._-]*(?:\s+[A-Za-z0-9._-]+){0,2})["']?(?=\s+(?:app|loan|lender|is|safe|asking|threatening|called)|[.,?!]|$)/i,
        /\(([A-Za-z0-9._-]{3,40})\)/
    ];

    for (const pat of patterns) {
        const m = text.match(pat);
        if (m && m[1]) {
            const words = m[1].trim().split(/\s+/).filter(w => !GENERIC_QUERY_WORDS.has(w.toLowerCase()));
            const cleaned = words.join(' ').trim();
            if (cleaned.length >= 3) {
                return { packageName: null, queryTerm: cleaned };
            }
        }
    }

    // 4. Direct standalone known/proper brand token (English + Indic transliterations)
    const directKnown = text.match(/\b(KreditBee|Krazybee|Navi|Pocketly|MoneyView|LazyPay|Branch|SmartCoin|Kissht|PaySense|FatakPay|True\s*Balance|mPokket|CASHe|Fibe|Ring|Dhani|StuCred|FastCash7Days|LoanFront)\b/i);
    if (directKnown && directKnown[1]) {
        return { packageName: null, queryTerm: directKnown[1].trim() };
    }

    for (const entry of INDIC_TRANSLITERATED_BRANDS) {
        if (entry.pattern.test(text)) {
            return { packageName: null, queryTerm: entry.canonical };
        }
    }

    // 5. Fallback: mixed-case proper brand names (ignore short all-caps acronyms like EMI/PM/OTP)
    const tokens = text.split(/\s+/);
    for (let i = 1; i < tokens.length; i++) {
        const clean = tokens[i].replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
        if (/^[A-Z][a-z][a-zA-Z0-9]{1,}$/.test(clean) && !GENERIC_QUERY_WORDS.has(clean.toLowerCase())) {
            return { packageName: null, queryTerm: clean };
        }
    }

    return { packageName: null, queryTerm: null };
}

/**
 * Inspects canonical RBI DLA, RBI NBFC/Bank lenders, seeded apps, and RBI Sachet notices
 * without overstating registry matches as safety guarantees.
 */
async function inspectLenderOrAppInRegistry(userMessage) {
    const text = String(userMessage || '').trim();
    const isLegitimacyQuestion = LEGITIMACY_QUESTION_REGEX.test(text)
        || /play\.google\.com\/store\/apps/i.test(text)
        || /\bcom\.[a-z0-9_]+\.[a-z0-9_.]+\b/i.test(text);

    const { packageName, queryTerm } = extractEntityIdentifier(text);

    const checkedSources = [
        'BorrowBeacon RBI Digital Lending Apps (DLA) Directory',
        'BorrowBeacon RBI Regulated Entities (NBFC / Bank) Master List',
        'RBI Sachet Public Caution Notices'
    ];
    const notChecked = [
        'Live Android APK signature and runtime device permissions on your phone',
        'Your individual loan offer, Key Fact Statement (KFS), processing fee deductions, and APR',
        'Unreported recent complaints or lookalike impersonator apps outside official app stores'
    ];

    if (!queryTerm && !packageName) {
        if (!isLegitimacyQuestion) return null;
        return {
            tool: 'authoritative_registry_lookup',
            isLegitimacyQuestion: true,
            missingIdentifier: true,
            queryTerm: null,
            packageName: null,
            checkedSources,
            notChecked,
            dlaMatches: [],
            lenderMatches: [],
            loanAppMatches: [],
            sachetAlerts: [],
            associatedLenders: [],
            isRegistered: false,
            hasNegativeAlert: false,
            needsMoreDetails: true
        };
    }

    const searchTerm = packageName || queryTerm;

    try {
        const rawDlaRows = await db.prepare(`
            SELECT app_name, package_name, lender_name, entity_type, owner_lsp_name, store_url,
                   grievance_officer, grievance_email, grievance_phone
            FROM rbi_dla_directory
            WHERE LOWER(app_name) LIKE LOWER(?)
               OR LOWER(package_name) LIKE LOWER(?)
               OR LOWER(lender_name) LIKE LOWER(?)
            ORDER BY CASE WHEN package_name IS NOT NULL AND package_name != '' THEN 0 ELSE 1 END, id ASC
            LIMIT 40
        `).all(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);

        // Deduplicate multiple store URLs per (lender_name, app_name) while preserving canonical package_name
        const dlaByLender = new Map();
        for (const row of rawDlaRows) {
            const key = `${(row.app_name || '').toLowerCase()}::${(row.lender_name || '').toLowerCase()}`;
            const existing = dlaByLender.get(key);
            if (!existing) {
                dlaByLender.set(key, row);
            } else if (!existing.package_name && row.package_name) {
                dlaByLender.set(key, row);
            }
        }
        const dlaRows = Array.from(dlaByLender.values()).slice(0, 15);

        const isDemoQuery = /demo/i.test(searchTerm);
        const lenderRows = await db.prepare(`
            SELECT id, name, company_name, type, rbi_status, registration_number,
                   grievance_email, grievance_phone, official_website
            FROM lenders
            WHERE (LOWER(name) LIKE LOWER(?) OR LOWER(company_name) LIKE LOWER(?))
              ${isDemoQuery ? '' : "AND LOWER(name) NOT LIKE '%demo%'"}
            LIMIT 8
        `).all(`%${searchTerm}%`, `%${searchTerm}%`);

        const loanAppRows = await db.prepare(`
            SELECT la.app_name, la.package_name, la.developer, la.app_store_url, la.claimed_lender,
                   l.name AS linked_lender_name, l.registration_number AS linked_lender_registration, l.rbi_status AS linked_lender_status
            FROM loan_apps la
            LEFT JOIN lenders l ON la.verified_lender_id = l.id
            WHERE (LOWER(la.app_name) LIKE LOWER(?)
               OR LOWER(la.package_name) LIKE LOWER(?)
               OR LOWER(la.developer) LIKE LOWER(?))
              ${isDemoQuery ? '' : "AND LOWER(la.app_name) NOT LIKE '%demo%' AND LOWER(COALESCE(la.package_name, '')) NOT LIKE '%.demo%'"}
            LIMIT 5
        `).all(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);

        // Also look up parent lenders behind matched DLA apps so we identify who actually backs the app
        const associatedLenderNames = Array.from(new Set([
            ...dlaRows.map(d => d.lender_name).filter(Boolean),
            ...lenderRows.map(l => l.company_name || l.name).filter(Boolean),
            ...loanAppRows.map(a => a.linked_lender_name).filter(Boolean)
        ]));

        const enrichedLenders = [...lenderRows];
        for (const lenderName of associatedLenderNames.slice(0, 6)) {
            if (!enrichedLenders.some(l => (l.name || '').toLowerCase() === lenderName.toLowerCase())) {
                const parentRow = await db.prepare(`
                    SELECT id, name, company_name, type, rbi_status, registration_number,
                           grievance_email, grievance_phone, official_website
                    FROM lenders
                    WHERE LOWER(name) LIKE LOWER(?) OR LOWER(company_name) LIKE LOWER(?)
                    LIMIT 2
                `).all(`%${lenderName}%`, `%${lenderName}%`);
                enrichedLenders.push(...parentRow);
            }
        }

        const resolvedPackage =
            packageName
            || (dlaRows.find(d => d.package_name)?.package_name)
            || (loanAppRows.find(a => a.package_name)?.package_name)
            || null;

        const sachet = querySachetAlerts({
            packageName: resolvedPackage || undefined,
            appName: searchTerm
        });
        const sachetMatches = [];
        if (sachet && (sachet.exactMatch || sachet.nameLeadMatch) && sachet.evidence?.length) {
            sachetMatches.push({
                exactMatch: Boolean(sachet.exactMatch),
                nameLeadMatch: Boolean(sachet.nameLeadMatch),
                verificationStatus: sachet.verificationStatus,
                recordId: sachet.recordId,
                evidence: sachet.evidence,
                limitations: sachet.limitations || []
            });
        }

        const isFound = dlaRows.length > 0 || enrichedLenders.length > 0 || loanAppRows.length > 0;
        if (!isFound && !isLegitimacyQuestion && sachetMatches.length === 0) {
            return null;
        }

        return {
            tool: 'authoritative_registry_lookup',
            isLegitimacyQuestion,
            missingIdentifier: false,
            queryTerm: searchTerm,
            packageName: resolvedPackage,
            checkedSources,
            notChecked,
            dlaMatches: dlaRows,
            lenderMatches: enrichedLenders,
            loanAppMatches: loanAppRows,
            sachetAlerts: sachetMatches,
            associatedLenders: associatedLenderNames,
            isRegistered: isFound,
            hasNegativeAlert: sachetMatches.some(a => a.exactMatch),
            hasSachetLead: sachetMatches.some(a => a.nameLeadMatch),
            needsMoreDetails: !isFound || (!resolvedPackage && dlaRows.length === 0)
        };
    } catch (e) {
        console.warn('[CHAT TOOL] Registry lookup failed:', e.message);
        return null;
    }
}

/**
 * Filters retrieved RAG matches by domain relevance so unrelated regulatory documents
 * (e.g. Student Loan rules on an instant personal loan harassment question) are never cited.
 */
function filterRelevantRagMatches(userPrompt, intent, ragResult) {
    if (!ragResult || !ragResult.hasEvidence || !Array.isArray(ragResult.matches)) {
        return { hasEvidence: false, matches: [] };
    }

    const lowerPrompt = String(userPrompt || '').toLowerCase();
    const isStudentQuery = /\b(?:student|education|college|tuition|vidyalakshmi|moratorium|scholarship|university|study\s+loan|hostel)\b/i.test(lowerPrompt);

    const filtered = ragResult.matches.filter((match) => {
        const src = String(match.sourcePath || '').toLowerCase();
        const title = String(match.title || '').toLowerCase();
        const section = String(match.section || '').toLowerCase();
        const content = String(match.content || '').toLowerCase();

        // Never cite Student Education Loan document unless query actually concerns student/education loans
        if ((src.includes('student_loan') || title.includes('student education loan')) && !isStudentQuery) {
            return false;
        }

        // For pure privacy misuse or upfront fee scam without RBI grievance context, avoid irrelevant ombudsman-only matches unless grievance/ombudsman/repayment/complaint mentioned
        if (intent === 'SCAM_OR_UPFRONT_FEE' && src.includes('ombudsman') && !/\b(?:ombudsman|grievance|gro|complaint|regulated|nbfc|bank)\b/i.test(lowerPrompt)) {
            return false;
        }

        // Check minimum lexical relevance against prompt topic keywords
        const keywords = lowerPrompt
            .replace(/[^\w\s]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length > 2 && !GENERIC_QUERY_WORDS.has(w));
        if (keywords.length === 0) return true;

        const corpus = `${title} ${section} ${content}`;
        return keywords.some(kw => corpus.includes(kw));
    });

    return {
        hasEvidence: filtered.length > 0,
        matches: filtered,
        sourceCount: filtered.length
    };
}

module.exports = {
    classifyAssistantIntent,
    buildOutOfScopeResponse,
    extractEntityIdentifier,
    inspectLenderOrAppInRegistry,
    filterRelevantRagMatches
};

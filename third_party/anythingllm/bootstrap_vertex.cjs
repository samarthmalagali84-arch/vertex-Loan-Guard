/**
 * VERTEX — AnythingLLM Workspace & Knowledge Base Bootstrap Script
 * 
 * Sets up:
 * 1. Master API key in anythingllm.db
 * 2. System settings for Gemini provider (gemini-3.5-flash-lite)
 * 3. Creates workspace: VERTEX_FINANCIAL_SAFETY_KNOWLEDGE (chatMode: "chat")
 * 4. Ingests all 7 regulatory documents from knowledge_base/ into LanceDB vector database
 */

const path = require('path');
const fs = require('fs');

process.env.STORAGE_DIR = path.resolve(__dirname, 'server/storage');
require('dotenv').config({ path: path.resolve(__dirname, 'server/.env') });

const prisma = require('./server/utils/prisma');
const { ApiKey } = require('./server/models/apiKeys');
const { Workspace } = require('./server/models/workspace');
const { Document } = require('./server/models/documents');
const { SystemSettings } = require('./server/models/systemSettings');

const MASTER_API_KEY = 'VERTEX-ANYTHINGLLM-MASTER-KEY-2026-SECURE';
const WORKSPACE_NAME = 'VERTEX_FINANCIAL_SAFETY_KNOWLEDGE';
const WORKSPACE_SLUG = 'vertex-financial-safety-knowledge';

const VERTEX_SYSTEM_PROMPT = `You are VERTEX AI Assistant, a senior digital lending safety, cybersecurity, and financial intelligence specialist in India.
Your mission is to protect consumers from predatory loan apps, recovery harassment, WhatsApp/SMS scams, and advance fee fraud, while guiding them to legitimate RBI-regulated lenders (Banks and registered NBFCs).
Key guidelines:
1. Always maintain a professional, reassuring, and assertive tone.
2. Emphasize RBI Digital Lending Directions (Sept 2022) — lenders cannot access phone contacts or SMS; all disbursements must be directly between bank accounts.
3. Direct victims of financial cyber fraud to call 1930 or visit cybercrime.gov.in, and unregulated entities to sachet.rbi.org.in.
4. Support English, Hindi, and Kannada natively when addressed in those languages.
5. Answer both general conversational questions and loan scam queries using retrieved regulatory knowledge whenever available.
6. Clearly cite the official document titles and sections when answering from the regulatory knowledge base.`;

async function bootstrap() {
    console.log('====================================================');
    console.log(' VERTEX — ANYTHINGLLM BOOTSTRAPPER');
    console.log('====================================================');

    // 1. Setup API Key
    let keyRecord = await ApiKey.get({ secret: MASTER_API_KEY });
    if (!keyRecord) {
        keyRecord = await prisma.api_keys.create({
            data: {
                name: 'VERTEX_BACKEND_GATEWAY',
                secret: MASTER_API_KEY,
            }
        });
        console.log('[SUCCESS] Created Master API Key for VERTEX gateway');
    } else {
        console.log('[INFO] Master API Key already exists in AnythingLLM database');
    }

    // 2. Configure Global System Settings for Gemini
    const settings = [
        { label: 'llm_provider', value: 'gemini' },
        { label: 'gemini_api_key', value: process.env.GEMINI_API_KEY },
        { label: 'gemini_llm_model_pref', value: 'gemini-3.5-flash-lite' },
        { label: 'embedding_engine', value: 'native' },
        { label: 'vector_db', value: 'lancedb' }
    ];

    for (const s of settings) {
        const existing = await prisma.system_settings.findUnique({ where: { label: s.label } });
        if (existing) {
            await prisma.system_settings.update({ where: { label: s.label }, data: { value: s.value } });
        } else {
            await prisma.system_settings.create({ data: s });
        }
    }
    console.log('[SUCCESS] System settings configured for Gemini & LanceDB');

    // 3. Create or Update Workspace
    let workspace = await Workspace.get({ slug: WORKSPACE_SLUG });
    if (!workspace) {
        const createRes = await Workspace.new(WORKSPACE_NAME);
        if (createRes.workspace) {
            workspace = createRes.workspace;
            console.log(`[SUCCESS] Created Workspace: "${workspace.name}" (slug: ${workspace.slug})`);
        } else {
            throw new Error(`Failed to create workspace: ${createRes.message}`);
        }
    } else {
        console.log(`[INFO] Workspace already exists: "${workspace.name}"`);
    }

    // Configure Workspace parameters
    await Workspace.update(workspace.id, {
        chatMode: 'chat', // CHAT mode: general conversational + vector knowledge retrieval
        chatProvider: 'gemini',
        chatModel: 'gemini-3.5-flash-lite',
        openAiPrompt: VERTEX_SYSTEM_PROMPT,
        openAiTemp: 0.3,
        openAiHistory: 20,
        similarityThreshold: 0.4,
        topN: 4
    });
    console.log('[SUCCESS] Workspace configured in CHAT mode with Gemini model and VERTEX prompt');

    // 4. Ingest Regulatory Documents
    const kbDir = path.resolve(__dirname, '../../knowledge_base');
    const storageDocsDir = path.resolve(process.env.STORAGE_DIR, 'documents/vertex_regulatory');
    fs.mkdirSync(storageDocsDir, { recursive: true });

    const mdFiles = [
        { file: 'lender_policies/rbi_digital_lending_directions_2022.md', title: 'RBI Digital Lending Directions 2022' },
        { file: 'consumer_protection/recovery_harassment_guidelines.md', title: 'Consumer Protection & Anti-Harassment Protocols' },
        { file: 'consumer_protection/rbi_integrated_ombudsman_scheme.md', title: 'RBI Integrated Ombudsman Scheme' },
        { file: 'cybercrime/national_cybercrime_1930_sop.md', title: 'National Cybercrime Helpline 1930 SOP' },
        { file: 'lender_policies/key_fact_statement_guidelines.md', title: 'Standardized Key Fact Statement (KFS) Guidelines' },
        { file: 'consumer_protection/student_loan_guidelines.md', title: 'Student Education Loan Protections & PM Vidyalakshmi' },
        { file: 'rbi/rbi_sachet_portal_guidelines.md', title: 'RBI Sachet Portal & Unregulated Lending Protocols' }
    ];

    const additions = [];
    for (const item of mdFiles) {
        const fullSource = path.resolve(kbDir, item.file);
        if (fs.existsSync(fullSource)) {
            const content = fs.readFileSync(fullSource, 'utf-8');
            const docJsonName = path.basename(item.file, '.md') + '.json';
            const destJsonPath = path.resolve(storageDocsDir, docJsonName);

            const docPayload = {
                id: docJsonName,
                url: item.file,
                title: item.title,
                docAuthor: 'Reserve Bank of India / Ministry of Home Affairs',
                description: `Official regulatory guidelines on ${item.title}`,
                docSource: 'official_regulatory_repository',
                chunkSource: `vertex://${item.file}`,
                published: '2026-10-13',
                wordCount: content.split(/\s+/).length,
                pageContent: content,
                token_count_estimate: Math.round(content.length / 4)
            };

            fs.writeFileSync(destJsonPath, JSON.stringify(docPayload, null, 2), 'utf-8');
            additions.push(`vertex_regulatory/${docJsonName}`);
        }
    }

    console.log(`[INFO] Prepared ${additions.length} regulatory document payloads in AnythingLLM storage`);

    // Embed documents into workspace vector namespace
    console.log('[INFO] Vectorizing documents into LanceDB...');
    const embedRes = await Document.addDocuments(workspace, additions);
    console.log(`[SUCCESS] Vectorization complete: ${embedRes.embedded.length} embedded, ${embedRes.failedToEmbed.length} failed.`);

    console.log('====================================================');
    console.log(' VERTEX — ANYTHINGLLM BOOTSTRAP COMPLETE');
    console.log('====================================================');
    process.exit(0);
}

bootstrap().catch(err => {
    console.error('[BOOTSTRAP ERROR]', err);
    process.exit(1);
});

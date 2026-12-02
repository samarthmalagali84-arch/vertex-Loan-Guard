/**
 * VERTEX — Regulatory RAG (Retrieval-Augmented Generation) Service
 * 
 * Powered by SQLite FTS5 in the canonical database: data/loanguard.db
 * Provides BM25 indexed retrieval over official RBI circulars, consumer protection
 * rules, cybercrime reporting SOPs, and debt collection guidelines.
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Database = require('better-sqlite3');

const CANONICAL_DB_PATH = path.resolve(__dirname, '../../data/loanguard.db');
const KNOWLEDGE_BASE_DIR = path.resolve(__dirname, '../../knowledge_base');

let dbInstance = null;

function getDb() {
    if (!dbInstance) {
        if (!fs.existsSync(CANONICAL_DB_PATH)) {
            throw new Error(`Canonical database not found at ${CANONICAL_DB_PATH}`);
        }
        dbInstance = new Database(CANONICAL_DB_PATH);
        initFtsSchema(dbInstance);
    }
    return dbInstance;
}

/**
 * Initializes the FTS5 virtual table and metadata tracking table if not present.
 */
function initFtsSchema(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS knowledge_base_metadata (
            file_path TEXT PRIMARY KEY,
            file_hash TEXT NOT NULL,
            chunk_count INTEGER NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_base_fts USING fts5(
            doc_id UNINDEXED,
            title,
            category,
            section,
            content,
            source_path UNINDEXED,
            updated_at UNINDEXED,
            tokenize = 'porter unicode61'
        );
    `);
}

/**
 * Parses a markdown document into structured sections.
 */
function parseMarkdownSections(filePath, content) {
    const relativePath = path.relative(KNOWLEDGE_BASE_DIR, filePath).replace(/\\/g, '/');
    const pathParts = relativePath.split('/');
    const category = pathParts.length > 1 ? pathParts[0] : 'general';

    const lines = content.split('\n');
    let docTitle = path.basename(filePath, path.extname(filePath));
    const firstH1 = lines.find(l => /^#\s+/.test(l));
    if (firstH1) {
        docTitle = firstH1.replace(/^#\s+/, '').trim();
    }

    const sections = [];
    let currentSectionTitle = 'General Overview';
    let currentContentLines = [];

    for (const line of lines) {
        if (/^##\s+/.test(line)) {
            if (currentContentLines.length > 0) {
                const chunkText = currentContentLines.join('\n').trim();
                if (chunkText.length > 20) {
                    sections.push({
                        title: docTitle,
                        category,
                        section: currentSectionTitle,
                        content: chunkText,
                        sourcePath: relativePath
                    });
                }
            }
            currentSectionTitle = line.replace(/^##\s+/, '').trim();
            currentContentLines = [];
        } else if (!/^#\s+/.test(line)) {
            currentContentLines.push(line);
        }
    }

    if (currentContentLines.length > 0) {
        const chunkText = currentContentLines.join('\n').trim();
        if (chunkText.length > 20) {
            sections.push({
                title: docTitle,
                category,
                section: currentSectionTitle,
                content: chunkText,
                sourcePath: relativePath
            });
        }
    }

    return sections;
}

/**
 * Indexes or updates all markdown and text documents in the knowledge_base directory.
 * Supports incremental re-indexing based on SHA-256 hash checking.
 */
function indexKnowledgeBase({ force = false } = {}) {
    const db = getDb();
    if (!fs.existsSync(KNOWLEDGE_BASE_DIR)) {
        console.warn(`[RAG Service] Knowledge base dir not found: ${KNOWLEDGE_BASE_DIR}`);
        return { indexedFiles: 0, totalChunks: 0 };
    }

    function getFilesRecursively(dir) {
        let results = [];
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                results = results.concat(getFilesRecursively(fullPath));
            } else if (entry.isFile() && (entry.name.endsWith('.md') || entry.name.endsWith('.txt'))) {
                results.push(fullPath);
            }
        }
        return results;
    }

    const files = getFilesRecursively(KNOWLEDGE_BASE_DIR);
    let indexedFiles = 0;
    let totalChunksIndexed = 0;

    const checkStmt = db.prepare('SELECT file_hash FROM knowledge_base_metadata WHERE file_path = ?');
    const deleteMetaStmt = db.prepare('DELETE FROM knowledge_base_metadata WHERE file_path = ?');
    const deleteFtsStmt = db.prepare('DELETE FROM knowledge_base_fts WHERE source_path = ?');
    const insertMetaStmt = db.prepare('INSERT INTO knowledge_base_metadata (file_path, file_hash, chunk_count, updated_at) VALUES (?, ?, ?, ?)');
    const insertFtsStmt = db.prepare('INSERT INTO knowledge_base_fts (doc_id, title, category, section, content, source_path, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');

    const transaction = db.transaction(() => {
        if (force) {
            db.exec('DELETE FROM knowledge_base_fts; DELETE FROM knowledge_base_metadata;');
        }

        for (const file of files) {
            const rawContent = fs.readFileSync(file, 'utf-8');
            const fileHash = crypto.createHash('sha256').update(rawContent).digest('hex');
            const relativePath = path.relative(KNOWLEDGE_BASE_DIR, file).replace(/\\/g, '/');

            if (!force) {
                const existing = checkStmt.get(relativePath);
                if (existing && existing.file_hash === fileHash) {
                    continue; // Unchanged, skip
                }
            }

            // Remove previous entries for this file
            deleteFtsStmt.run(relativePath);
            deleteMetaStmt.run(relativePath);

            const chunks = parseMarkdownSections(file, rawContent);
            const now = new Date().toISOString();

            chunks.forEach((chunk, idx) => {
                const docId = `${relativePath}#chunk-${idx + 1}`;
                insertFtsStmt.run(
                    docId,
                    chunk.title,
                    chunk.category,
                    chunk.section,
                    chunk.content,
                    chunk.sourcePath,
                    now
                );
            });

            insertMetaStmt.run(relativePath, fileHash, chunks.length, now);
            indexedFiles++;
            totalChunksIndexed += chunks.length;
        }
    });

    transaction();

    const countRow = db.prepare('SELECT count(*) as total FROM knowledge_base_fts').get();
    return {
        indexedFiles,
        totalChunksIndexed,
        totalActiveChunks: countRow ? countRow.total : 0
    };
}

/**
 * Sanitizes user input into valid SQLite FTS5 query tokens.
 */
function sanitizeFtsQuery(userQuery) {
    if (!userQuery || typeof userQuery !== 'string') return '';
    
    // Remove punctuation, operators, keep alphanumerics
    const cleaned = userQuery
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .map(w => w.trim().toLowerCase())
        .filter(w => w.length > 2); // skip trivial words

    if (cleaned.length === 0) return '';

    // Join with OR and prefix matching for flexible recall
    // e.g. "recovery harassment 1930" -> '(recovery* OR harassment* OR 1930*)'
    const tokens = cleaned.map(w => `${w}*`);
    return tokens.join(' OR ');
}

/**
 * Queries the knowledge base with BM25 ranking.
 * Returns relevant passages or explicit indication if no evidence is found.
 */
function searchRegulatoryKnowledge(userQuery, limit = 3) {
    const db = getDb();
    const ftsQuery = sanitizeFtsQuery(userQuery);

    if (!ftsQuery) {
        return {
            hasEvidence: false,
            matches: [],
            reason: 'NO_SEARCHABLE_TERMS'
        };
    }

    try {
        const queryStmt = db.prepare(`
            SELECT 
                doc_id,
                title,
                category,
                section,
                content,
                source_path,
                bm25(knowledge_base_fts) AS bm25_rank
            FROM knowledge_base_fts
            WHERE knowledge_base_fts MATCH ?
            ORDER BY bm25_rank ASC
            LIMIT ?
        `);

        const rows = queryStmt.all(ftsQuery, limit);

        if (!rows || rows.length === 0) {
            return {
                hasEvidence: false,
                matches: [],
                reason: 'NO_MATCHING_DOCUMENTS'
            };
        }

        const matches = rows.map(r => ({
            docId: r.doc_id,
            title: r.title,
            category: r.category,
            section: r.section,
            content: r.content,
            sourcePath: r.source_path,
            relevanceScore: Math.abs(r.bm25_rank)
        }));

        return {
            hasEvidence: true,
            matches,
            sourceCount: matches.length
        };
    } catch (err) {
        console.error('[RAG Service Query Error]', err.message);
        return {
            hasEvidence: false,
            matches: [],
            error: err.message
        };
    }
}

/**
 * Builds a strict grounded prompt context for LLMs (Gemini / Groq).
 */
function buildGroundedPromptContext(query, searchResult) {
    if (!searchResult || !searchResult.hasEvidence || searchResult.matches.length === 0) {
        return {
            hasGrounding: false,
            systemAddendum: `\n\n[REGULATORY GROUNDING NOTICE]: The local verified regulatory knowledge base DOES NOT contain any specific supporting documents directly answering the query "${query}". You must clearly and explicitly state that VERTEX's indexed regulatory knowledge base does not establish a formal ruling on this specific point, but provide general safe educational best practices while emphasizing caution.`
        };
    }

    let citations = searchResult.matches.map((m, idx) => {
        return `[DOCUMENT ${idx + 1}]: ${m.title} — Section: "${m.section}" (Source: ${m.sourcePath})\n${m.content}\n`;
    }).join('\n');

    const systemAddendum = `\n\n[VERIFIED REGULATORY GROUNDING CONTEXT]:
The following excerpts are authoritative rulings from the official VERTEX regulatory repository.
You MUST base your factual determinations directly on these passages:
${citations}

INSTRUCTIONS:
1. Cite the exact Document Title and Section Name (e.g. "Under the RBI Digital Lending Directions (Sept 2022) — Section 5 (Device Permissions)...").
2. Distinguish clearly between sourced regulatory mandates and general advice.
3. If the user asks something outside these excerpts, state that the specific detail is not covered in the cited regulatory text.`;

    return {
        hasGrounding: true,
        systemAddendum,
        citations: searchResult.matches.map(m => ({
            title: m.title,
            section: m.section,
            sourcePath: m.sourcePath
        }))
    };
}

module.exports = {
    getDb,
    indexKnowledgeBase,
    searchRegulatoryKnowledge,
    buildGroundedPromptContext
};

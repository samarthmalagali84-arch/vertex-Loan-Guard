/**
 * VERTEX — Regulatory RAG (Retrieval-Augmented Generation) Service
 *
 * Dual-dialect retrieval:
 * - Neon PostgreSQL: tsvector / ts_rank full-text index on `knowledge_base_chunks`
 * - Local SQLite: FTS5 / bm25 virtual table `knowledge_base_fts`
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('../database/database');

const KNOWLEDGE_BASE_DIR = path.resolve(__dirname, '../../knowledge_base');

/**
 * Ensures RAG tables exist cleanly.
 */
async function ensureRagSchema() {
    await db.initialize();
    if (db.dialect === 'postgres') {
        await db.exec(`
            CREATE TABLE IF NOT EXISTS knowledge_base_metadata (
                file_path TEXT PRIMARY KEY,
                file_hash TEXT NOT NULL,
                chunk_count INTEGER NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS knowledge_base_chunks (
                doc_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                section TEXT NOT NULL,
                content TEXT NOT NULL,
                source_path TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
        `);
    } else {
        await db.exec(`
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
async function indexKnowledgeBase({ force = false } = {}) {
    await ensureRagSchema();

    if (!fs.existsSync(KNOWLEDGE_BASE_DIR)) {
        console.warn(`[RAG Service] Knowledge base dir not found: ${KNOWLEDGE_BASE_DIR}`);
        return { indexedFiles: 0, totalChunks: 0, totalActiveChunks: 0 };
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
    const chunksTable = db.dialect === 'postgres' ? 'knowledge_base_chunks' : 'knowledge_base_fts';

    await db.transaction(async (tx) => {
        if (force) {
            await tx.exec(`DELETE FROM ${chunksTable}; DELETE FROM knowledge_base_metadata;`);
        }

        for (const file of files) {
            const rawContent = fs.readFileSync(file, 'utf-8');
            const fileHash = crypto.createHash('sha256').update(rawContent).digest('hex');
            const relativePath = path.relative(KNOWLEDGE_BASE_DIR, file).replace(/\\/g, '/');

            if (!force) {
                const existing = await tx.get('SELECT file_hash FROM knowledge_base_metadata WHERE file_path = ?', relativePath);
                if (existing && existing.file_hash === fileHash) {
                    continue; // Unchanged, skip
                }
            }

            await tx.run(`DELETE FROM ${chunksTable} WHERE source_path = ?`, relativePath);
            await tx.run('DELETE FROM knowledge_base_metadata WHERE file_path = ?', relativePath);

            const chunks = parseMarkdownSections(file, rawContent);
            const now = new Date().toISOString();

            for (let idx = 0; idx < chunks.length; idx++) {
                const chunk = chunks[idx];
                const docId = `${relativePath}#chunk-${idx + 1}`;
                await tx.run(
                    `INSERT INTO ${chunksTable} (doc_id, title, category, section, content, source_path, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    docId,
                    chunk.title,
                    chunk.category,
                    chunk.section,
                    chunk.content,
                    chunk.sourcePath,
                    now
                );
            }

            await tx.run(
                'INSERT INTO knowledge_base_metadata (file_path, file_hash, chunk_count, updated_at) VALUES (?, ?, ?, ?)',
                relativePath,
                fileHash,
                chunks.length,
                now
            );
            indexedFiles++;
            totalChunksIndexed += chunks.length;
        }
    });

    const countRow = await db.get(`SELECT count(*) as total FROM ${chunksTable}`);
    return {
        indexedFiles,
        totalChunksIndexed,
        totalActiveChunks: countRow ? countRow.total : 0
    };
}

const QUERY_STOPWORDS = new Set([
    'what', 'which', 'where', 'when', 'why', 'who', 'whom', 'how', 'does', 'did',
    'doing', 'done', 'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had',
    'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
    'the', 'and', 'for', 'with', 'about', 'from', 'into', 'this', 'that', 'these',
    'those', 'they', 'their', 'them', 'there', 'here', 'you', 'your', 'our', 'his',
    'her', 'its', 'please', 'help', 'tell', 'say', 'give', 'need', 'want', 'know',
    'any', 'some', 'such', 'than', 'then', 'only', 'very', 'just', 'like', 'also',
    'check', 'verify', 'safe', 'good', 'bad', 'app', 'apps'
]);

/**
 * Extracts sanitized search terms from user query.
 */
function extractQueryTerms(userQuery) {
    if (!userQuery || typeof userQuery !== 'string') return [];
    const tokens = userQuery
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .map(w => w.trim().toLowerCase())
        .filter(w => w.length > 2);
    const filtered = tokens.filter(w => !QUERY_STOPWORDS.has(w));
    return filtered.length > 0 ? filtered : tokens;
}

/**
 * Sanitizes user input into valid SQLite FTS5 query tokens.
 */
function sanitizeFtsQuery(userQuery) {
    const cleaned = extractQueryTerms(userQuery);
    if (cleaned.length === 0) return '';
    return cleaned.map(w => `${w}*`).join(' OR ');
}

/**
 * Sanitizes user input into valid PostgreSQL tsquery expression.
 */
function sanitizePostgresTsQuery(userQuery) {
    const cleaned = extractQueryTerms(userQuery)
        .map(w => w.replace(/[^a-z0-9]/g, ''))
        .filter(w => w.length > 2);
    if (cleaned.length === 0) return '';
    return cleaned.map(w => `${w}:*`).join(' | ');
}

/**
 * Queries the knowledge base with BM25 (SQLite) or ts_rank (Postgres).
 * Returns relevant passages or explicit indication if no evidence is found.
 */
async function searchRegulatoryKnowledge(userQuery, limit = 3) {
    await ensureRagSchema();

    try {
        let rows = [];
        if (db.dialect === 'postgres') {
            const pgTsQuery = sanitizePostgresTsQuery(userQuery);
            if (!pgTsQuery) {
                return {
                    hasEvidence: false,
                    matches: [],
                    reason: 'NO_SEARCHABLE_TERMS'
                };
            }

            rows = await db.all(`
                SELECT
                    doc_id,
                    title,
                    category,
                    section,
                    content,
                    source_path,
                    ts_rank(
                        to_tsvector('english', coalesce(title, '') || ' ' || coalesce(category, '') || ' ' || coalesce(section, '') || ' ' || coalesce(content, '')),
                        to_tsquery('english', ?)
                    ) AS relevance_rank
                FROM knowledge_base_chunks
                WHERE to_tsvector('english', coalesce(title, '') || ' ' || coalesce(category, '') || ' ' || coalesce(section, '') || ' ' || coalesce(content, ''))
                      @@ to_tsquery('english', ?)
                ORDER BY relevance_rank DESC
                LIMIT ?
            `, pgTsQuery, pgTsQuery, limit);
        } else {
            const ftsQuery = sanitizeFtsQuery(userQuery);
            if (!ftsQuery) {
                return {
                    hasEvidence: false,
                    matches: [],
                    reason: 'NO_SEARCHABLE_TERMS'
                };
            }

            rows = await db.all(`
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
            `, ftsQuery, limit);
        }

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
            relevanceScore: r.relevance_rank !== undefined
                ? Number(r.relevance_rank)
                : Math.abs(Number(r.bm25_rank || 0))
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

    const citations = searchResult.matches.map((m, idx) => {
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
    getDb: () => db,
    ensureRagSchema,
    indexKnowledgeBase,
    searchRegulatoryKnowledge,
    buildGroundedPromptContext
};

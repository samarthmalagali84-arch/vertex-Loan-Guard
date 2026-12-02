#!/usr/bin/env node
/**
 * VERTEX — Reproducible Knowledge Base Indexing CLI
 * 
 * Indexes markdown and text files from knowledge_base/ into data/loanguard.db
 * using SQLite FTS5 with BM25 scoring.
 * 
 * Usage:
 *   node scripts/index_knowledge_base_rag.js [--force] [--query "<search phrase>"]
 */

require('dotenv').config();
const db = require('../backend/database/database');
const { indexKnowledgeBase, searchRegulatoryKnowledge } = require('../backend/services/ragService');

async function main() {
    const args = process.argv.slice(2);
    const force = args.includes('--force');
    const queryIdx = args.indexOf('--query');
    const queryTerm = queryIdx !== -1 && args[queryIdx + 1] ? args[queryIdx + 1] : null;

    await db.initialize();

    console.log('========================================================');
    console.log(' VERTEX — Knowledge Base Regulatory Indexing Engine');
    console.log('========================================================');
    console.log(`[INFO] Dialect: ${db.dialect} (${db.mode})`);
    console.log(`[INFO] Mode: ${force ? 'FORCE RE-INDEX' : 'INCREMENTAL (SHA-256 HASH CHECK)'}`);

    const startTime = Date.now();
    const result = await indexKnowledgeBase({ force });
    const elapsed = Date.now() - startTime;

    console.log(`[SUCCESS] Indexed ${result.indexedFiles} changed files.`);
    console.log(`[SUCCESS] Generated ${result.totalChunksIndexed} new chunks.`);
    console.log(`[STATUS] Total active chunks in index: ${result.totalActiveChunks}`);
    console.log(`[PERF] Completed in ${elapsed}ms`);

    if (queryTerm) {
        console.log('\n--------------------------------------------------------');
        console.log(`[TEST QUERY]: "${queryTerm}"`);
        console.log('--------------------------------------------------------');
        const searchRes = await searchRegulatoryKnowledge(queryTerm, 3);
        if (!searchRes.hasEvidence) {
            console.log(`[RESULT] No matching regulatory documents found (${searchRes.reason || 'None'}).`);
        } else {
            console.log(`[RESULT] Found ${searchRes.matches.length} matching sections:\n`);
            searchRes.matches.forEach((m, i) => {
                console.log(`[MATCH ${i + 1}] Title: ${m.title}`);
                console.log(`          Section: ${m.section} (Category: ${m.category})`);
                console.log(`          Source: ${m.sourcePath} | Relevance Rank: ${m.relevanceScore.toFixed(4)}`);
                console.log(`          Excerpt: ${m.content.substring(0, 150).replace(/\n/g, ' ')}...\n`);
            });
        }
    }
    console.log('========================================================\n');
    await db.close();
}

main().catch((err) => {
    console.error('❌ Indexing failed:', err);
    process.exit(1);
});

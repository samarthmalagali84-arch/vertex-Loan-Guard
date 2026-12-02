/**
 * VERTEX — Module 3: Regulatory RAG & FTS5 Retrieval Tests
 * 
 * Verifies:
 * 1. FTS5 Indexing of markdown knowledge base documents.
 * 2. Incremental indexing efficiency and hash deduplication.
 * 3. BM25 query retrieval accuracy across all 5 key regulatory categories:
 *    - RBI Digital Lending Directions (Direct disbursal & permissions)
 *    - Debt recovery harassment & calling hours (08:00 to 19:00)
 *    - National cybercrime helpline 1930 & Golden Hour
 *    - Student loan protections & PM Vidyalakshmi
 *    - RBI Ombudsman scheme & compensation limits
 * 4. Irrelevant queries return explicit hasEvidence: false without hallucinating citations.
 * 5. Generates reports/rag_retrieval_tests.csv
 */

const fs = require('fs');
const path = require('path');
const db = require('../database/database');
const { indexKnowledgeBase, searchRegulatoryKnowledge, buildGroundedPromptContext } = require('../services/ragService');

async function runRagTests() {
    await db.initialize();
    console.log('========================================================');
    console.log(' VERTEX — Module 3: Regulatory RAG Tests');
    console.log('========================================================\n');

    const testResults = [];
    let passedCount = 0;
    let failedCount = 0;

    function recordTest(testId, category, query, expectedBehavior, status, details) {
        if (status === 'PASS') passedCount++;
        else failedCount++;
        testResults.push({
            testId,
            category,
            query: query.replace(/,/g, ';'),
            expectedBehavior: expectedBehavior.replace(/,/g, ';'),
            status,
            details: details.replace(/,/g, ';')
        });
        console.log(`[${status}] ${testId}: ${category} - Query: "${query}" -> ${details}`);
    }

    try {
        // Test 1: Indexing & active chunks count
        const indexRes = await indexKnowledgeBase({ force: true });
        if (indexRes.totalActiveChunks >= 20) {
            recordTest(
                'RAG-01',
                'Indexing & Schema',
                'N/A (Full Reindex)',
                'Indexes all markdown files into FTS5 with >= 20 chunks',
                'PASS',
                `Successfully indexed ${indexRes.indexedFiles} files into ${indexRes.totalActiveChunks} FTS5 chunks`
            );
        } else {
            recordTest(
                'RAG-01',
                'Indexing & Schema',
                'N/A (Full Reindex)',
                'Indexes all markdown files into FTS5 with >= 20 chunks',
                'FAIL',
                `Only indexed ${indexRes.totalActiveChunks} chunks`
            );
        }

        // Test 2: Incremental reindexing (0 changed files)
        const incRes = await indexKnowledgeBase({ force: false });
        if (incRes.indexedFiles === 0) {
            recordTest(
                'RAG-02',
                'Incremental Indexing',
                'N/A (Incremental)',
                'Skips unchanged files based on SHA-256 hash',
                'PASS',
                `Correctly skipped unchanged files (0 files reindexed)`
            );
        } else {
            recordTest(
                'RAG-02',
                'Incremental Indexing',
                'N/A (Incremental)',
                'Skips unchanged files based on SHA-256 hash',
                'FAIL',
                `Reindexed ${incRes.indexedFiles} files unnecessarily`
            );
        }

        // Test 3: RBI Digital Lending - Device permissions & direct disbursement
        const q3 = 'device permissions contacts camera KYC';
        const res3 = await searchRegulatoryKnowledge(q3, 3);
        const match3 = res3.matches && res3.matches.some(m => /permission|contacts|camera/i.test(m.content));
        if (res3.hasEvidence && match3) {
            recordTest(
                'RAG-03',
                'RBI Digital Lending',
                q3,
                'Retrieves RBI Digital Lending Directions permission rules',
                'PASS',
                `Found ${res3.matches.length} matches; cited "${res3.matches[0].title}" (${res3.matches[0].section})`
            );
        } else {
            recordTest(
                'RAG-03',
                'RBI Digital Lending',
                q3,
                'Retrieves RBI Digital Lending Directions permission rules',
                'FAIL',
                `No relevant matches found`
            );
        }

        // Test 4: Debt Recovery - Permissible hours & harassment
        const q4 = 'recovery agent calling hours harassment 19:00';
        const res4 = await searchRegulatoryKnowledge(q4, 3);
        const match4 = res4.matches && res4.matches.some(m => /08:00|19:00|harassment/i.test(m.content));
        if (res4.hasEvidence && match4) {
            recordTest(
                'RAG-04',
                'Consumer Protection & Debt Recovery',
                q4,
                'Retrieves Fair Practices Code 08:00 to 19:00 calling limits',
                'PASS',
                `Found ${res4.matches.length} matches; cited "${res4.matches[0].title}" (${res4.matches[0].section})`
            );
        } else {
            recordTest(
                'RAG-04',
                'Consumer Protection & Debt Recovery',
                q4,
                'Retrieves Fair Practices Code 08:00 to 19:00 calling limits',
                'FAIL',
                `No relevant matches found`
            );
        }

        // Test 5: Cybercrime Helpline 1930 & Golden Hour
        const q5 = '1930 helpline golden hour freeze funds UTR';
        const res5 = await searchRegulatoryKnowledge(q5, 3);
        const match5 = res5.matches && res5.matches.some(m => /1930|golden hour|freeze/i.test(m.content));
        if (res5.hasEvidence && match5) {
            recordTest(
                'RAG-05',
                'Cybercrime Reporting SOP',
                q5,
                'Retrieves National Cybercrime 1930 Golden Hour protocol',
                'PASS',
                `Found ${res5.matches.length} matches; cited "${res5.matches[0].title}" (${res5.matches[0].section})`
            );
        } else {
            recordTest(
                'RAG-05',
                'Cybercrime Reporting SOP',
                q5,
                'Retrieves National Cybercrime 1930 Golden Hour protocol',
                'FAIL',
                `No relevant matches found`
            );
        }

        // Test 6: Student Loan Protections & PM Vidyalakshmi
        const q6 = 'student education loan moratorium PM Vidyalakshmi';
        const res6 = await searchRegulatoryKnowledge(q6, 3);
        const match6 = res6.matches && res6.matches.some(m => /moratorium|vidyalakshmi|student/i.test(m.content));
        if (res6.hasEvidence && match6) {
            recordTest(
                'RAG-06',
                'Student Loan Protections',
                q6,
                'Retrieves PM Vidyalakshmi portal & moratorium terms',
                'PASS',
                `Found ${res6.matches.length} matches; cited "${res6.matches[0].title}" (${res6.matches[0].section})`
            );
        } else {
            recordTest(
                'RAG-06',
                'Student Loan Protections',
                q6,
                'Retrieves PM Vidyalakshmi portal & moratorium terms',
                'FAIL',
                `No relevant matches found`
            );
        }

        // Test 7: RBI Ombudsman Scheme & Compensation
        const q7 = 'RBI ombudsman complaint compensation 20 lakhs GRO 30 days';
        const res7 = await searchRegulatoryKnowledge(q7, 3);
        const match7 = res7.matches && res7.matches.some(m => /ombudsman|compensation|lakhs/i.test(m.content));
        if (res7.hasEvidence && match7) {
            recordTest(
                'RAG-07',
                'RBI Ombudsman Redressal',
                q7,
                'Retrieves RB-IOS 2021 compensation limits and 30-day escalation',
                'PASS',
                `Found ${res7.matches.length} matches; cited "${res7.matches[0].title}" (${res7.matches[0].section})`
            );
        } else {
            recordTest(
                'RAG-07',
                'RBI Ombudsman Redressal',
                q7,
                'Retrieves RB-IOS 2021 compensation limits and 30-day escalation',
                'FAIL',
                `No relevant matches found`
            );
        }

        // Test 8: Irrelevant query (No matching documents, no hallucinated citations)
        const q8 = 'quantum entanglement astrophysics interstellar wormhole';
        const res8 = await searchRegulatoryKnowledge(q8, 3);
        const grounded8 = buildGroundedPromptContext(q8, res8);
        if (!res8.hasEvidence && res8.matches.length === 0 && !grounded8.hasGrounding) {
            recordTest(
                'RAG-08',
                'Zero-Hallucination Guardrail',
                q8,
                'Explicit hasEvidence: false when query is outside regulatory domain',
                'PASS',
                `hasEvidence=false, matches=0, system prompt instructs explicit lack of regulatory mandate`
            );
        } else {
            recordTest(
                'RAG-08',
                'Zero-Hallucination Guardrail',
                q8,
                'Explicit hasEvidence: false when query is outside regulatory domain',
                'FAIL',
                `Incorrectly returned matches for non-domain query: ${JSON.stringify(res8.matches)}`
            );
        }

    } catch (err) {
        console.error('[TEST ERROR]', err);
    }

    console.log('\n========================================================');
    console.log(` TEST SUMMARY: ${passedCount} PASSED / ${failedCount} FAILED (TOTAL: ${testResults.length})`);
    console.log('========================================================\n');

    // Generate CSV
    const csvHeader = 'test_id,category,query,expected_behavior,status,details\n';
    const csvRows = testResults.map(r =>
        `"${r.testId}","${r.category}","${r.query}","${r.expectedBehavior}","${r.status}","${r.details}"`
    ).join('\n');

    const csvPath = path.resolve(__dirname, '../../reports/rag_retrieval_tests.csv');
    fs.writeFileSync(csvPath, csvHeader + csvRows, 'utf-8');
    console.log(`[REPORT] Written test results to: ${csvPath}\n`);

    if (failedCount > 0) {
        process.exit(1);
    }
}

runRagTests();

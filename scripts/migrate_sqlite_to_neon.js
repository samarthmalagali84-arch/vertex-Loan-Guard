#!/usr/bin/env node
/**
 * VERTEX / LoanGuard-AI — Idempotent SQLite to Neon PostgreSQL Data Importer
 *
 * Reads the canonical local SQLite database strictly in read-only mode
 * (`{ readonly: true, fileMustExist: true }`), runs versioned Neon schema
 * migrations, and copies all application tables cleanly into PostgreSQL.
 *
 * Safe to re-run: uses ON CONFLICT DO NOTHING / DO UPDATE, resets Postgres
 * serial sequences, and verifies per-table row counts after import.
 *
 * Usage:
 *   DATABASE_URL="postgresql://..." node scripts/migrate_sqlite_to_neon.js
 *   node scripts/migrate_sqlite_to_neon.js --dry-run
 *   node scripts/migrate_sqlite_to_neon.js --source ./data/loanguard.db --dry-run
 */

const path = require('path');
const fs = require('fs');
require('dotenv').config();
const Database = require('better-sqlite3');
const { Pool } = require('pg');
const { resolveDbConfig, maskDatabaseUrl } = require('../backend/database/dbConfig');
const { runMigrations } = require('../backend/database/migrator');

const TABLE_IMPORT_PLAN = [
    { name: 'lenders', pk: 'id', serial: true },
    { name: 'loan_apps', pk: 'id', serial: true },
    { name: 'partner_offers', pk: 'id', serial: true },
    { name: 'scam_reports', pk: 'id' },
    { name: 'customer_reports', pk: 'report_id' },
    { name: 'student_requests', pk: 'id', serial: true },
    { name: 'loan_applications', pk: 'id', serial: true },
    { name: 'research_cache', pk: 'cache_id' },
    { name: 'gemini_usage', pk: 'date' },
    { name: 'external_evidence_cache', pk: 'id' },
    { name: 'provider_usage', pk: 'provider' },
    { name: 'analysis_history', pk: 'id' },
    { name: 'rbi_dla_directory', pk: 'id', serial: true },
    { name: 'data_sources_registry', pk: 'id' },
    { name: 'user_reports', pk: 'id' },
    { name: 'correction_requests', pk: 'id' },
    { name: 'privacy_deletion_requests', pk: 'id' },
    { name: 'app_evidence_links', pk: 'id', serial: true },
    { name: 'scans', pk: 'id' },
    { name: 'message_scans', pk: 'id' },
    { name: 'apk_scans', pk: 'id' },
    { name: 'call_scans', pk: 'id' },
    { name: 'user_accounts', pk: 'user_id' },
    { name: 'users', pk: 'id' },
    { name: 'user_sessions', pk: 'token' },
    { name: 'student_loan_applications', pk: 'id' },
    { name: 'personal_loan_applications', pk: 'id' },
    { name: 'scan_evidence', pk: 'id' },
    { name: 'fraud_reports', pk: 'id' },
    { name: 'knowledge_base_metadata', pk: 'file_path' },
    {
        name: 'knowledge_base_fts',
        targetName: 'knowledge_base_chunks',
        columns: ['doc_id', 'title', 'category', 'section', 'content', 'source_path', 'updated_at'],
        pk: 'doc_id'
    }
];

function parseArgs(argv) {
    const dryRun = argv.includes('--dry-run');
    const sourceIdx = argv.indexOf('--source');
    const sourcePath = sourceIdx !== -1 && argv[sourceIdx + 1]
        ? path.resolve(argv[sourceIdx + 1])
        : path.resolve(__dirname, '../data/loanguard.db');
    const batchIdx = argv.indexOf('--batch-size');
    const batchSize = batchIdx !== -1 && Number(argv[batchIdx + 1]) > 0
        ? Math.min(500, Number(argv[batchIdx + 1]))
        : 200;
    return { dryRun, sourcePath, batchSize };
}

function getSqliteColumns(sqlite, tableName) {
    const exists = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND name = ?")
        .get(tableName);
    if (!exists) return null;
    return sqlite.prepare(`PRAGMA table_info(${tableName})`).all().map((c) => c.name);
}

async function getPgColumns(pgClient, tableName) {
    const res = await pgClient.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1`,
        [tableName]
    );
    const map = new Map();
    for (const row of res.rows) {
        map.set(row.column_name, row.data_type);
    }
    return map;
}

function coerceValueForPg(val, pgType) {
    if (val === undefined) return null;
    if (val === null) return null;
    if (pgType === 'integer' || pgType === 'bigint' || pgType === 'smallint') {
        if (typeof val === 'boolean') return val ? 1 : 0;
        const n = Number(val);
        return Number.isFinite(n) ? Math.trunc(n) : null;
    }
    if (pgType === 'double precision' || pgType === 'real' || pgType === 'numeric') {
        const n = Number(val);
        return Number.isFinite(n) ? n : null;
    }
    if (pgType === 'boolean') {
        return Boolean(val);
    }
    return String(val);
}

function createPgRunner(pool) {
    const { convertPlaceholders } = require('../backend/database/dbConfig');
    return {
        dialect: 'postgres',
        async get(sql, ...params) {
            const r = await pool.query(convertPlaceholders(sql, 'postgres'), params);
            return r.rows[0];
        },
        async all(sql, ...params) {
            const r = await pool.query(convertPlaceholders(sql, 'postgres'), params);
            return r.rows;
        },
        async run(sql, ...params) {
            const r = await pool.query(convertPlaceholders(sql, 'postgres'), params);
            return { changes: r.rowCount || 0 };
        },
        async exec(sql) {
            await pool.query(sql);
        },
        async transaction(fn) {
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const tx = {
                    dialect: 'postgres',
                    async get(sql, ...params) {
                        const r = await client.query(convertPlaceholders(sql, 'postgres'), params);
                        return r.rows[0];
                    },
                    async all(sql, ...params) {
                        const r = await client.query(convertPlaceholders(sql, 'postgres'), params);
                        return r.rows;
                    },
                    async run(sql, ...params) {
                        const r = await client.query(convertPlaceholders(sql, 'postgres'), params);
                        return { changes: r.rowCount || 0 };
                    },
                    async exec(sql) {
                        await client.query(sql);
                    }
                };
                const out = await fn(tx);
                await client.query('COMMIT');
                return out;
            } catch (err) {
                await client.query('ROLLBACK');
                throw err;
            } finally {
                client.release();
            }
        }
    };
}

async function runImport(options = {}) {
    const { dryRun = false, sourcePath, batchSize = 200 } = options;

    if (!fs.existsSync(sourcePath)) {
        throw new Error(`Source SQLite database not found: ${sourcePath}`);
    }

    const sqlite = new Database(sourcePath, { readonly: true, fileMustExist: true });
    const summary = {
        sourcePath,
        dryRun,
        tables: [],
        totalSourceRows: 0,
        totalImportedOrVerified: 0
    };

    try {
        console.log('========================================================');
        console.log(' VERTEX — SQLite to Neon PostgreSQL Data Migration');
        console.log('========================================================');
        console.log(`Source (read-only): ${sourcePath}`);
        console.log(`Mode: ${dryRun ? 'DRY RUN (read-only validation)' : 'LIVE IMPORT'}`);

        for (const plan of TABLE_IMPORT_PLAN) {
            const cols = getSqliteColumns(sqlite, plan.name);
            if (!cols) {
                summary.tables.push({
                    source: plan.name,
                    target: plan.targetName || plan.name,
                    sourceCount: 0,
                    status: 'MISSING_IN_SOURCE'
                });
                continue;
            }
            const countRow = sqlite.prepare(`SELECT COUNT(*) as cnt FROM ${plan.name}`).get();
            const count = Number(countRow?.cnt || 0);
            summary.totalSourceRows += count;
            summary.tables.push({
                source: plan.name,
                target: plan.targetName || plan.name,
                columns: plan.columns || cols,
                sourceCount: count,
                targetCount: null,
                status: 'READY'
            });
        }

        if (dryRun) {
            for (const t of summary.tables) {
                console.log(`[DRY-RUN] ${t.source} -> ${t.target}: ${t.sourceCount} rows (${t.status})`);
            }
            console.log(`Total source rows inspected: ${summary.totalSourceRows}`);
            return summary;
        }

        const config = resolveDbConfig({
            ...process.env,
            NODE_ENV: 'production',
            DB_CLIENT: 'postgres'
        });

        console.log(`Target: ${maskDatabaseUrl(config.connectionString)}`);

        const useLocalInsecure = /localhost|127\.0\.0\.1|sslmode=disable/i.test(config.connectionString);
        const pool = new Pool({
            connectionString: config.connectionString,
            ssl: useLocalInsecure ? false : { rejectUnauthorized: true },
            max: 5,
            connectionTimeoutMillis: 15000
        });

        try {
            const runner = createPgRunner(pool);
            await runMigrations(runner);

            const client = await pool.connect();
            try {
                for (const tableEntry of summary.tables) {
                    if (tableEntry.status !== 'READY') continue;
                    const plan = TABLE_IMPORT_PLAN.find((p) => p.name === tableEntry.source);
                    const targetTable = tableEntry.target;
                    const pgColMap = await getPgColumns(client, targetTable);

                    const sharedCols = tableEntry.columns.filter((c) => pgColMap.has(c));
                    if (sharedCols.length === 0) {
                        tableEntry.status = 'NO_SHARED_COLUMNS';
                        continue;
                    }

                    const selectSql = `SELECT ${sharedCols.map((c) => `"${c}"`).join(', ')} FROM "${plan.name}"`;
                    const rows = sqlite.prepare(selectSql).all();

                    if (rows.length > 0) {
                        const conflictClause = 'ON CONFLICT DO NOTHING';

                        await client.query('BEGIN');
                        try {
                            for (let start = 0; start < rows.length; start += batchSize) {
                                const slice = rows.slice(start, start + batchSize);
                                const placeholders = [];
                                const values = [];
                                let pIdx = 1;

                                for (const row of slice) {
                                    const rowPh = [];
                                    for (const col of sharedCols) {
                                        rowPh.push(`$${pIdx++}`);
                                        values.push(coerceValueForPg(row[col], pgColMap.get(col)));
                                    }
                                    placeholders.push(`(${rowPh.join(', ')})`);
                                }

                                const insertSql = `INSERT INTO "${targetTable}" (${sharedCols.map((c) => `"${c}"`).join(', ')}) VALUES ${placeholders.join(', ')} ${conflictClause}`;
                                await client.query(insertSql, values);
                            }
                            await client.query('COMMIT');
                        } catch (err) {
                            await client.query('ROLLBACK');
                            throw new Error(`Import failed for ${targetTable}: ${err.message}`);
                        }
                    }

                    if (plan.serial || plan.serialTarget) {
                        const seqCol = plan.serialTarget || plan.pk || 'id';
                        const seqLookup = await client.query('SELECT pg_get_serial_sequence($1, $2) AS seq', [targetTable, seqCol]);
                        if (seqLookup.rows[0]?.seq) {
                            await client.query(
                                `SELECT setval($1, COALESCE((SELECT MAX("${seqCol}") FROM "${targetTable}"), 1), true)`,
                                [seqLookup.rows[0].seq]
                            );
                        }
                    }

                    const countRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM "${targetTable}"`);
                    tableEntry.targetCount = countRes.rows[0].cnt;
                    tableEntry.status = tableEntry.targetCount >= tableEntry.sourceCount ? 'VERIFIED' : 'MISMATCH';
                    summary.totalImportedOrVerified += tableEntry.targetCount;
                    console.log(`[IMPORTED] ${tableEntry.source} -> ${targetTable}: source=${tableEntry.sourceCount}, target=${tableEntry.targetCount} (${tableEntry.status})`);
                }
            } finally {
                client.release();
            }
        } finally {
            await pool.end();
        }

        console.log('========================================================');
        return summary;
    } finally {
        sqlite.close();
    }
}

if (require.main === module) {
    const args = parseArgs(process.argv.slice(2));
    runImport(args)
        .then((res) => {
            const mismatches = res.tables.filter((t) => t.status === 'MISMATCH');
            if (mismatches.length > 0) {
                console.error('❌ Verification failed for tables:', mismatches.map((m) => m.target).join(', '));
                process.exit(1);
            }
            console.log('✅ Migration script completed cleanly.');
            process.exit(0);
        })
        .catch((err) => {
            console.error('❌ Migration failed:', err.message);
            process.exit(1);
        });
}

module.exports = { runImport, TABLE_IMPORT_PLAN, coerceValueForPg };

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { resolveDbConfig, convertPlaceholders, maskDatabaseUrl } = require('../database/dbConfig');
const { createDatabaseClient } = require('../database/database');
const { coerceValueForPg, TABLE_IMPORT_PLAN } = require('../../scripts/migrate_sqlite_to_neon');

async function runNeonConfigAndMigrationTests() {
    console.log('==================================================================');
    console.log(' VERTEX — Neon PostgreSQL Config, Placeholders & Migration Tests');
    console.log('==================================================================');

    let passed = 0;

    // 1. Production mode MUST fail clearly without DATABASE_URL (no SQLite fallback)
    assert.throws(
        () => resolveDbConfig({ NODE_ENV: 'production' }),
        /DATABASE_URL is missing in production/i,
        'Production without DATABASE_URL must throw'
    );
    passed++;

    // 2. Production mode rejects placeholder DATABASE_URL
    assert.throws(
        () => resolveDbConfig({
            NODE_ENV: 'production',
            DATABASE_URL: 'postgresql://USER:PASSWORD@HOST.neon.tech/neondb?sslmode=require'
        }),
        /placeholder/i,
        'Production with placeholder DATABASE_URL must throw'
    );
    passed++;

    // 3. Production mode forbids DB_CLIENT=sqlite
    assert.throws(
        () => resolveDbConfig({
            NODE_ENV: 'production',
            DB_CLIENT: 'sqlite',
            DATABASE_URL: 'postgresql://appuser:s3cr3t@ep-test-12345.us-east-2.aws.neon.tech/neondb?sslmode=require'
        }),
        /SQLite is not permitted in production/i,
        'Production with DB_CLIENT=sqlite must fail instead of falling back'
    );
    passed++;

    // 4. Production mode with valid Neon URL selects postgres and keeps credentials masked
    const prodCfg = resolveDbConfig({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://appuser:s3cr3t@ep-test-12345.us-east-2.aws.neon.tech/neondb?sslmode=require'
    });
    assert.strictEqual(prodCfg.dialect, 'postgres');
    assert.strictEqual(prodCfg.mode, 'PRODUCTION_NEON_POSTGRES');
    assert.ok(prodCfg.connectionString.includes('ep-test-12345.us-east-2.aws.neon.tech'));
    assert.strictEqual(maskDatabaseUrl(prodCfg.connectionString).includes('s3cr3t'), false);
    passed++;

    // 5. Explicit development SQLite mode continues to work intentionally
    const devSqliteCfg = resolveDbConfig({
        NODE_ENV: 'development',
        DB_CLIENT: 'sqlite',
        DATABASE_PATH: './data/loanguard.db'
    });
    assert.strictEqual(devSqliteCfg.dialect, 'sqlite');
    assert.strictEqual(devSqliteCfg.mode, 'LOCAL_SQLITE_EXPLICIT');
    assert.ok(devSqliteCfg.sqlitePath.endsWith(path.join('data', 'loanguard.db')));
    passed++;

    // 6. Placeholder translation handles quoted literals cleanly
    const translated = convertPlaceholders(
        "SELECT * FROM scans WHERE app_name = ? AND notes != 'why?' AND status = ?"
    );
    assert.strictEqual(
        translated,
        "SELECT * FROM scans WHERE app_name = $1 AND notes != 'why?' AND status = $2"
    );
    passed++;

    // 7. Versioned migrations execute cleanly and idempotently on a fresh database
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vertex-mig-test-'));
    const tmpDbPath = path.join(tmpDir, 'test.db');
    try {
        const client = createDatabaseClient({
            NODE_ENV: 'development',
            DB_CLIENT: 'sqlite',
            DATABASE_PATH: tmpDbPath
        });
        await client.initialize();
        const migRows = await client.all('SELECT version FROM schema_migrations ORDER BY version ASC');
        assert.deepStrictEqual(
            migRows.map((r) => r.version),
            ['001', '002']
        );

        // Verify key tables & ON CONFLICT UPSERT compatibility
        await client.run(
            `INSERT INTO gemini_usage (date, model, request_count, success_count, count_429, count_503)
             VALUES (?, ?, 1, 1, 0, 0)
             ON CONFLICT (date) DO UPDATE SET request_count = gemini_usage.request_count + 1`,
            '2026-12-01',
            'gemini-3.8-flash'
        );
        const row = await client.get('SELECT * FROM gemini_usage WHERE date = ?', '2026-12-01');
        assert.strictEqual(row.request_count, 1);

        // Re-initialize should be idempotent
        await client.initialize();
        const migRowsAfter = await client.all('SELECT version FROM schema_migrations');
        assert.strictEqual(migRowsAfter.length, 2);

        await client.close();
        passed++;
    } finally {
        try {
            fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
        } catch (cleanupErr) {
            // Best-effort temp cleanup on Windows file locks
        }
    }

    // 8. Data importer coercion & plan completeness check
    assert.strictEqual(coerceValueForPg(true, 'integer'), 1);
    assert.strictEqual(coerceValueForPg('42', 'integer'), 42);
    assert.strictEqual(coerceValueForPg(null, 'text'), null);
    assert.ok(TABLE_IMPORT_PLAN.some((t) => t.name === 'rbi_dla_directory'));
    assert.ok(TABLE_IMPORT_PLAN.some((t) => t.name === 'knowledge_base_fts' && t.targetName === 'knowledge_base_chunks'));
    passed++;

    console.log(`✅ All ${passed}/${passed} Neon DB config & migration tests passed.`);
}

if (require.main === module) {
    runNeonConfigAndMigrationTests().catch((err) => {
        console.error('❌ Test failed:', err);
        process.exit(1);
    });
}

module.exports = { runNeonConfigAndMigrationTests };

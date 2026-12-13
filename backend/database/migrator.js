const migration001 = require('./migrations/001_initial_schema');
const migration002 = require('./migrations/002_sync_legacy_and_columns');
const migration003 = require('./migrations/003_ai_expansion_phase1');
const migration004 = require('./migrations/004_ai_expansion_complete');

const MIGRATIONS = [
    migration001,
    migration002,
    migration003,
    migration004
];

async function runMigrations(db) {
    await db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL
        );
    `);

    const appliedRows = await db.all('SELECT version FROM schema_migrations');
    const appliedSet = new Set(appliedRows.map(r => r.version));

    const appliedNow = [];
    for (const migration of MIGRATIONS) {
        if (appliedSet.has(migration.version)) {
            continue;
        }

        await db.transaction(async (tx) => {
            await migration.up(tx);
            await tx.run(
                'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?) ON CONFLICT (version) DO NOTHING',
                migration.version,
                migration.name,
                new Date().toISOString()
            );
        });

        appliedNow.push(`${migration.version}_${migration.name}`);
    }

    return {
        totalMigrations: MIGRATIONS.length,
        appliedNow,
        alreadyAppliedCount: appliedSet.size
    };
}

if (require.main === module) {
    require('dotenv').config();
    const db = require('./database');
    db.initialize()
        .then((status) => {
            console.log('[MIGRATOR] Migrations complete:', status);
            return db.close();
        })
        .catch(async (err) => {
            console.error('[MIGRATOR ERROR]', err.message);
            try { await db.close(); } catch {}
            process.exit(1);
        });
}

module.exports = {
    MIGRATIONS,
    runMigrations
};

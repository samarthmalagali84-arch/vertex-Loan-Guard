const path = require('path');
const fs = require('fs');
const { Pool, types: pgTypes } = require('pg');
const { resolveDbConfig, convertPlaceholders, maskDatabaseUrl } = require('./dbConfig');
const { runMigrations } = require('./migrator');

let CachedSqliteDatabase = null;
function loadSqliteDriver() {
    if (!CachedSqliteDatabase) {
        CachedSqliteDatabase = require('better-sqlite3');
    }
    return CachedSqliteDatabase;
}

// Parse PostgreSQL int8 (COUNT(*), BIGINT) as JS numbers for parity with SQLite
pgTypes.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));

function normalizeParams(args) {
    if (args.length === 1 && Array.isArray(args[0])) {
        return args[0];
    }
    return args;
}

function shouldUsePostgresSsl(connectionString, env = process.env) {
    if (String(env.PG_SSL_REJECT_UNAUTHORIZED || '').toLowerCase() === 'false') {
        return { rejectUnauthorized: false };
    }
    try {
        const parsed = new URL(connectionString);
        const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
        if (sslMode === 'disable') return false;
        if (['localhost', '127.0.0.1', '::1'].includes(parsed.hostname) && !sslMode) {
            return false;
        }
        return { rejectUnauthorized: true };
    } catch {
        return { rejectUnauthorized: true };
    }
}

function createDatabaseClient(env = process.env) {
    const config = resolveDbConfig(env);
    let pool = null;
    let sqliteDb = null;
    let initPromise = null;
    let initialized = false;
    let sqliteTxQueue = Promise.resolve();

    function makeQueryHelpers(executor, dialect) {
        const runQuery = async (sql, params) => {
            if (dialect === 'postgres') {
                const pgSql = convertPlaceholders(sql);
                const result = await executor.query(pgSql, params);
                return result;
            }
            return null;
        };

        const get = async (sql, ...args) => {
            const params = normalizeParams(args);
            if (dialect === 'postgres') {
                const res = await runQuery(sql, params);
                return res.rows[0] || undefined;
            }
            return executor.prepare(sql).get(...params);
        };

        const all = async (sql, ...args) => {
            const params = normalizeParams(args);
            if (dialect === 'postgres') {
                const res = await runQuery(sql, params);
                return res.rows;
            }
            return executor.prepare(sql).all(...params);
        };

        const run = async (sql, ...args) => {
            const params = normalizeParams(args);
            if (dialect === 'postgres') {
                const res = await runQuery(sql, params);
                return {
                    changes: typeof res.rowCount === 'number' ? res.rowCount : 0,
                    lastInsertRowid: res.rows?.[0]?.id ?? null
                };
            }
            const info = executor.prepare(sql).run(...params);
            return {
                changes: info.changes,
                lastInsertRowid: info.lastInsertRowid
            };
        };

        const exec = async (sql) => {
            if (dialect === 'postgres') {
                await executor.query(sql);
                return;
            }
            executor.exec(sql);
        };

        const prepare = (sql) => ({
            get: (...args) => get(sql, ...args),
            all: (...args) => all(sql, ...args),
            run: (...args) => run(sql, ...args)
        });

        return { dialect, get, all, run, exec, prepare };
    }

    async function ensureConnectedRaw() {
        if (config.dialect === 'postgres') {
            if (!pool) {
                pool = new Pool({
                    connectionString: config.connectionString,
                    ssl: shouldUsePostgresSsl(config.connectionString, env),
                    max: parseInt(env.PG_POOL_MAX, 10) || 10,
                    idleTimeoutMillis: 30000,
                    connectionTimeoutMillis: parseInt(env.PG_CONNECT_TIMEOUT_MS, 10) || 10000
                });
                pool.on('error', (err) => {
                    console.error('[PG POOL ERROR]', err.message);
                });
            }

            try {
                await pool.query('SELECT 1 AS ok');
            } catch (connErr) {
                throw new Error(
                    `[DATABASE CONNECTION FAILED] Unable to connect to Neon PostgreSQL (${maskDatabaseUrl(config.connectionString)}): ${connErr.message}`
                );
            }
            return pool;
        }

        if (!sqliteDb) {
            const dataDir = path.dirname(config.sqlitePath);
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }
            const Database = loadSqliteDriver();
            sqliteDb = new Database(config.sqlitePath);
            sqliteDb.pragma('foreign_keys = ON');
        }
        return sqliteDb;
    }

    async function transaction(fn) {
        const executor = await ensureConnectedRaw();
        if (config.dialect === 'postgres') {
            const client = await executor.connect();
            try {
                await client.query('BEGIN');
                const txHelpers = makeQueryHelpers(client, 'postgres');
                const result = await fn(txHelpers);
                await client.query('COMMIT');
                return result;
            } catch (err) {
                try { await client.query('ROLLBACK'); } catch {}
                throw err;
            } finally {
                client.release();
            }
        }

        // Serialize async SQLite transactions so concurrent async handlers never nest BEGIN
        const runTx = async () => {
            executor.exec('BEGIN IMMEDIATE');
            try {
                const txHelpers = makeQueryHelpers(executor, 'sqlite');
                const result = await fn(txHelpers);
                executor.exec('COMMIT');
                return result;
            } catch (err) {
                try { executor.exec('ROLLBACK'); } catch {}
                throw err;
            }
        };

        const queued = sqliteTxQueue.then(runTx, runTx);
        sqliteTxQueue = queued.catch(() => {});
        return queued;
    }

    async function initialize() {
        if (initialized) {
            return {
                dialect: config.dialect,
                mode: config.mode,
                alreadyInitialized: true
            };
        }
        if (initPromise) return initPromise;

        initPromise = (async () => {
            await ensureConnectedRaw();

            const rawWrapper = {
                dialect: config.dialect,
                get: async (sql, ...args) => makeQueryHelpers(await ensureConnectedRaw(), config.dialect).get(sql, ...args),
                all: async (sql, ...args) => makeQueryHelpers(await ensureConnectedRaw(), config.dialect).all(sql, ...args),
                run: async (sql, ...args) => makeQueryHelpers(await ensureConnectedRaw(), config.dialect).run(sql, ...args),
                exec: async (sql) => makeQueryHelpers(await ensureConnectedRaw(), config.dialect).exec(sql),
                prepare: (sql) => makeQueryHelpers(config.dialect === 'postgres' ? pool : sqliteDb, config.dialect).prepare(sql),
                transaction
            };

            const migRes = await runMigrations(rawWrapper);
            initialized = true;

            try {
                if (config.dialect === 'postgres') {
                    const statsRow = await rawWrapper.get(`
                        SELECT
                            (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public') AS tables,
                            (SELECT COUNT(*) FROM users) AS users,
                            (SELECT COUNT(*) FROM scans) AS scans
                    `);
                    console.log(`[CANONICAL DATABASE CONNECTED]`);
                    console.log(`  Mode: ${config.mode} (Neon PostgreSQL)`);
                    console.log(`  Endpoint: ${maskDatabaseUrl(config.connectionString)}`);
                    console.log(`  Tables: ${statsRow?.tables || 0}`);
                    console.log(`  Migrations applied now: ${migRes.appliedNow.length}`);
                    console.log(`  Records: ${statsRow?.users || 0} users, ${statsRow?.scans || 0} scans`);
                } else {
                    const stats = fs.existsSync(config.sqlitePath) ? fs.statSync(config.sqlitePath) : { size: 0 };
                    const tableCountRow = await rawWrapper.get(
                        "SELECT count(*) as count FROM sqlite_master WHERE type='table'"
                    );
                    const userCountRow = await rawWrapper.get('SELECT count(*) as count FROM users');
                    const studentCountRow = await rawWrapper.get('SELECT count(*) as count FROM student_loan_applications');
                    const personalCountRow = await rawWrapper.get('SELECT count(*) as count FROM personal_loan_applications');
                    const scanCountRow = await rawWrapper.get('SELECT count(*) as count FROM scans');
                    console.log(`[CANONICAL DATABASE CONNECTED]`);
                    console.log(`  Mode: ${config.mode} (SQLite Local Development)`);
                    console.log(`  Path: ${config.sqlitePath}`);
                    console.log(`  Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB (${stats.size} bytes)`);
                    console.log(`  Tables: ${tableCountRow?.count || 0}`);
                    console.log(`  Records: ${userCountRow?.count || 0} users, ${studentCountRow?.count || 0} student enquiries, ${personalCountRow?.count || 0} personal enquiries, ${scanCountRow?.count || 0} scans`);
                }
            } catch (logErr) {
                console.warn('[DB LOG WARNING]:', logErr.message);
            }

            return {
                dialect: config.dialect,
                mode: config.mode,
                migrations: migRes
            };
        })();

        try {
            return await initPromise;
        } catch (err) {
            initPromise = null;
            throw err;
        }
    }

    async function ensureReadyExecutor() {
        if (!initialized) {
            await initialize();
        }
        return config.dialect === 'postgres' ? pool : sqliteDb;
    }

    const clientApi = {
        dialect: config.dialect,
        mode: config.mode,
        config,
        initialize,
        async healthCheck() {
            const execTarget = await ensureReadyExecutor();
            const helpers = makeQueryHelpers(execTarget, config.dialect);
            await helpers.get('SELECT 1 AS ok');
            return {
                ok: true,
                dialect: config.dialect,
                mode: config.mode
            };
        },
        async get(sql, ...args) {
            const execTarget = await ensureReadyExecutor();
            return makeQueryHelpers(execTarget, config.dialect).get(sql, ...args);
        },
        async all(sql, ...args) {
            const execTarget = await ensureReadyExecutor();
            return makeQueryHelpers(execTarget, config.dialect).all(sql, ...args);
        },
        async run(sql, ...args) {
            const execTarget = await ensureReadyExecutor();
            return makeQueryHelpers(execTarget, config.dialect).run(sql, ...args);
        },
        async exec(sql) {
            const execTarget = await ensureReadyExecutor();
            return makeQueryHelpers(execTarget, config.dialect).exec(sql);
        },
        prepare(sql) {
            return {
                get: (...args) => clientApi.get(sql, ...args),
                all: (...args) => clientApi.all(sql, ...args),
                run: (...args) => clientApi.run(sql, ...args)
            };
        },
        async transaction(fn) {
            await ensureReadyExecutor();
            return transaction(fn);
        },
        async close() {
            if (pool) {
                const p = pool;
                pool = null;
                initialized = false;
                initPromise = null;
                await p.end();
            }
            if (sqliteDb) {
                const s = sqliteDb;
                sqliteDb = null;
                initialized = false;
                initPromise = null;
                s.close();
            }
        }
    };

    return clientApi;
}

const defaultDb = createDatabaseClient(process.env);
defaultDb.createDatabaseClient = createDatabaseClient;
defaultDb.resolveDbConfig = resolveDbConfig;

module.exports = defaultDb;

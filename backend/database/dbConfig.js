const path = require('path');

/**
 * Resolves the active database configuration strictly from environment variables.
 *
 * Rules:
 * 1. In production (NODE_ENV === 'production'):
 *    - MUST use Neon PostgreSQL via DATABASE_URL.
 *    - NEVER silently falls back to SQLite.
 *    - Rejects explicit DB_CLIENT=sqlite.
 *    - Rejects missing or non-Postgres DATABASE_URL.
 * 2. In non-production (development / test):
 *    - Explicit DB_CLIENT ('postgres' | 'neon' | 'sqlite') takes precedence.
 *    - Otherwise uses 'postgres' if DATABASE_URL is set, or explicit 'sqlite' locally.
 */
function resolveDbConfig(env = process.env) {
    const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
    const isProduction = nodeEnv === 'production';
    const explicitClient = String(env.DB_CLIENT || '').trim().toLowerCase();
    const rawDatabaseUrl = String(env.DATABASE_URL || '').trim();

    if (isProduction) {
        if (explicitClient === 'sqlite') {
            throw new Error(
                '[DB CONFIG ERROR] SQLite is not permitted in production (NODE_ENV=production). ' +
                'Configure a valid Neon PostgreSQL DATABASE_URL.'
            );
        }

        if (!rawDatabaseUrl) {
            throw new Error(
                '[DB CONFIG ERROR] DATABASE_URL is missing in production (NODE_ENV=production). ' +
                'Production requires a Neon PostgreSQL connection string and will not fall back to SQLite.'
            );
        }

        if (!/^postgres(ql)?:\/\//i.test(rawDatabaseUrl)) {
            throw new Error(
                '[DB CONFIG ERROR] DATABASE_URL must be a valid PostgreSQL connection URI (postgres:// or postgresql://).'
            );
        }

        if (/USER:PASSWORD@HOST\.neon\.tech/i.test(rawDatabaseUrl) || rawDatabaseUrl.includes('<')) {
            throw new Error(
                '[DB CONFIG ERROR] DATABASE_URL appears to be an unconfigured placeholder. Set your real Neon PostgreSQL connection string.'
            );
        }

        return {
            dialect: 'postgres',
            mode: 'PRODUCTION_NEON_POSTGRES',
            nodeEnv,
            connectionString: rawDatabaseUrl
        };
    }

    // Non-production explicit override
    if (explicitClient === 'postgres' || explicitClient === 'neon') {
        if (!rawDatabaseUrl) {
            throw new Error(
                `[DB CONFIG ERROR] DB_CLIENT=${explicitClient} requires DATABASE_URL to be set.`
            );
        }
        if (!/^postgres(ql)?:\/\//i.test(rawDatabaseUrl)) {
            throw new Error(
                '[DB CONFIG ERROR] DATABASE_URL must be a valid PostgreSQL connection URI (postgres:// or postgresql://).'
            );
        }
        return {
            dialect: 'postgres',
            mode: 'DEV_NEON_POSTGRES',
            nodeEnv,
            connectionString: rawDatabaseUrl
        };
    }

    if (explicitClient === 'sqlite') {
        const sqlitePath = path.resolve(
            env.DB_PATH || env.DATABASE_PATH || path.join(__dirname, '../../data/loanguard.db')
        );
        return {
            dialect: 'sqlite',
            mode: 'LOCAL_SQLITE_EXPLICIT',
            nodeEnv,
            sqlitePath
        };
    }

    if (rawDatabaseUrl) {
        if (!/^postgres(ql)?:\/\//i.test(rawDatabaseUrl)) {
            throw new Error(
                '[DB CONFIG ERROR] DATABASE_URL is set but is not a valid PostgreSQL connection URI (postgres:// or postgresql://).'
            );
        }
        return {
            dialect: 'postgres',
            mode: 'DEV_NEON_POSTGRES',
            nodeEnv,
            connectionString: rawDatabaseUrl
        };
    }

    const sqlitePath = path.resolve(
        env.DB_PATH || env.DATABASE_PATH || path.join(__dirname, '../../data/loanguard.db')
    );
    return {
        dialect: 'sqlite',
        mode: 'LOCAL_SQLITE_DEV',
        nodeEnv,
        sqlitePath
    };
}

/**
 * Converts SQLite-style '?' parameter placeholders into PostgreSQL '$1, $2, ...'
 * while ignoring '?' characters inside single-quoted string literals or comments.
 */
function convertPlaceholders(sql) {
    if (!sql || typeof sql !== 'string' || !sql.includes('?')) {
        return sql;
    }

    let out = '';
    let paramIndex = 1;
    let inSingleQuote = false;
    let inDoubleQuote = false;
    let inLineComment = false;
    let inBlockComment = false;

    for (let i = 0; i < sql.length; i++) {
        const ch = sql[i];
        const next = sql[i + 1];

        if (inLineComment) {
            out += ch;
            if (ch === '\n') inLineComment = false;
            continue;
        }

        if (inBlockComment) {
            out += ch;
            if (ch === '*' && next === '/') {
                out += '/';
                i++;
                inBlockComment = false;
            }
            continue;
        }

        if (!inSingleQuote && !inDoubleQuote) {
            if (ch === '-' && next === '-') {
                out += '--';
                i++;
                inLineComment = true;
                continue;
            }
            if (ch === '/' && next === '*') {
                out += '/*';
                i++;
                inBlockComment = true;
                continue;
            }
        }

        if (ch === "'" && !inDoubleQuote) {
            out += ch;
            if (inSingleQuote && next === "'") {
                out += "'";
                i++;
            } else {
                inSingleQuote = !inSingleQuote;
            }
            continue;
        }

        if (ch === '"' && !inSingleQuote) {
            out += ch;
            inDoubleQuote = !inDoubleQuote;
            continue;
        }

        if (ch === '?' && !inSingleQuote && !inDoubleQuote) {
            out += `$${paramIndex++}`;
        } else {
            out += ch;
        }
    }

    return out;
}

/**
 * Masks credentials in PostgreSQL URL for safe logging.
 */
function maskDatabaseUrl(url) {
    if (!url) return '';
    try {
        const u = new URL(url);
        if (u.password) u.password = '****';
        return u.toString();
    } catch {
        return 'postgresql://****';
    }
}

module.exports = {
    resolveDbConfig,
    convertPlaceholders,
    maskDatabaseUrl
};

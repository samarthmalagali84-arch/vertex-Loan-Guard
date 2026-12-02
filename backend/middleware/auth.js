const db = require('../database/database');

/**
 * Middleware to authenticate requests via session token
 * Accepts: 'Authorization: Bearer <token>' or 'x-auth-token: <token>'
 */
async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization || req.headers['x-auth-token'] || '';
    let token = '';

    if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7).trim();
    } else {
        token = authHeader.trim();
    }

    if (!token) {
        return res.status(401).json({
            error: 'UNAUTHORIZED',
            message: 'Authentication required. Please log in to view or manage your private applications.'
        });
    }

    try {
        const nowIso = new Date().toISOString();
        const session = await db.get(`
            SELECT s.token, s.user_id, s.expires_at,
                   u.first_name, u.middle_name, u.last_name, u.email,
                   u.mobile_number, u.age, u.occupation
            FROM user_sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.token = ? AND s.expires_at > ?
        `, token, nowIso);

        if (!session) {
            return res.status(401).json({
                error: 'SESSION_EXPIRED',
                message: 'Your session has expired or is invalid. Please log in again.'
            });
        }

        req.user = {
            id: session.user_id,
            firstName: session.first_name,
            middleName: session.middle_name,
            lastName: session.last_name,
            fullName: [session.first_name, session.middle_name, session.last_name].filter(Boolean).join(' '),
            email: session.email,
            mobileNumber: session.mobile_number,
            age: session.age,
            occupation: session.occupation
        };
        req.sessionToken = token;
        next();
    } catch (err) {
        return res.status(500).json({ error: 'AUTH_ERROR', message: err.message });
    }
}

/**
 * Optional authentication middleware:
 * Populates req.user if a valid token is provided, otherwise req.user = null without failing.
 */
async function optionalAuth(req, res, next) {
    const authHeader = req.headers.authorization || req.headers['x-auth-token'] || '';
    let token = '';

    if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7).trim();
    } else {
        token = authHeader.trim();
    }

    if (!token) {
        req.user = null;
        return next();
    }

    try {
        const nowIso = new Date().toISOString();
        const session = await db.get(`
            SELECT s.token, s.user_id, s.expires_at,
                   u.first_name, u.middle_name, u.last_name, u.email,
                   u.mobile_number, u.age, u.occupation
            FROM user_sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.token = ? AND s.expires_at > ?
        `, token, nowIso);

        if (session) {
            req.user = {
                id: session.user_id,
                firstName: session.first_name,
                middleName: session.middle_name,
                lastName: session.last_name,
                fullName: [session.first_name, session.middle_name, session.last_name].filter(Boolean).join(' '),
                email: session.email,
                mobileNumber: session.mobile_number,
                age: session.age,
                occupation: session.occupation
            };
            req.sessionToken = token;
        } else {
            req.user = null;
        }
    } catch {
        req.user = null;
    }

    next();
}

module.exports = { requireAuth, optionalAuth };

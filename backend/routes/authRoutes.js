const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../database/database');
const { requireAuth } = require('../middleware/auth');

/**
 * Hash password securely with scrypt
 */
function hashPassword(password, salt) {
    if (!salt) {
        salt = crypto.randomBytes(16).toString('hex');
    }
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, key] = storedHash.split(':');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(hash, 'hex'));
}

/**
 * POST /api/auth/signup
 */
router.post('/signup', async (req, res) => {
    try {
        const {
            firstName,
            middleName,
            lastName,
            email,
            mobileNumber,
            age,
            occupation,
            password,
            confirmPassword,
            consent
        } = req.body || {};

        // Validation
        if (!firstName || !lastName || !email || !password) {
            return res.status(400).json({
                error: 'MISSING_FIELDS',
                message: 'First name, last name, email address, and password are required.'
            });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return res.status(400).json({
                error: 'INVALID_EMAIL',
                message: 'Please provide a valid email address.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: 'WEAK_PASSWORD',
                message: 'Password must be at least 8 characters long.'
            });
        }

        if (confirmPassword && password !== confirmPassword) {
            return res.status(400).json({
                error: 'PASSWORD_MISMATCH',
                message: 'Password and confirm password do not match.'
            });
        }

        if (consent !== true && consent !== 'true' && consent !== 1) {
            return res.status(400).json({
                error: 'CONSENT_REQUIRED',
                message: 'You must agree to the Terms of Service and Privacy Policy to create an account.'
            });
        }

        // Check duplicate
        const existing = await db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
        if (existing) {
            return res.status(409).json({
                error: 'ACCOUNT_EXISTS',
                message: 'An account with this email address already exists. Please log in instead.'
            });
        }

        const userId = 'usr_' + crypto.randomUUID();
        const passwordHash = hashPassword(password);
        const createdAt = new Date().toISOString();

        await db.prepare(`
            INSERT INTO users (
                id, first_name, middle_name, last_name, email,
                mobile_number, age, occupation, password_hash, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            userId,
            String(firstName).trim(),
            middleName ? String(middleName).trim() : null,
            String(lastName).trim(),
            cleanEmail,
            mobileNumber ? String(mobileNumber).trim() : null,
            age ? Number(age) : null,
            occupation ? String(occupation).trim() : null,
            passwordHash,
            createdAt
        );

        // Generate session token (valid 30 days)
        const sessionToken = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

        await db.prepare(`
            INSERT INTO user_sessions (token, user_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
        `).run(sessionToken, userId, expiresAt, createdAt);

        const safeUser = {
            id: userId,
            firstName: String(firstName).trim(),
            middleName: middleName ? String(middleName).trim() : null,
            lastName: String(lastName).trim(),
            fullName: [firstName, middleName, lastName].filter(Boolean).join(' ').trim(),
            email: cleanEmail,
            mobileNumber: mobileNumber || null,
            age: age ? Number(age) : null,
            occupation: occupation || null,
            createdAt
        };

        return res.status(201).json({
            success: true,
            message: 'Account registered successfully.',
            token: sessionToken,
            user: safeUser
        });

    } catch (err) {
        return res.status(500).json({ error: 'SIGNUP_FAILED', message: err.message });
    }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
    try {
        const { email, password, rememberMe } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({
                error: 'MISSING_CREDENTIALS',
                message: 'Please provide both your email address and password.'
            });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const user = await db.prepare(`
            SELECT id, first_name, middle_name, last_name, email,
                   mobile_number, age, occupation, password_hash, created_at
            FROM users
            WHERE LOWER(email) = ?
        `).get(cleanEmail);

        if (!user || !verifyPassword(password, user.password_hash)) {
            return res.status(401).json({
                error: 'INVALID_CREDENTIALS',
                message: 'Invalid email address or password. Please verify your credentials.'
            });
        }

        // Validity: 30 days or 90 days if rememberMe
        const durationDays = rememberMe ? 90 : 30;
        const sessionToken = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
        const createdAt = new Date().toISOString();

        await db.prepare(`
            INSERT INTO user_sessions (token, user_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
        `).run(sessionToken, user.id, expiresAt, createdAt);

        const safeUser = {
            id: user.id,
            firstName: user.first_name,
            middleName: user.middle_name,
            lastName: user.last_name,
            fullName: [user.first_name, user.middle_name, user.last_name].filter(Boolean).join(' ').trim(),
            email: user.email,
            mobileNumber: user.mobile_number,
            age: user.age,
            occupation: user.occupation,
            createdAt: user.created_at
        };

        return res.json({
            success: true,
            message: 'Logged in successfully.',
            token: sessionToken,
            user: safeUser
        });

    } catch (err) {
        return res.status(500).json({ error: 'LOGIN_FAILED', message: err.message });
    }
});

/**
 * GET /api/auth/me
 */
router.get('/me', requireAuth, (req, res) => {
    return res.json({
        success: true,
        user: req.user
    });
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', async (req, res) => {
    try {
        const authHeader = req.headers.authorization || req.headers['x-auth-token'] || '';
        let token = '';
        if (authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7).trim();
        } else {
            token = authHeader.trim();
        }

        if (token) {
            await db.prepare('DELETE FROM user_sessions WHERE token = ?').run(token);
        }

        return res.json({
            success: true,
            message: 'Logged out successfully.'
        });
    } catch (err) {
        return res.status(500).json({ error: 'LOGOUT_FAILED', message: err.message });
    }
});

/**
 * PATCH /api/auth/profile
 * Updates authenticated user's profile fields safely.
 */
router.patch('/profile', requireAuth, async (req, res) => {
    try {
        const { firstName, middleName, lastName, mobileNumber, age, occupation } = req.body || {};

        if (!firstName || !lastName) {
            return res.status(400).json({
                error: 'MISSING_FIELDS',
                message: 'First name and last name are required.'
            });
        }

        const cleanFirst = String(firstName).trim().slice(0, 100);
        const cleanMiddle = middleName ? String(middleName).trim().slice(0, 100) : null;
        const cleanLast = String(lastName).trim().slice(0, 100);
        const cleanMobile = mobileNumber ? String(mobileNumber).trim().slice(0, 30) : null;
        const parsedAge = age !== undefined && age !== null && String(age).trim() !== '' ? Number(age) : null;
        if (parsedAge !== null && (!Number.isFinite(parsedAge) || parsedAge < 13 || parsedAge > 120)) {
            return res.status(400).json({
                error: 'INVALID_AGE',
                message: 'Please provide a valid age between 13 and 120.'
            });
        }
        const cleanOccupation = occupation ? String(occupation).trim().slice(0, 100) : null;

        await db.prepare(`
            UPDATE users
            SET first_name = ?, middle_name = ?, last_name = ?, mobile_number = ?, age = ?, occupation = ?
            WHERE id = ?
        `).run(cleanFirst, cleanMiddle, cleanLast, cleanMobile, parsedAge, cleanOccupation, req.user.id);

        return res.json({
            success: true,
            message: 'Profile updated successfully.',
            user: {
                id: req.user.id,
                firstName: cleanFirst,
                middleName: cleanMiddle,
                lastName: cleanLast,
                fullName: [cleanFirst, cleanMiddle, cleanLast].filter(Boolean).join(' ').trim(),
                email: req.user.email,
                mobileNumber: cleanMobile,
                age: parsedAge,
                occupation: cleanOccupation
            }
        });
    } catch (err) {
        return res.status(500).json({ error: 'PROFILE_UPDATE_FAILED', message: err.message });
    }
});

/**
 * POST /api/auth/change-password
 * Verifies current password and updates stored password hash for the signed-in user.
 */
router.post('/change-password', requireAuth, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                error: 'MISSING_FIELDS',
                message: 'Current password and new password are required.'
            });
        }

        if (String(newPassword).length < 8) {
            return res.status(400).json({
                error: 'WEAK_PASSWORD',
                message: 'New password must be at least 8 characters long.'
            });
        }

        const userRow = await db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(req.user.id);
        if (!userRow || !verifyPassword(String(currentPassword), userRow.password_hash)) {
            return res.status(401).json({
                error: 'INVALID_PASSWORD',
                message: 'Current password is incorrect.'
            });
        }

        const newHash = hashPassword(String(newPassword));
        await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, req.user.id);

        return res.json({
            success: true,
            message: 'Password updated successfully.'
        });
    } catch (err) {
        return res.status(500).json({ error: 'PASSWORD_CHANGE_FAILED', message: err.message });
    }
});

/**
 * POST /api/auth/forgot-password
 */
router.post('/forgot-password', (req, res) => {
    const { email } = req.body || {};
    if (!email) {
        return res.status(400).json({ error: 'EMAIL_REQUIRED', message: 'Please provide your registered email.' });
    }
    return res.json({
        success: true,
        message: 'If an account exists with this email address, password reset instructions have been dispatched.'
    });
});

module.exports = router;

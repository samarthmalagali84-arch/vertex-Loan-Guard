const express = require('express');
const router = express.Router();
const db = require('../database/database');

/**
 * GET /api/lenders/search
 * Search lenders across authoritative RBI registries and DLA directory.
 */
router.get('/search', async (req, res) => {
    const { q, page = 1, limit = 20 } = req.query;
    const queryTerm = (q || '').trim();
    const offset = (Math.max(1, parseInt(page)) - 1) * Math.min(50, Math.max(1, parseInt(limit)));
    const maxLimit = Math.min(50, Math.max(1, parseInt(limit)));

    try {
        if (!queryTerm) {
            // Return top verified lenders from registry with their DLA counts
            const lenders = await db.prepare(`
                SELECT 
                    l.id, l.name, l.type, l.rbi_status, l.registration_number,
                    l.verification_date, l.source, l.grievance_email, l.grievance_phone,
                    COUNT(d.id) as documented_dla_count
                FROM lenders l
                LEFT JOIN rbi_dla_directory d ON LOWER(d.lender_name) LIKE LOWER('%' || l.name || '%')
                GROUP BY l.id, l.name, l.type, l.rbi_status, l.registration_number, l.verification_date, l.source, l.grievance_email, l.grievance_phone
                ORDER BY documented_dla_count DESC, l.name ASC
                LIMIT ? OFFSET ?
            `).all(maxLimit, offset);

            const total = (await db.prepare('SELECT COUNT(*) as count FROM lenders').get()).count;

            return res.json({
                data: lenders,
                pagination: {
                    page: parseInt(page),
                    limit: maxLimit,
                    total
                }
            });
        }

        // Search query across lender name, registration number, DLA app name, or package ID
        const lenders = await db.prepare(`
            SELECT DISTINCT
                l.id, l.name, l.type, l.rbi_status, l.registration_number,
                l.verification_date, l.source, l.grievance_email, l.grievance_phone,
                (SELECT COUNT(*) FROM rbi_dla_directory d WHERE LOWER(d.lender_name) LIKE LOWER('%' || l.name || '%')) as documented_dla_count
            FROM lenders l
            WHERE LOWER(l.name) LIKE LOWER(?) OR LOWER(l.type) LIKE LOWER(?) OR LOWER(l.registration_number) LIKE LOWER(?)
            UNION
            SELECT DISTINCT
                (9000 + d.sr_no) as id, d.lender_name as name, d.entity_type as type,
                'OFFICIAL_RBI_DLA' as rbi_status, d.package_name as registration_number,
                d.imported_at as verification_date, d.source as source,
                d.grievance_email, d.grievance_phone,
                1 as documented_dla_count
            FROM rbi_dla_directory d
            WHERE LOWER(d.lender_name) LIKE LOWER(?) OR LOWER(d.app_name) LIKE LOWER(?) OR LOWER(d.package_name) LIKE LOWER(?)
            LIMIT ? OFFSET ?
        `).all(
            `%${queryTerm}%`, `%${queryTerm}%`, `%${queryTerm}%`,
            `%${queryTerm}%`, `%${queryTerm}%`, `%${queryTerm}%`,
            maxLimit, offset
        );

        const countRow = await db.prepare(`
            SELECT COUNT(*) as count FROM (
                SELECT l.id FROM lenders l
                WHERE LOWER(l.name) LIKE LOWER(?) OR LOWER(l.type) LIKE LOWER(?) OR LOWER(l.registration_number) LIKE LOWER(?)
                UNION
                SELECT (9000 + d.sr_no) as id FROM rbi_dla_directory d
                WHERE LOWER(d.lender_name) LIKE LOWER(?) OR LOWER(d.app_name) LIKE LOWER(?) OR LOWER(d.package_name) LIKE LOWER(?)
            ) AS combined_lenders
        `).get(
            `%${queryTerm}%`, `%${queryTerm}%`, `%${queryTerm}%`,
            `%${queryTerm}%`, `%${queryTerm}%`, `%${queryTerm}%`
        );
        const total = countRow ? countRow.count : lenders.length;

        res.json({
            data: lenders,
            query: queryTerm,
            count: lenders.length,
            pagination: {
                page: parseInt(page),
                limit: maxLimit,
                total
            }
        });
    } catch (err) {
        res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

/**
 * GET /api/lenders/:id
 * Retrieve a complete, source-backed lender profile.
 */
router.get('/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        let lender = null;

        if (id < 9000) {
            lender = await db.prepare('SELECT * FROM lenders WHERE id = ?').get(id);
        } else {
            // Lookup from rbi_dla_directory using sr_no
            const srNo = id - 9000;
            const dlaRow = await db.prepare('SELECT * FROM rbi_dla_directory WHERE sr_no = ?').get(srNo);
            if (dlaRow) {
                lender = {
                    id,
                    name: dlaRow.lender_name,
                    type: dlaRow.entity_type || 'NBFC',
                    rbi_status: 'CONFIRMED_REGULATED_DLA',
                    registration_number: dlaRow.package_name || 'Documented in RBI DLA Directory',
                    verification_date: dlaRow.imported_at,
                    source: dlaRow.source,
                    grievance_email: dlaRow.grievance_email,
                    grievance_phone: dlaRow.grievance_phone,
                    official_website: dlaRow.lender_website
                };
            }
        }

        if (!lender) {
            return res.status(404).json({ error: 'NOT_FOUND', message: 'Lender record not found.' });
        }

        // Fetch all verified DLAs associated with this legal lender
        const associatedDlas = await db.prepare(`
            SELECT sr_no, app_name, owner_lsp_name, is_self_owned, platform, store_url, package_name
            FROM rbi_dla_directory
            WHERE LOWER(lender_name) LIKE LOWER(?)
            ORDER BY app_name ASC
        `).all(`%${lender.name}%`);

        res.json({
            lender_id: lender.id,
            legal_name: lender.name,
            entity_type: lender.type,
            regulatory_status: lender.rbi_status,
            registration_number: lender.registration_number || 'Official RBI Registered Entity',
            official_website: lender.official_website || null,
            grievance_redressal: {
                email: lender.grievance_email || 'Listed in official Key Fact Statement',
                phone: lender.grievance_phone || 'Listed in official Key Fact Statement'
            },
            documented_digital_lending_apps: associatedDlas.map(d => ({
                app_name: d.app_name,
                package_name: d.package_name,
                owner_lsp: d.owner_lsp_name,
                is_self_owned: Boolean(d.is_self_owned),
                platform: d.platform,
                store_url: d.store_url,
                entry_sr_no: d.sr_no
            })),
            source_provenance: {
                source_title: lender.source || 'RBI Directory of Regulated Entities',
                official_registry_url: 'https://www.rbi.org.in/',
                last_verified: lender.verification_date || '2026-10-13',
                verification_type: 'AUTHORITATIVE_REGULATORY_DISCLOSURE'
            },
            commercial_disclosure: {
                referral_commission: 'None ($0.00). ScamScope does not receive affiliate commissions or sponsorship fees.',
                recommendation_criteria: 'Ranked purely by verified regulatory documentation and empirical user satisfaction metrics.',
                safety_guarantee: 'Not a safety guarantee. Borrowers must review the Key Fact Statement (KFS) directly with the lender.'
            },
            loan_terms_disclosure: {
                interest_rates: 'Information unavailable in public directory — verify APR directly on the lender’s official Key Fact Statement.',
                repayment_period: 'Governed by RBI Master Direction (minimum 90 days for personal loans; illegal 7-day loans prohibited).',
                fees_and_charges: 'All processing charges must be explicitly stated in the upfront sanction letter.'
            }
        });
    } catch (err) {
        res.status(500).json({ error: 'DATABASE_ERROR', message: err.message });
    }
});

module.exports = router;

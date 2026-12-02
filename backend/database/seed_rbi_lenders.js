const fs = require('fs');
const path = require('path');

async function seedRbiLenders(db) {
    try {
        const lendersJsonPath = path.join(__dirname, '../../ml_engine/data/authoritative/rbi_regulated_lenders.json');
        if (!fs.existsSync(lendersJsonPath)) return;

        const rawData = fs.readFileSync(lendersJsonPath, 'utf8');
        const lenders = JSON.parse(rawData);

        const existingTotalRow = await db.get('SELECT COUNT(*) as count FROM lenders');
        if (existingTotalRow && existingTotalRow.count >= lenders.length) {
            return;
        }

        const checkSql = 'SELECT COUNT(*) as count FROM lenders WHERE registration_number = ?';
        const insertSql = `
            INSERT INTO lenders (
                name, type, rbi_status, registration_number, 
                verification_date, source, grievance_email, grievance_phone
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

        await db.transaction(async (tx) => {
            for (const item of lenders) {
                const existing = await tx.get(checkSql, item.license_number);
                if (!existing || existing.count === 0) {
                    await tx.run(
                        insertSql,
                        item.name,
                        item.type,
                        item.rbi_status,
                        item.license_number,
                        item.verification_date,
                        item.source_url,
                        item.grievance_email || null,
                        item.grievance_phone || null
                    );
                }
            }
        });

        const totalRow = await db.get('SELECT count(*) as count FROM lenders');
        console.log(`[SEED] Seeded authoritative RBI lenders into database. Total count now:`, totalRow?.count || 0);
    } catch (err) {
        console.error('[SEED] Error seeding RBI lenders:', err.message);
    }
}

module.exports = seedRbiLenders;

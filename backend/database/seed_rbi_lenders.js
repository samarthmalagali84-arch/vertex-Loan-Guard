const fs = require('fs');
const path = require('path');

function seedRbiLenders(db) {
    try {
        const lendersJsonPath = path.join(__dirname, '../../ml_engine/data/authoritative/rbi_regulated_lenders.json');
        if (!fs.existsSync(lendersJsonPath)) return;

        const rawData = fs.readFileSync(lendersJsonPath, 'utf8');
        const lenders = JSON.parse(rawData);

        const checkStmt = db.prepare('SELECT COUNT(*) as count FROM lenders WHERE registration_number = ?');
        const insertStmt = db.prepare(`
            INSERT INTO lenders (
                name, type, rbi_status, registration_number, 
                verification_date, source, grievance_email, grievance_phone
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const insertTx = db.transaction((items) => {
            for (const item of items) {
                const existing = checkStmt.get(item.license_number);
                if (!existing || existing.count === 0) {
                    insertStmt.run(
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

        insertTx(lenders);
        console.log(`[SEED] Seeded authoritative RBI lenders into database. Total count now:`, db.prepare('SELECT count(*) as count FROM lenders').get().count);
    } catch (err) {
        console.error('[SEED] Error seeding RBI lenders:', err.message);
    }
}

module.exports = seedRbiLenders;

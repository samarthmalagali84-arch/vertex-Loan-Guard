const db = require('../backend/database/database');

console.log('=== 1. rbi_dla_directory schema & records ===');
const dlaCols = db.prepare("PRAGMA table_info(rbi_dla_directory)").all();
console.log('DLA cols:', dlaCols.map(c => c.name));
const dlaRows = db.prepare("SELECT * FROM rbi_dla_directory WHERE LOWER(app_name) LIKE '%kreditbee%' OR LOWER(package_name) LIKE '%kreditbee%'").all();
console.log('DLA rows for kreditbee:', dlaRows);

console.log('\n=== 2. rbi_lenders schema & records ===');
const lenderCols = db.prepare("PRAGMA table_info(rbi_lenders)").all();
console.log('Lender cols:', lenderCols.map(c => c.name));
const lenderRows = db.prepare("SELECT * FROM rbi_lenders WHERE LOWER(name) LIKE '%krazybee%' OR LOWER(name) LIKE '%kreditbee%'").all();
console.log('Lender rows for krazybee/kreditbee:', lenderRows);

console.log('\n=== 3. partners schema & records ===');
const partnerCols = db.prepare("PRAGMA table_info(partners)").all();
console.log('Partner cols:', partnerCols.map(c => c.name));
const partnerRows = db.prepare("SELECT * FROM partners WHERE LOWER(name) LIKE '%kreditbee%' OR LOWER(name) LIKE '%krazybee%'").all();
console.log('Partner rows for kreditbee:', partnerRows);

console.log('\n=== 4. Check if website column or URL search matches anything in DB ===');
const allTables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
for (const t of allTables) {
    const cols = db.prepare(`PRAGMA table_info(${t.name})`).all().map(c => c.name);
    const urlCols = cols.filter(c => c.includes('url') || c.includes('web') || c.includes('site') || c.includes('domain'));
    if (urlCols.length > 0) {
        for (const col of urlCols) {
            try {
                const hits = db.prepare(`SELECT * FROM ${t.name} WHERE LOWER(${col}) LIKE '%kreditbee%'`).all();
                if (hits.length > 0) {
                    console.log(`Table ${t.name}, col ${col} matched ${hits.length} rows:`, hits);
                }
            } catch(e) {}
        }
    }
}

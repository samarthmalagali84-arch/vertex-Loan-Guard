const path = require('path');
const db = require('../backend/database/database');

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC").all();

console.log('=== VERTEX DATABASE AUDIT ===');
console.log('Total Tables Found:', tables.length);

for (const t of tables) {
    const info = db.prepare(`PRAGMA table_info(${t.name})`).all();
    const count = db.prepare(`SELECT COUNT(*) as c FROM ${t.name}`).get().c;
    console.log(`\nTable: [${t.name}] | Rows: ${count}`);
    console.log('Columns: ' + info.map(c => `${c.name} (${c.type})`).join(', '));
}

const db = require('../backend/database/database');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log("Database tables and row counts:");
for (const t of tables) {
    if (t.name.startsWith('sqlite_')) continue;
    const r = db.prepare(`SELECT count(*) as count FROM ${t.name}`).get();
    console.log(`- ${t.name}: ${r.count} rows`);
}

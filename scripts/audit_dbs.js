const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

console.log('=== DATA/LOANGUARD.DB ===');
try {
  const p1 = path.resolve('data/loanguard.db');
  console.log('Resolved Path:', p1);
  const db1 = new Database(p1);
  const tables1 = db1.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  console.log('Tables:', tables1.map(t => t.name).join(', '));
  for (const t of ['users', 'user_sessions', 'student_loan_applications', 'personal_loan_applications', 'loan_applications', 'scans', 'partner_offers']) {
    try {
      const count = db1.prepare(`SELECT COUNT(*) as c FROM ${t}`).get().c;
      console.log(`  ${t}: ${count}`);
    } catch(e) { console.log(`  ${t}: ERROR ${e.message}`); }
  }
} catch(e) { console.log('Error opening data/loanguard.db:', e.message); }

console.log('\n=== BACKEND/DATABASE/LOANGUARD.DB ===');
try {
  const p2 = path.resolve('backend/database/loanguard.db');
  console.log('Resolved Path:', p2);
  const db2 = new Database(p2);
  const tables2 = db2.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  console.log('Tables:', tables2.map(t => t.name).join(', '));
  for (const t of ['users', 'user_sessions', 'student_loan_applications', 'personal_loan_applications', 'loan_applications', 'scans', 'partner_offers']) {
    try {
      const count = db2.prepare(`SELECT COUNT(*) as c FROM ${t}`).get().c;
      console.log(`  ${t}: ${count}`);
    } catch(e) { console.log(`  ${t}: ERROR ${e.message}`); }
  }
} catch(e) { console.log('Error opening backend/database/loanguard.db:', e.message); }

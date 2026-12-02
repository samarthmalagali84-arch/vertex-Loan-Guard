const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve('data/loanguard.db');
console.log('Connecting to:', dbPath);

const db = new Database(dbPath, { readonly: true });
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();

console.log('Total tables in canonical database:', tables.length);
console.log('----------------------------------------------------');
let totalRows = 0;
for (const t of tables) {
  try {
    const c = db.prepare('SELECT count(*) as c FROM [' + t.name + ']').get().c;
    console.log(t.name.padEnd(32), ':', String(c).padStart(6), 'rows');
    totalRows += c;
  } catch(e) {
    console.log(t.name.padEnd(32), ':', 'ERROR (' + e.message + ')');
  }
}
console.log('----------------------------------------------------');
console.log('Total rows across all tables:', totalRows);

console.log('\n--- SAMPLE USERS (First 5 of 10) ---');
const users = db.prepare('SELECT id, first_name, last_name, email, mobile_number, created_at FROM users LIMIT 5').all();
console.table(users);

console.log('\n--- LATEST SCANS (First 5 of 240) ---');
const scans = db.prepare('SELECT id, app_name, risk_score, risk_band, created_at FROM scans ORDER BY created_at DESC LIMIT 5').all();
console.table(scans);

console.log('\n--- STUDENT LOAN APPLICATIONS (First 3 of 10) ---');
const studentApps = db.prepare('SELECT id, applicant_name, course_name, requested_amount, status FROM student_loan_applications LIMIT 3').all();
console.table(studentApps);

console.log('\n--- PERSONAL LOAN APPLICATIONS (First 3 of 4) ---');
const personalApps = db.prepare('SELECT id, applicant_name, monthly_income, requested_amount, status FROM personal_loan_applications LIMIT 3').all();
console.table(personalApps);

console.log('\n--- AUTHORITATIVE LENDERS & DIRECTORY ---');
const lenders = db.prepare('SELECT count(*) as c FROM lenders').get().c;
console.log('Lenders in lenders table:', lenders);
const rbiDla = db.prepare('SELECT count(*) as c FROM rbi_dla_directory').get().c;
console.log('Lenders in rbi_dla_directory:', rbiDla);

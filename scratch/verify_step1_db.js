const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.resolve(__dirname, '../data/loanguard.db');

console.log('=== TASK 1: DATABASE EXISTENCE & PATH CHECK ===');
console.log('Configured DB Path:', dbPath);
console.log('Exists on disk:', fs.existsSync(dbPath));

if (fs.existsSync(dbPath)) {
  const stats = fs.statSync(dbPath);
  console.log('File Size (bytes):', stats.size);
  console.log('Last Modified:', stats.mtime.toISOString());
}

const db = new Database(dbPath, { readonly: true });

console.log('\n=== TASK 2: LIVE USER & LOAN RECORDS (SQL QUERY) ===');
const users = db.prepare('SELECT id, first_name, last_name, email, age, occupation, created_at FROM users').all();
console.log(`Total Users in [users]: ${users.length}`);
users.forEach((u, i) => {
  console.log(`  User #${i + 1}: ID=${u.id} | Email=${u.email} | Name=${u.first_name} ${u.last_name} | Created=${u.created_at}`);
});

const sessions = db.prepare('SELECT token, user_id, expires_at, created_at FROM user_sessions').all();
console.log(`Total Active Sessions in [user_sessions]: ${sessions.length}`);
sessions.forEach((s, i) => {
  console.log(`  Session #${i + 1}: Token=${s.token.substring(0, 16)}... | UserID=${s.user_id} | Expires=${s.expires_at}`);
});

console.log('\n=== TASK 5: AUDIT STUDENT & LOAN TABLES FOR OVERLAPS ===');
const studentRequests = db.prepare('SELECT * FROM student_requests').all();
console.log(`Rows in [student_requests]: ${studentRequests.length}`);
studentRequests.forEach(r => console.log('  [student_requests]:', r.id, r.application_id, r.name, r.college, r.requested_amount, r.status));

const loanApps = db.prepare('SELECT * FROM loan_applications').all();
console.log(`Rows in [loan_applications]: ${loanApps.length}`);
loanApps.forEach(r => console.log('  [loan_applications]:', r.application_id, r.loan_type, r.applicant_name, r.requested_amount, r.status, 'User:', r.user_id));

const studentLoanApps = db.prepare('SELECT * FROM student_loan_applications').all();
console.log(`Rows in [student_loan_applications]: ${studentLoanApps.length}`);
studentLoanApps.forEach(r => console.log('  [student_loan_applications]:', r.id, r.applicant_name, r.college, r.requested_amount, r.status, 'User:', r.user_id));

const personalLoanApps = db.prepare('SELECT * FROM personal_loan_applications').all();
console.log(`Rows in [personal_loan_applications]: ${personalLoanApps.length}`);
personalLoanApps.forEach(r => console.log('  [personal_loan_applications]:', r.id, r.applicant_name, r.requested_amount, r.monthly_income, r.status, 'User:', r.user_id));

db.close();

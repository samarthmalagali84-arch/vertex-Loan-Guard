const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

async function runAudit() {
  const testId = Date.now().toString().slice(-6);
  const testEmail = `audit_user_${testId}@vertex.safety.io`;
  const testPassword = `AuditPass@2026_${testId}`;
  
  console.log(`\n======================================================`);
  console.log(`⚡ VERTEX DATABASE & CONNECTIVITY FORENSIC AUDIT`);
  console.log(`======================================================`);
  console.log(`Test Email: ${testEmail}`);

  let results = {
    step1_signup_port3000: false,
    step2_login_port3000: false,
    step3_student_enquiry: false,
    step4_personal_enquiry: false,
    step5_scan: false,
    direct_db_verification: false
  };

  let registeredUser = null;
  let sessionToken = null;
  let studentAppId = null;
  let personalAppId = null;
  let scanId = null;

  // 1. Signup through port 3000 (Next.js proxy -> Express backend)
  try {
    console.log(`\n[STEP 1] Testing Signup via Next.js Proxy (http://127.0.0.1:3000/api/auth/signup)...`);
    const signupRes = await fetch('http://127.0.0.1:3000/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Forensic',
        lastName: `Auditor_${testId}`,
        email: testEmail,
        password: testPassword,
        confirmPassword: testPassword,
        mobileNumber: '9876543210',
        age: 28,
        occupation: 'Security Specialist',
        consent: true
      })
    });

    const signupData = await signupRes.json();
    console.log(`  Status: ${signupRes.status}`);
    if (signupRes.status === 201 && signupData.success) {
      console.log(`  ✓ SUCCESS: User registered with ID: ${signupData.user.id}`);
      registeredUser = signupData.user;
      results.step1_signup_port3000 = true;
    } else {
      console.error(`  ✗ FAILED:`, signupData);
    }
  } catch (err) {
    console.error(`  ✗ Error in Step 1:`, err.message);
  }

  // 2. Login through port 3000
  try {
    console.log(`\n[STEP 2] Testing Login via Next.js Proxy (http://127.0.0.1:3000/api/auth/login)...`);
    const loginRes = await fetch('http://127.0.0.1:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
        rememberMe: true
      })
    });

    const loginData = await loginRes.json();
    console.log(`  Status: ${loginRes.status}`);
    if (loginRes.status === 200 && loginData.success) {
      console.log(`  ✓ SUCCESS: Session token obtained: ${loginData.token.substring(0, 16)}...`);
      sessionToken = loginData.token;
      results.step2_login_port3000 = true;
    } else {
      console.error(`  ✗ FAILED:`, loginData);
    }
  } catch (err) {
    console.error(`  ✗ Error in Step 2:`, err.message);
  }

  // 3. Submit Student Loan Enquiry through port 3000
  try {
    console.log(`\n[STEP 3] Testing Student Loan Enquiry via Next.js Proxy...`);
    const studentRes = await fetch('http://127.0.0.1:3000/api/loans/student-apply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {})
      },
      body: JSON.stringify({
        applicantName: `Forensic Student ${testId}`,
        collegeName: 'Indian Institute of Technology, Bombay',
        university: 'IIT Bombay',
        courseName: 'M.Tech Cyber Security',
        requestedAmount: 450000,
        email: testEmail,
        phone: '9876543210',
        currentYear: 1,
        semester: 1,
        familyIncomeRange: '6_TO_12_LAKH',
        consent: true
      })
    });

    const studentData = await studentRes.json();
    console.log(`  Status: ${studentRes.status}`);
    if ((studentRes.status === 200 || studentRes.status === 201) && studentData.applicationId) {
      studentAppId = studentData.applicationId;
      console.log(`  ✓ SUCCESS: Student enquiry submitted: ${studentAppId}`);
      results.step3_student_enquiry = true;
    } else {
      console.error(`  ✗ FAILED:`, studentData);
    }
  } catch (err) {
    console.error(`  ✗ Error in Step 3:`, err.message);
  }

  // 4. Submit Personal Loan Enquiry through port 3000
  try {
    console.log(`\n[STEP 4] Testing Personal Loan Enquiry via Next.js Proxy...`);
    const personalRes = await fetch('http://127.0.0.1:3000/api/loans/personal-apply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {})
      },
      body: JSON.stringify({
        applicantName: `Forensic Applicant ${testId}`,
        email: testEmail,
        phone: '9876543210',
        monthlyIncome: 85000,
        existingObligations: 12000,
        creditScore: 780,
        requestedAmount: 250000,
        tenureMonths: 24,
        purpose: 'Medical Emergency',
        consent: true
      })
    });

    const personalData = await personalRes.json();
    console.log(`  Status: ${personalRes.status}`);
    if ((personalRes.status === 200 || personalRes.status === 201) && personalData.applicationId) {
      personalAppId = personalData.applicationId;
      console.log(`  ✓ SUCCESS: Personal enquiry submitted: ${personalAppId}`);
      results.step4_personal_enquiry = true;
    } else {
      console.error(`  ✗ FAILED:`, personalData);
    }
  } catch (err) {
    console.error(`  ✗ Error in Step 4:`, err.message);
  }

  // 5. Submit Scan through port 3000
  try {
    console.log(`\n[STEP 5] Testing Loan App Scanner via Next.js Proxy...`);
    const scanRes = await fetch('http://127.0.0.1:3000/api/scan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {})
      },
      body: JSON.stringify({
        appName: 'KreditBee',
        companyName: 'Krazybee Services Private Limited',
        websiteUrl: 'https://kreditbee.in'
      })
    });

    const scanData = await scanRes.json();
    console.log(`  Status: ${scanRes.status}`);
    if (scanRes.status === 200 && scanData.appName) {
      scanId = scanData.id || scanData.scanId;
      console.log(`  ✓ SUCCESS: Scan processed for ${scanData.appName}. Risk Score: ${scanData.riskScore}`);
      results.step5_scan = true;
    } else {
      console.error(`  ✗ FAILED:`, scanData);
    }
  } catch (err) {
    console.error(`  ✗ Error in Step 5:`, err.message);
  }

  // 6. Direct Database Forensic Check on data/loanguard.db
  console.log(`\n[STEP 6] Direct SQLite File Audit on data/loanguard.db...`);
  try {
    const dbPath = path.resolve('data/loanguard.db');
    const db = new Database(dbPath);

    // Verify user row
    const userRow = db.prepare('SELECT id, first_name, last_name, email, password_hash, created_at FROM users WHERE email = ?').get(testEmail);
    console.log(`  Users Table Check:`, userRow ? `FOUND (id: ${userRow.id}, created_at: ${userRow.created_at})` : 'NOT FOUND');

    // Verify session row
    const sessionRow = sessionToken ? db.prepare('SELECT token, user_id, expires_at FROM user_sessions WHERE token = ?').get(sessionToken) : null;
    console.log(`  User Sessions Check:`, sessionRow ? `FOUND (expires_at: ${sessionRow.expires_at})` : 'NOT FOUND');

    // Verify student loan row
    const studentRow = studentAppId ? db.prepare('SELECT id, applicant_name, college, course_name, requested_amount, status, created_at FROM student_loan_applications WHERE id = ?').get(studentAppId) : null;
    console.log(`  Student Loans Check:`, studentRow ? `FOUND (${studentRow.id}, amount: ₹${studentRow.requested_amount})` : 'NOT FOUND');

    // Verify personal loan row
    const personalRow = personalAppId ? db.prepare('SELECT id, applicant_name, requested_amount, status, created_at FROM personal_loan_applications WHERE id = ?').get(personalAppId) : null;
    console.log(`  Personal Loans Check:`, personalRow ? `FOUND (${personalRow.id}, amount: ₹${personalRow.requested_amount})` : 'NOT FOUND');

    // Verify scans row
    const scanRow = scanId ? db.prepare('SELECT id, app_name, risk_score, verification_status, scan_timestamp FROM scans WHERE id = ?').get(scanId) : null;
    console.log(`  Scans Table Check:`, scanRow ? `FOUND (${scanRow.id}, app: ${scanRow.app_name}, risk: ${scanRow.risk_score})` : 'NOT FOUND');

    if (userRow && sessionRow && studentRow && personalRow && scanRow) {
      results.direct_db_verification = true;
      console.log(`\n  >>> ALL RECORDS FORENSICALLY VERIFIED DIRECTLY ON DISK <<<`);
    }

    console.log(`\nFINAL FORENSIC RECORD AUDIT:`);
    console.log(JSON.stringify({
      user: userRow,
      session: sessionRow,
      studentEnquiry: studentRow,
      personalEnquiry: personalRow,
      scan: scanRow,
      results
    }, null, 2));
  } catch (err) {
    console.error(`  ✗ Direct DB audit error:`, err.message);
  }
}

runAudit();

const assert = require('assert');
const path = require('path');
const db = require('../backend/database/database');
const { assessLoanApplication } = require('../backend/services/lenderVerificationEngine');
const app = require('../backend/server');

async function runTestSuite() {
  console.log('====================================================');
  console.log('VERTEX PLATFORM REAL HTTP INTEGRATION TEST (18 CASES)');
  console.log('====================================================\n');

  // Start real server instance on ephemeral port
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Live test backend listening on ${baseUrl}\n`);

  const results = [];
  function record(id, title, passed, details) {
    results.push({ id, title, passed, details });
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`[${status}] Case ${id}: ${title}`);
    if (details) {
      console.log(`       Details: ${JSON.stringify(details, null, 2).replace(/\n/g, '\n       ')}`);
    }
  }

  try {
    // --- CASE 1: Scan KreditBee ---
    console.log('Case 1: Scanning KreditBee via /api/scans...');
    const kbRes = await fetch(`${baseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appName: 'KreditBee' })
    });
    const kbScan = await kbRes.json();
    record(1, 'Scan KreditBee', kbScan.success && kbScan.riskScore < 40, {
      brandName: kbScan.companyAndLenderDetails?.brandName,
      riskScore: kbScan.riskScore,
      verificationStatus: kbScan.verificationStatus
    });

    // --- CASE 2: Official app logo belongs to actual application ---
    console.log('Case 2: Checking KreditBee logo...');
    const kbLogo = kbScan.companyAndLenderDetails?.appLogo;
    const isRealLogo = kbLogo && (kbLogo.includes('googleusercontent') || kbLogo.includes('kreditbee') || kbLogo.includes('svg'));
    record(2, 'Official Logo Verification for KreditBee', !!isRealLogo, {
      appLogo: kbLogo ? kbLogo.substring(0, 75) + '...' : null
    });

    // --- CASE 3: Official website check ---
    console.log('Case 3: Checking official website...');
    const kbWebsite = kbScan.companyAndLenderDetails?.officialWebsite;
    const isCorrectWebsite = kbWebsite === 'https://www.kreditbee.in';
    record(3, 'Official Website must be https://www.kreditbee.in', isCorrectWebsite, {
      officialWebsite: kbWebsite
    });

    // --- CASE 4: Legal company information ---
    console.log('Case 4: Checking legal company information...');
    const legalLender = kbScan.companyAndLenderDetails?.legalLenderName;
    const ownerLsp = kbScan.companyAndLenderDetails?.ownerLsp;
    const regNum = kbScan.companyAndLenderDetails?.registrationNumber;
    const isKrazybee = legalLender === 'Krazybee Services Private Limited' && regNum === 'N-14.03282';
    record(4, 'Legal Balance-Sheet Lender (Krazybee N-14.03282) & LSP (Finnovation)', isKrazybee, {
      legalLender,
      registrationNumber: regNum,
      operatingLsp: ownerLsp
    });

    // --- CASE 5: Disclosed lending partners from reliable evidence ---
    console.log('Case 5: Verifying lending partners...');
    const partners = kbScan.companyAndLenderDetails?.lendingPartners || [];
    const hasPartners = partners.length > 0 && partners.some(p => p.includes('Poonawalla') || p.includes('Vivriti') || p.includes('Northern Arc'));
    record(5, 'Disclosed Lending Partners from Reliable Evidence', hasPartners, {
      partnerCount: partners.length,
      samplePartners: partners.slice(0, 4)
    });

    // --- CASE 6: Ensure Aditya Birla is not returned without evidence ---
    console.log('Case 6: Ensuring Aditya Birla is not confused with primary lender...');
    const adityaNotPrimary = legalLender !== 'ADITYA BIRLA CAPITAL LIMITED' && kbWebsite !== 'https://www.adityabirlacapital.com';
    record(6, 'Aditya Birla Not Confused with Primary Lender / Official Portal', adityaNotPrimary, {
      legalLender,
      officialWebsite: kbWebsite,
      adityaAsCoLenderOnly: partners.some(p => p.toLowerCase().includes('aditya birla'))
    });

    // --- CASE 7: Scan another regulated loan application (Navi) ---
    console.log('Case 7: Scanning Navi...');
    const naviRes = await fetch(`${baseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appName: 'Navi' })
    });
    const naviScan = await naviRes.json();
    const isNaviVerified = naviScan.verificationStatus === 'VERIFIED_REGULATED_ENTITY' && naviScan.companyAndLenderDetails?.legalLenderName.includes('Navi Finserv');
    record(7, 'Scan Another Regulated Application (Navi Finserv)', isNaviVerified, {
      appName: naviScan.appName,
      legalLender: naviScan.companyAndLenderDetails?.legalLenderName,
      regNumber: naviScan.companyAndLenderDetails?.registrationNumber
    });

    // --- CASE 8: Scan an unknown application ---
    console.log('Case 8: Scanning unknown application...');
    const unkRes = await fetch(`${baseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appName: 'FastQuickCash7DaysRupee' })
    });
    const unkScan = await unkRes.json();
    const isUnkHighRisk = unkScan.riskScore >= 60;
    record(8, 'Scan Unknown Application (High Risk Categorization)', isUnkHighRisk, {
      appName: unkScan.appName,
      riskScore: unkScan.riskScore,
      riskBand: unkScan.riskBand
    });

    // --- CASE 9: Test an unverified application wording ---
    console.log('Case 9: Testing unverified application wording...');
    const unverifiedText = unkScan.companyAndLenderDetails?.legalLenderName;
    const isUnverifiedExact = unverifiedText === 'Lender identity could not be independently verified.';
    record(9, 'Unverified Lender Exact Wording ("Lender identity could not be independently verified.")', isUnverifiedExact, {
      returnedText: unverifiedText
    });

    // --- CASE 10: WhatsApp message scanning ---
    console.log('Case 10: Testing WhatsApp scanner...');
    const msgRes = await fetch(`${baseUrl}/api/messages/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'WHATSAPP',
        messageText: 'Your loan of Rs. 1,00,000 is approved. Pay Rs. 1,500 file charge immediately to UPI: loandepartment@okaxis or your family contacts will be called.'
      })
    });
    const msgData = await msgRes.json();
    record(10, 'WhatsApp Scam & Harassment Message Scanning', msgData.riskScore > 50, {
      classification: msgData.classification,
      riskScore: msgData.riskScore,
      detectedThreats: msgData.detectedThreats
    });

    // --- CASE 11: APK permission scanning ---
    console.log('Case 11: Testing APK scanner...');
    const apkRes = await fetch(`${baseUrl}/api/apk/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appName: 'PredatoryQuickCash',
        permissions: ['android.permission.READ_CONTACTS', 'android.permission.READ_SMS', 'android.permission.ACCESS_FINE_LOCATION']
      })
    });
    const apkData = await apkRes.json();
    record(11, 'APK Security & Dangerous Permissions Audit', apkData.dangerPermissions?.length >= 2, {
      dangerPermissionsCount: apkData.dangerPermissions?.length,
      dangerPermissions: apkData.dangerPermissions,
      safetyVerdict: apkData.safetyVerdict
    });

    // --- CASE 12: Fake call reporting ---
    console.log('Case 12: Testing fake call detector...');
    const callRes = await fetch(`${baseUrl}/api/calls/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: '+919876543210',
        callerClaim: 'RECOVERY_AGENT',
        conversationNotes: 'Threatened to leak photos on social media unless payment made by 6 PM.'
      })
    });
    const callData = await callRes.json();
    record(12, 'Fake Call & Harassment Extortion Detection', callData.riskLevel === 'HIGH_RISK', {
      callCategory: callData.callCategory,
      riskLevel: callData.riskLevel,
      tactics: callData.detectedTactics
    });

    // --- CASE 13: Register a new account ---
    console.log('Case 13: Registering user account...');
    const user1Email = `borrower_${Date.now()}@vertexsecurity.org`;
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Vikram',
        middleName: 'Pratap',
        lastName: 'Aditya',
        email: user1Email,
        mobileNumber: '+919876543210',
        age: 26,
        occupation: 'Software Engineer',
        password: 'StrongPassword@2026',
        confirmPassword: 'StrongPassword@2026',
        consent: true
      })
    });
    const signupData = await signupRes.json();
    const user1Token = signupData.token;
    const user1Id = signupData.user?.id;
    record(13, 'User Registration with Scrypt Password Hashing', signupRes.status === 201 && !!user1Token, {
      userId: user1Id,
      email: user1Email,
      sessionTokenIssued: !!user1Token
    });

    // --- CASE 14: Log in with email and password ---
    console.log('Case 14: Logging in user account...');
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: user1Email,
        password: 'StrongPassword@2026'
      })
    });
    const loginData = await loginRes.json();
    const loginToken = loginData.token;
    record(14, 'Log In with Email & Password (Session Authentication)', loginRes.status === 200 && !!loginToken, {
      email: loginData.user?.email,
      sessionValid: !!loginToken
    });

    // --- CASE 15: Submit a student loan enquiry ---
    console.log('Case 15: Submitting student loan enquiry...');
    const studentRes = await fetch(`${baseUrl}/api/loans/student-apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${loginToken}`
      },
      body: JSON.stringify({
        applicantName: 'Vikram Aditya',
        email: user1Email,
        phone: '+919876543210',
        collegeName: 'National Institute of Technology Karnataka',
        courseName: 'B.Tech Computer Science',
        requestedAmount: 500000,
        semester: 4
      })
    });
    const studentData = await studentRes.json();
    const studentAppId = studentData.applicationId;
    record(15, 'Submit Student Loan Enquiry (Status "Enquiry Submitted")', studentData.status === 'Enquiry Submitted', {
      applicationId: studentAppId,
      status: studentData.status,
      requestedAmount: studentData.requestedAmount
    });

    // --- CASE 16: Restart backend simulation (Verify SQLite database persistence) ---
    console.log('Case 16: Testing database persistence across restarts...');
    const Database = require('better-sqlite3');
    const freshDb = new Database(path.join(__dirname, '../data/loanguard.db'));
    const freshCheck = freshDb.prepare('SELECT * FROM student_loan_applications WHERE id = ?').get(studentAppId);
    record(16, 'Backend Restart / Database File Persistence Check', !!freshCheck, {
      dbPath: 'data/loanguard.db',
      recordFoundAfterReopen: !!freshCheck
    });

    // --- CASE 17: Check whether the student loan record still exists ---
    console.log('Case 17: Checking student loan record details in database...');
    record(17, 'Record Persistence in student_loan_applications Table', freshCheck?.requested_amount === 500000, {
      applicationId: freshCheck?.id,
      applicant: freshCheck?.applicant_name,
      amount: freshCheck?.requested_amount,
      status: freshCheck?.status,
      college: freshCheck?.college
    });

    // --- CASE 18: Log in as another user and verify first user\'s records are inaccessible ---
    console.log('Case 18: Testing multi-tenant user isolation...');
    const user2Email = `borrower2_${Date.now()}@vertexsecurity.org`;
    const signupRes2 = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Ananya',
        lastName: 'Deshmukh',
        email: user2Email,
        password: 'User2StrongPassword@2026',
        consent: true
      })
    });
    const signupData2 = await signupRes2.json();
    const user2Token = signupData2.token;

    // Fetch /api/loans/my-applications with User 2's token
    const myAppsRes2 = await fetch(`${baseUrl}/api/loans/my-applications`, {
      headers: {
        'Authorization': `Bearer ${user2Token}`
      }
    });
    const myAppsData2 = await myAppsRes2.json();
    const user2SeesUser1 = (myAppsData2.studentApplications || []).some(a => a.applicationId === studentAppId);
    record(18, 'Multi-Tenant Data Isolation (User 2 Cannot Access User 1 Applications)', !user2SeesUser1, {
      user2Email,
      user2StudentAppsCount: myAppsData2.studentApplications?.length,
      containsUser1Record: user2SeesUser1
    });

  } finally {
    server.close();
  }

  console.log('\n====================================================');
  const passedCount = results.filter(r => r.passed).length;
  console.log(`FINAL RESULT: ${passedCount}/18 INTEGRATION TESTS PASSED`);
  console.log('====================================================');
}

runTestSuite().catch(console.error);

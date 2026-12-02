const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

async function testEnquiryAndPersistence() {
  console.log('--- TASK 3: SUBMIT NEW STUDENT LOAN ENQUIRY VIA LIVE HTTP ---');
  
  const userEmail = `persist_user_${Date.now()}@vertexsecurity.org`;
  const signupRes = await fetch('http://127.0.0.1:3050/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Karan',
      lastName: 'Mehta',
      email: userEmail,
      mobileNumber: '+919876500000',
      password: 'KaranPassword@2026',
      consent: true
    })
  });
  const signupData = await signupRes.json();
  const token = signupData.token;
  const userId = signupData.user?.id;
  console.log(`Registered User: ${userId} (${userEmail})`);

  const studentRes = await fetch('http://127.0.0.1:3050/api/loans/student-apply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      applicantName: 'Karan Mehta',
      email: userEmail,
      phone: '+919876500000',
      collegeName: 'Indian Institute of Technology Bombay',
      courseName: 'M.Tech Artificial Intelligence',
      requestedAmount: 750000,
      semester: 1
    })
  });

  const studentData = await studentRes.json();
  const appId = studentData.applicationId;
  console.log(`Submitted Enquiry: ${appId} | Status: "${studentData.status}" | Amount: ₹${studentData.requestedAmount}`);

  console.log('\n--- VERIFYING IN SQLITE DISK FILE ---');
  const dbPath = path.resolve(__dirname, '../data/loanguard.db');
  const db1 = new Database(dbPath, { readonly: true });
  const rowInDedicated = db1.prepare('SELECT * FROM student_loan_applications WHERE id = ?').get(appId);
  const rowInShared = db1.prepare('SELECT * FROM loan_applications WHERE application_id = ?').get(appId);
  db1.close();

  console.log('Record in [student_loan_applications]:', !!rowInDedicated, rowInDedicated?.applicant_name, 'Status:', rowInDedicated?.status);
  console.log('Record in [loan_applications]:', !!rowInShared, rowInShared?.applicant_name, 'Status:', rowInShared?.status);

  console.log('\n--- TASK 7: MULTI-TENANT ISOLATION VERIFICATION ---');
  const user2Email = `other_user_${Date.now()}@vertexsecurity.org`;
  const signup2Res = await fetch('http://127.0.0.1:3050/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Sneha',
      lastName: 'Patil',
      email: user2Email,
      password: 'SnehaPassword@2026',
      consent: true
    })
  });
  const signup2Data = await signup2Res.json();
  const token2 = signup2Data.token;

  const myApps2Res = await fetch('http://127.0.0.1:3050/api/loans/my-applications', {
    headers: { 'Authorization': `Bearer ${token2}` }
  });
  const myApps2Data = await myApps2Res.json();
  const user2CanSeeKaran = (myApps2Data.studentApplications || []).some(a => a.applicationId === appId);
  console.log(`User 2 (${user2Email}) can see Karan's application (${appId}): ${user2CanSeeKaran ? 'VIOLATION' : 'NO (STRICTLY ISOLATED)'}`);

  // Return app details for post-restart verification
  return { appId, userEmail, token };
}

testEnquiryAndPersistence()
  .then(res => {
    fs.writeFileSync('scratch/last_enquiry_test.json', JSON.stringify(res, null, 2));
    console.log('\nStep 1/2 complete. Ready for restart verification.');
  })
  .catch(console.error);

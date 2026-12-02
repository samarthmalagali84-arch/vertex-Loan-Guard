async function testPartners() {
  try {
    console.log('Testing POST /api/partners/search...');
    const res1 = await fetch('http://127.0.0.1:3050/api/partners/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minScore: '700', amount: '200000', query: 'kreditbee' })
    });
    console.log('res1 status:', res1.status, 'content-type:', res1.headers.get('content-type'));
    const text1 = await res1.text();
    console.log('res1 text snippet:', text1.substring(0, 300));

    console.log('\nTesting POST /api/partners/applications...');
    const res2 = await fetch('http://127.0.0.1:3050/api/partners/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        applicantName: 'kreditbee',
        creditScore: '700',
        amount: '200000',
        purpose: 'GENERAL_LOAN_COMPARISON',
        partnerName: 'KreditBee Partner',
        actualLender: 'Krazybee Services Private Limited',
        consent: true
      })
    });
    console.log('res2 status:', res2.status, 'content-type:', res2.headers.get('content-type'));
    const text2 = await res2.text();
    console.log('res2 text snippet:', text2.substring(0, 300));
  } catch (err) {
    console.error('Fetch error:', err.message);
  }
}
testPartners();

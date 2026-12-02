const http = require('http');

function makeRequest(url, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const options = {
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      method: method,
      headers: {}
    };
    if (data) {
      options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = Buffer.byteLength(data);
    }
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

(async () => {
  console.log('=== 1. VERIFY HOME PAGE (http://localhost:3000/) ===');
  try {
    const home = await makeRequest('http://127.0.0.1:3000/');
    console.log('Home Page Status:', home.status);
    console.log('Home Page HTML length:', home.body.length);
    console.log('Contains ScamScope/VERTEX:', home.body.includes('VERTEX') || home.body.includes('ScamScope'));
  } catch (err) {
    console.error('Home Page Error:', err.message);
  }

  console.log('\n=== 2. VERIFY CALL DETECTOR PAGE (http://localhost:3000/scan-calls) ===');
  try {
    const callPage = await makeRequest('http://127.0.0.1:3000/scan-calls');
    console.log('Call Page Status:', callPage.status);
    console.log('Call Page HTML length:', callPage.body.length);
    console.log('Contains Fake Call & Harassment Detector:', callPage.body.includes('Fake Call') || callPage.body.includes('Harassment'));
  } catch (err) {
    console.error('Call Page Error:', err.message);
  }

  console.log('\n=== 3. VERIFY BACKEND API DIRECT (http://127.0.0.1:3050/api/calls/check) ===');
  const payload = JSON.stringify({
    phoneNumber: '+91 98765 43210',
    callerClaim: 'RECOVERY_AGENT',
    conversationNotes: 'Threatened to message family and police at door.'
  });
  try {
    const apiRes = await makeRequest('http://127.0.0.1:3050/api/calls/check', 'POST', payload);
    console.log('Backend API Status:', apiRes.status);
    const json = JSON.parse(apiRes.body);
    console.log('Risk Level:', json.riskLevel);
    console.log('Risk Score:', json.riskScore);
    console.log('Detected Tactics Count:', json.detectedTactics.length);
    console.log('Detected Tactics Sample:', json.detectedTactics[0]);
  } catch (err) {
    console.error('Backend API Error:', err.message);
  }

  console.log('\n=== 4. VERIFY FRONTEND PROXY TO API (http://127.0.0.1:3000/api/calls/check) ===');
  try {
    const proxyRes = await makeRequest('http://127.0.0.1:3000/api/calls/check', 'POST', payload);
    console.log('Proxy API Status:', proxyRes.status);
    const json = JSON.parse(proxyRes.body);
    console.log('Proxy Risk Level:', json.riskLevel);
    console.log('Proxy Risk Score:', json.riskScore);
  } catch (err) {
    console.error('Proxy API Error:', err.message);
  }

  console.log('\n=== 5. VERIFY CALL HISTORY API (http://127.0.0.1:3000/api/calls/history) ===');
  try {
    const histRes = await makeRequest('http://127.0.0.1:3000/api/calls/history');
    console.log('History API Status:', histRes.status);
    const json = JSON.parse(histRes.body);
    console.log('History records returned:', json.length);
  } catch (err) {
    console.error('History API Error:', err.message);
  }
})();

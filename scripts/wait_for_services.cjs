const http = require('http');

function checkEndpoint(url, timeoutMs = 2000) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(url);
      const req = http.request({
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname + parsed.search,
        method: 'GET',
        timeout: timeoutMs
      }, (res) => {
        resolve(res.statusCode >= 200 && res.statusCode < 400);
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => { req.destroy(); resolve(false); });
      req.end();
    } catch (e) {
      resolve(false);
    }
  });
}

async function waitForServices(maxSeconds = 60) {
  const start = Date.now();
  const maxMs = maxSeconds * 1000;

  const services = [
    { name: 'Backend API', url: 'http://127.0.0.1:3050/api/health', port: 3050, ready: false },
    { name: 'AnythingLLM', url: 'http://127.0.0.1:3001/api/ping', port: 3001, ready: false },
    { name: 'Next.js Frontend', url: 'http://127.0.0.1:3000/', port: 3000, ready: false },
  ];

  console.log(`[VERTEX Startup] Waiting for all services to become healthy (max ${maxSeconds}s)...`);

  while (Date.now() - start < maxMs) {
    let allReady = true;
    for (const s of services) {
      if (!s.ready) {
        s.ready = await checkEndpoint(s.url);
        if (!s.ready) allReady = false;
      }
    }

    const elapsed = Math.round((Date.now() - start) / 1000);
    const statusStr = services.map(s => `${s.name} (: ${s.port}): ${s.ready ? 'ONLINE' : 'WAITING'}`).join(' | ');
    process.stdout.write(`\r[${elapsed}s] ${statusStr}   `);

    if (allReady) {
      console.log('\n\n[VERTEX Startup] All services are verified ONLINE and healthy!');
      return true;
    }

    await new Promise(r => setTimeout(r, 1200));
  }

  console.log('\n\n[VERTEX Startup Warning] Timed out waiting for some services:');
  for (const s of services) {
    console.log(`  - ${s.name} on port ${s.port}: ${s.ready ? 'ONLINE' : 'NOT READY'}`);
  }
  return false;
}

if (require.main === module) {
  waitForServices().then((success) => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = waitForServices;

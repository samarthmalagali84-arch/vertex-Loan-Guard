const { spawn } = require('child_process');

console.log('⚡ Starting VERTEX ScamScope Backend on port 3050...');
const backend = spawn('node', ['backend/server.js'], { stdio: 'inherit' });

console.log('⚡ Starting VERTEX Next.js Frontend on port 3000...');
const frontend = spawn('npx', ['next', 'start', '-p', '3000'], { stdio: 'inherit', shell: true });

backend.on('error', (err) => console.error('Backend error:', err));
frontend.on('error', (err) => console.error('Frontend error:', err));

process.on('SIGINT', () => {
  backend.kill();
  frontend.kill();
  process.exit();
});

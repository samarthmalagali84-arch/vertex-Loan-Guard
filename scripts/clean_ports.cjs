const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function cleanPorts(ports = [3000, 3050, 3001]) {
  try {
    const stdout = execSync('netstat -ano -p tcp', { encoding: 'utf8' });
    const lines = stdout.split('\n');
    const pidsToKill = new Set();

    for (const port of ports) {
      const portRegex = new RegExp(`[:.]${port}\\s+.*LISTENING\\s+(\\d+)`, 'i');
      for (const line of lines) {
        const match = line.match(portRegex);
        if (match && match[1]) {
          const pid = parseInt(match[1], 10);
          if (pid && pid !== process.pid) {
            pidsToKill.add(pid);
          }
        }
      }
    }

    if (pidsToKill.size > 0) {
      console.log(`[Port Cleanup] Found existing processes on target ports: ${Array.from(pidsToKill).join(', ')}`);
      for (const pid of pidsToKill) {
        try {
          execSync(`taskkill /F /PID ${pid} /T`, { stdio: 'ignore' });
          console.log(`[Port Cleanup] Successfully terminated stale PID ${pid}`);
        } catch (e) {
          console.log(`[Port Cleanup] Note: PID ${pid} already exited or access denied.`);
        }
      }
    } else {
      console.log('[Port Cleanup] All target ports (3000, 3050, 3001) are free.');
    }

    // Clean stale dev cache directory if it exists to prevent Windows EPERM unlink locks
    const devCache = path.resolve(__dirname, '../.next/dev');
    if (fs.existsSync(devCache)) {
      try {
        fs.rmSync(devCache, { recursive: true, force: true });
        console.log('[Cache Cleanup] Stale Next.js dev cache removed cleanly.');
      } catch (rmErr) {
        // Silently ignore if in use
      }
    }

  } catch (err) {
    console.warn('[Port Cleanup Warning]:', err.message);
  }
}

if (require.main === module) {
  cleanPorts();
}

module.exports = cleanPorts;

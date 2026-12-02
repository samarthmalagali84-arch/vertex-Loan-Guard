const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function findDbFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (file === 'node_modules' || file === '.git' || file === '.next' || file === 'brain') continue;
    const fullPath = path.join(dir, file);
    try {
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        findDbFiles(fullPath, fileList);
      } else if (file.endsWith('.db') || file.endsWith('.sqlite')) {
        fileList.push({ path: fullPath, size: stat.size });
      }
    } catch (e) {}
  }
  return fileList;
}

const rootDir = process.cwd();
const dbFiles = findDbFiles(rootDir);
console.log('=== FOUND DATABASE FILES ===');
for (const item of dbFiles) {
  console.log('\n----------------------------------------');
  console.log('File:', item.path);
  console.log('Size:', (item.size / 1024 / 1024).toFixed(3), 'MB (' + item.size + ' bytes)');
  try {
    const db = new Database(item.path, { readonly: true });
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    console.log('Table count:', tables.length);
    console.log('Tables:', tables.map(t => t.name).join(', '));
    if (tables.some(t => t.name === 'users')) {
      const count = db.prepare('SELECT count(*) as c FROM users').get().c;
      console.log('  users count:', count);
    }
    if (tables.some(t => t.name === 'scans')) {
      const count = db.prepare('SELECT count(*) as c FROM scans').get().c;
      console.log('  scans count:', count);
    }
    if (tables.some(t => t.name === 'authoritative_lenders')) {
      const count = db.prepare('SELECT count(*) as c FROM authoritative_lenders').get().c;
      console.log('  authoritative_lenders count:', count);
    }
    if (tables.some(t => t.name === 'rbi_lenders')) {
      const count = db.prepare('SELECT count(*) as c FROM rbi_lenders').get().c;
      console.log('  rbi_lenders count:', count);
    }
    db.close();
  } catch (err) {
    console.log('  Error reading db:', err.message);
  }
}

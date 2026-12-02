const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, 'data/loanguard.db'));

// Delete True Balance cache so we can test live research
const deleted = db.prepare('DELETE FROM research_cache WHERE normalized_app_identifier = ?').run('com.balancehero.truebalance');
console.log('Deleted True Balance cache entries:', deleted.changes);

// Reset 503 circuit breaker for today
const today = new Date().toISOString().split('T')[0];
db.prepare('UPDATE gemini_usage SET count_503 = 0, count_429 = 0 WHERE date = ?').run(today);
const usage = db.prepare('SELECT * FROM gemini_usage WHERE date = ?').get(today);
console.log('Gemini usage after reset:', usage);

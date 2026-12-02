const db = require('../backend/database/database');
const rows = db.prepare("SELECT app_name, package_name, owner_lsp_name, lender_name, store_url, grievance_email FROM rbi_dla_directory WHERE LOWER(app_name) LIKE '%kreditbee%' OR LOWER(package_name) LIKE '%kreditbee%' LIMIT 10").all();
console.log('Sample rbi_dla_directory rows for KreditBee:', rows);

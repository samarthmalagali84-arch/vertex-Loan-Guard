const db = require('../backend/database/database');

const targets = ['kreditbee.in', 'navi.com', 'phonepe.com', 'paytm.com'];

for (const t of targets) {
    const rows = db.prepare(`
        SELECT DISTINCT app_name, package_name, owner_lsp_name, lender_name 
        FROM rbi_dla_directory 
        WHERE LOWER(store_url) LIKE ? OR LOWER(lender_website) LIKE ? OR LOWER(grievance_email) LIKE ?
    `).all('%' + t + '%', '%' + t + '%', '%@' + t + '%');

    const pkgs = [...new Set(rows.map(r => r.package_name).filter(Boolean))];
    const lenders = [...new Set(rows.map(r => r.lender_name).filter(Boolean))];
    console.log(t, '-> hits:', rows.length, 'pkgs:', pkgs, 'lenders count:', lenders.length);
}

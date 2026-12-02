const fs = require('fs');
const path = require('path');

async function seedRbiDla(db) {
    try {
        // 1. Seed RBI DLA Directory
        const existingRow = await db.get('SELECT COUNT(*) as count FROM rbi_dla_directory');
        const existingCount = existingRow ? existingRow.count : 0;
        const dlaJsonPath = path.join(__dirname, '../../ml_engine/data/authoritative/rbi_dla_registry.json');

        if (existingCount === 0 && fs.existsSync(dlaJsonPath)) {
            const rawData = fs.readFileSync(dlaJsonPath, 'utf8');
            const entries = JSON.parse(rawData);

            const insertSql = `
                INSERT INTO rbi_dla_directory (
                    sr_no, lender_name, lender_website, entity_type,
                    app_name, owner_lsp_name, is_self_owned, platform,
                    store_url, package_name, grievance_officer,
                    grievance_email, grievance_phone, grievance_mobile,
                    source, source_type, imported_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            await db.transaction(async (tx) => {
                for (const item of entries) {
                    await tx.run(
                        insertSql,
                        item.sr_no,
                        item.lender_name,
                        item.lender_website || null,
                        item.entity_type || 'NBFC',
                        item.app_name || null,
                        item.owner_lsp_name || null,
                        item.is_self_owned ? 1 : 0,
                        item.platform || null,
                        item.store_url || null,
                        item.package_name || null,
                        item.grievance_officer || null,
                        item.grievance_email || null,
                        item.grievance_phone || null,
                        item.grievance_mobile || null,
                        item.source || 'RBI Directory of Digital Lending Apps',
                        item.source_type || 'OFFICIAL_REGULATORY_DISCLOSURE',
                        item.imported_at || new Date().toISOString()
                    );
                }
            });

            console.log(`[SEED] Seeded ${entries.length} official RBI DLA directory records.`);
        }

        // 2. Seed Data Sources Registry & Freshness Tracking
        const sourcesRow = await db.get('SELECT COUNT(*) as count FROM data_sources_registry');
        const sourcesCount = sourcesRow ? sourcesRow.count : 0;
        if (sourcesCount === 0) {
            const insertSourceSql = `
                INSERT INTO data_sources_registry (
                    id, source_name, official_url, info_type,
                    retrieval_type, record_count, last_checked_at,
                    status, freshness_threshold_days, description
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO NOTHING
            `;

            const sources = [
                {
                    id: 'RBI_DLA_DIRECTORY',
                    source_name: 'RBI Directory of Digital Lending Apps (DLAs)',
                    official_url: 'https://www.rbi.org.in/',
                    info_type: 'Regulatory DLA Registrations & LSP Partnerships',
                    retrieval_type: 'LOCAL_REGISTRY',
                    record_count: 2930,
                    last_checked_at: '2026-10-13T00:00:00Z',
                    status: 'ACTIVE',
                    freshness_threshold_days: 30,
                    description: 'Official directory published by the Reserve Bank of India documenting legitimate DLAs and LSPs operated by regulated Banks and NBFCs.'
                },
                {
                    id: 'RBI_REGULATED_LENDERS',
                    source_name: 'RBI List of Regulated Banks & NBFCs',
                    official_url: 'https://www.rbi.org.in/Scripts/BS_NBFCList.aspx',
                    info_type: 'Certificate of Registration (CoR) & Entity Licenses',
                    retrieval_type: 'LOCAL_REGISTRY',
                    record_count: 31,
                    last_checked_at: '2026-10-13T00:00:00Z',
                    status: 'ACTIVE',
                    freshness_threshold_days: 30,
                    description: 'Verified regulatory entities, NBFC license numbers, corporate names, and official grievance redressal channels.'
                },
                {
                    id: 'RBI_SACHET_ALERTS',
                    source_name: 'RBI Sachet & State Cyber Crime Warning Registry',
                    official_url: 'https://sachet.rbi.org.in/',
                    info_type: 'Public Scam Complaints & Unauthorized Entities',
                    retrieval_type: 'LOCAL_REGISTRY',
                    record_count: 5,
                    last_checked_at: '2026-10-13T00:00:00Z',
                    status: 'ACTIVE',
                    freshness_threshold_days: 14,
                    description: 'Warning registry tracking unauthorized lenders, extortion complaints, and impersonation alerts.'
                },
                {
                    id: 'GOOGLE_PLAY_STORE_METADATA',
                    source_name: 'Google Play Store Application Metadata',
                    official_url: 'https://play.google.com/store/apps',
                    info_type: 'Live Developer Details, Package IDs, & Privacy URLs',
                    retrieval_type: 'LIVE_API',
                    record_count: null,
                    last_checked_at: null,
                    status: 'ACTIVE',
                    freshness_threshold_days: 7,
                    description: 'Real-time application metadata lookup for package verification, developer contact verification, and listed URLs.'
                },
                {
                    id: 'DREBIN_SECURITY_BENCHMARK',
                    source_name: 'Drebin-215 Android Security Permissions Dataset',
                    official_url: 'https://doi.org/10.6084/m9.figshare.5854653.v1',
                    info_type: 'Android Permission Combinations & Risk Models',
                    retrieval_type: 'LOCAL_REGISTRY',
                    record_count: 15036,
                    last_checked_at: '2026-10-11T17:48:52Z',
                    status: 'ACTIVE',
                    freshness_threshold_days: 180,
                    description: 'Academic research benchmark evaluated for Model A to profile aggressive spyware permissions (READ_CONTACTS, SMS).'
                },
                {
                    id: 'INDIAN_DLA_REVIEWS_CORPUS',
                    source_name: 'Genuine Indian DLA Reviews & Complaint Corpus',
                    official_url: 'https://play.google.com/store/apps',
                    info_type: 'Customer Complaints & Harassment Signals',
                    retrieval_type: 'LOCAL_REGISTRY',
                    record_count: 2537,
                    last_checked_at: '2026-10-11T19:23:24Z',
                    status: 'ACTIVE',
                    freshness_threshold_days: 30,
                    description: 'Real consumer reviews across 12 prominent Indian lending apps annotated across 10 grievance categories.'
                }
            ];

            await db.transaction(async (tx) => {
                for (const item of sources) {
                    await tx.run(
                        insertSourceSql,
                        item.id,
                        item.source_name,
                        item.official_url,
                        item.info_type,
                        item.retrieval_type,
                        item.record_count,
                        item.last_checked_at,
                        item.status,
                        item.freshness_threshold_days,
                        item.description
                    );
                }
            });

            console.log(`[SEED] Seeded ${sources.length} authoritative data sources into data_sources_registry.`);
        }
    } catch (err) {
        console.error('[SEED] Error seeding RBI DLA registry or data sources:', err.message);
    }
}

module.exports = seedRbiDla;

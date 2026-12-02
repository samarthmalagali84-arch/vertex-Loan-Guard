/**
 * ScamScope Integration & Safeguards Test Suite
 * Validates:
 * 1. Manifest entries and record counts
 * 2. Processed CSV filenames and required provenance columns
 * 3. Backend dataset status APIs
 * 4. ScamScope branding and SQLite filename preservation
 * 5. KillerLoanApps no-fraud-verdict safeguards
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '../..');
const mlClient = require('../services/mlInferenceClient');
const router = require('../routes/modelStatusRoutes');
const killerLoanAppsLoader = require('../services/killerLoanAppsLoader');

function runRouterRequest(method, url, params = {}) {
    return new Promise((resolve, reject) => {
        let statusCode = 200;
        let jsonResponse = null;
        const req = {
            method,
            url,
            params,
            query: {},
            headers: {}
        };
        const res = {
            status(code) {
                statusCode = code;
                return this;
            },
            json(data) {
                jsonResponse = data;
                resolve({ status: statusCode, body: jsonResponse });
                return this;
            }
        };
        try {
            router.handle(req, res, (err) => {
                if (err) reject(err);
                else resolve({ status: statusCode, body: jsonResponse });
            });
        } catch (e) {
            reject(e);
        }
    });
}

async function runTests() {
    console.log('--- ScamScope Integration Test Suite ---');

    // 1. Manifest entries and record counts
    console.log('[1/5] Testing dataset manifest entries and record counts...');
    const manifestPath = path.join(root, 'ml_engine/data/manifests/dataset_manifest.json');
    assert(fs.existsSync(manifestPath), 'dataset_manifest.json must exist');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));

    const requiredKeys = ['findroid_bd_400', 'killerloanapps_tracker', 'mh_100k_android_malware'];
    for (const key of requiredKeys) {
        assert(manifest.datasets[key], `Manifest must contain dataset '${key}'`);
        assert.strictEqual(manifest.datasets[key].is_synthetic, false, `'${key}' must not be synthetic`);
        assert(manifest.datasets[key].provenance_type, `'${key}' must have provenance_type`);
    }

    assert.strictEqual(manifest.datasets.findroid_bd_400.record_count, 311, 'findroid_bd_400 count must be 311');
    assert(
        (Array.isArray(manifest.datasets.findroid_bd_400.licenses)
            ? manifest.datasets.findroid_bd_400.licenses.includes('MIT')
            : manifest.datasets.findroid_bd_400.licenses === 'MIT'),
        'findroid_bd_400 license must be MIT'
    );

    assert.strictEqual(manifest.datasets.killerloanapps_tracker.record_count, 1476, 'killerloanapps_tracker count must be 1476');
    assert(
        manifest.datasets.killerloanapps_tracker.limitations.includes('Risk signals are not fraud verdicts'),
        'killerloanapps_tracker must state "Risk signals are not fraud verdicts"'
    );

    assert.strictEqual(manifest.datasets.mh_100k_android_malware.record_count, 101975, 'mh_100k count must be 101975');
    assert(
        (Array.isArray(manifest.datasets.mh_100k_android_malware.licenses)
            ? manifest.datasets.mh_100k_android_malware.licenses.includes('CC BY 4.0')
            : manifest.datasets.mh_100k_android_malware.licenses === 'CC BY 4.0'),
        'mh_100k license must be CC BY 4.0'
    );
    console.log('✓ Manifest entries and record counts verified.');

    // 2. Processed CSV filenames and required provenance columns
    console.log('[2/5] Testing processed CSV filenames and required provenance columns...');
    const findroidCsvPath = path.join(root, 'ml_engine/data/processed/android_security/findroid_bd_400.csv');
    assert(fs.existsSync(findroidCsvPath), 'findroid_bd_400.csv must exist');
    const findroidHeader = fs.readFileSync(findroidCsvPath, 'utf8').split(/\r?\n/)[0];
    assert(findroidHeader.includes('package_name'), 'findroid must have package_name');
    assert(findroidHeader.includes('class_label') || findroidHeader.includes('is_malicious'), 'findroid must have class label');
    assert(findroidHeader.includes('provenance_tag'), 'findroid must have provenance_tag');
    assert(findroidHeader.includes('license'), 'findroid must have license');
    assert(findroidHeader.includes('is_synthetic'), 'findroid must have is_synthetic');

    const killerCsvPath = path.join(root, 'ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv');
    assert(fs.existsSync(killerCsvPath), 'killerloanapps_storefront_signals.csv must exist');
    const killerHeader = fs.readFileSync(killerCsvPath, 'utf8').split(/\r?\n/)[0];
    assert(killerHeader.includes('app_id'), 'killerloanapps must have app_id');
    assert(killerHeader.includes('fraud_verdict'), 'killerloanapps must have fraud_verdict');
    assert(killerHeader.includes('evidence_caveat'), 'killerloanapps must have evidence_caveat');
    assert(killerHeader.includes('provenance_tag'), 'killerloanapps must have provenance_tag');

    const mhCsvPath = path.join(root, 'ml_engine/data/processed/android_security/mh_100k_labels.csv');
    assert(fs.existsSync(mhCsvPath), 'mh_100k_labels.csv must exist');
    const mhHeader = fs.readFileSync(mhCsvPath, 'utf8').split(/\r?\n/)[0];
    assert(mhHeader.includes('provenance_tag'), 'mh_100k must have provenance_tag');
    assert(mhHeader.includes('license'), 'mh_100k must have license');
    assert(mhHeader.includes('is_synthetic'), 'mh_100k must have is_synthetic');
    console.log('✓ Processed CSVs and required columns verified.');

    // 3. Backend dataset status APIs
    console.log('[3/5] Testing backend dataset status APIs...');
    const datasetsStatus = await mlClient.getDatasetsStatus();
    assert(datasetsStatus.datasets, 'getDatasetsStatus() must return datasets object');
    assert(datasetsStatus.datasets.findroid_bd_400, 'must include findroid_bd_400');
    assert(datasetsStatus.datasets.killerloanapps_tracker, 'must include killerloanapps_tracker');
    assert(datasetsStatus.datasets.mh_100k_android_malware, 'must include mh_100k_android_malware');

    const datasetsSummary = await mlClient.getDatasets();
    assert(datasetsSummary.total_datasets >= 3, 'getDatasets() total_datasets must be at least 3');

    const findroidDetail = await mlClient.getDataset('findroid_bd_400');
    assert.strictEqual(findroidDetail.record_count, 311, 'getDataset findroid_bd_400 record_count must be 311');

    const killerDetail = await mlClient.getDataset('killerloanapps_tracker');
    assert.strictEqual(killerDetail.record_count, 1476, 'getDataset killerloanapps_tracker record_count must be 1476');
    assert(
        killerDetail.limitations.includes('Risk signals are not fraud verdicts'),
        'killerloanapps_tracker must include "Risk signals are not fraud verdicts"'
    );

    // Test express route handlers
    const resStatus = await runRouterRequest('GET', '/datasets/status');
    assert.strictEqual(resStatus.status, 200);
    assert(resStatus.body.datasets.findroid_bd_400, 'Router /datasets/status must return findroid');

    const resList = await runRouterRequest('GET', '/datasets');
    assert.strictEqual(resList.status, 200);
    assert(resList.body.datasets.killerloanapps_tracker, 'Router /datasets must return killerloanapps');

    const resDetail = await runRouterRequest('GET', '/datasets/killerloanapps_tracker', { id: 'killerloanapps_tracker' });
    assert.strictEqual(resDetail.status, 200);
    assert.strictEqual(resDetail.body.key, 'killerloanapps_tracker');

    const res404 = await runRouterRequest('GET', '/datasets/unknown_dataset_id', { id: 'unknown_dataset_id' });
    assert.strictEqual(res404.status, 404);
    assert.strictEqual(res404.body.error, 'DATASET_NOT_FOUND');
    console.log('✓ Backend dataset status APIs verified.');

    // 4. ScamScope branding and SQLite filename preservation
    console.log('[4/5] Testing ScamScope branding and SQLite filename preservation...');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.name, 'scamscope', 'package.json name must be scamscope');

    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    assert(readme.includes('# ScamScope'), 'README.md must start with # ScamScope');

    const userFacingFiles = [
        'frontend/index.html',
        'frontend/scan.html',
        'frontend/trust.html',
        'frontend/compare.html',
        'frontend/css/landing.css'
    ];
    for (const f of userFacingFiles) {
        const content = fs.readFileSync(path.join(root, f), 'utf8');
        assert(!/LoanGuard/i.test(content), `${f} must not contain old LoanGuard brand`);
    }

    const themeJs = fs.readFileSync(path.join(root, 'frontend/js/theme.js'), 'utf8');
    assert(themeJs.includes('scamscope-theme'), 'theme.js must use scamscope-theme key');

    // Model metadata files
    const modelMetaFiles = [
        'ml_engine/models/model_a_android_security/metadata.json',
        'ml_engine/models/model_b_review_intelligence/metadata.json',
        'ml_engine/models/model_c_sms_messaging/metadata.json'
    ];
    for (const mf of modelMetaFiles) {
        const meta = JSON.parse(fs.readFileSync(path.join(root, mf), 'utf8'));
        assert(meta.model_id.startsWith('scamscope_'), `${mf} model_id must start with scamscope_`);
        assert(meta.model_name.startsWith('ScamScope'), `${mf} model_name must start with ScamScope`);
    }

    // Preservation of SQLite database filename
    const dbJs = fs.readFileSync(path.join(root, 'backend/database/database.js'), 'utf8');
    assert(dbJs.includes('loanguard.db'), 'backend/database/database.js must preserve loanguard.db filename');
    console.log('✓ ScamScope branding and SQLite filename preservation verified.');

    // 5. KillerLoanApps no-fraud-verdict safeguards
    console.log('[5/5] Testing KillerLoanApps no-fraud-verdict safeguards...');
    const unmatched = killerLoanAppsLoader.lookup('com.nonexistent.arbitrary.package');
    assert.strictEqual(unmatched.matched, false);
    assert.strictEqual(unmatched.fraud_verdict, 'not_proven', 'Unmatched fraud_verdict must be not_proven');
    assert.strictEqual(unmatched.is_fraud, false, 'Unmatched is_fraud must be false');
    assert.strictEqual(unmatched.evidence_nature, 'EXPOSURE_RISK_SIGNAL_ONLY');
    assert(
        unmatched.disclaimer.includes('Risk signals are not fraud verdicts'),
        'Disclaimer must explicitly state "Risk signals are not fraud verdicts"'
    );

    // Test a matched record from killerloanapps_storefront_signals.csv
    // First line of CSV after header contains a package name in column 'app_id'
    const killerLines = fs.readFileSync(killerCsvPath, 'utf8').split(/\r?\n/);
    const killerHeaderCols = killerLines[0].split(',');
    const appIdIdx = killerHeaderCols.indexOf('app_id');
    const samplePkg = killerLines[1].split(',')[appIdIdx].replace(/"/g, '').trim();

    if (samplePkg) {
        const matched = killerLoanAppsLoader.lookup(samplePkg);
        assert.strictEqual(matched.matched, true);
        assert.strictEqual(matched.fraud_verdict, 'not_proven', 'Matched fraud_verdict MUST remain not_proven');
        assert.strictEqual(matched.is_fraud, false, 'Matched is_fraud MUST remain false');
        assert.strictEqual(matched.evidence_nature, 'EXPOSURE_RISK_SIGNAL_ONLY');
        assert(
            matched.disclaimer.includes('Risk signals are not fraud verdicts'),
            'Matched disclaimer must state "Risk signals are not fraud verdicts"'
        );
    }
    console.log('✓ KillerLoanApps no-fraud-verdict safeguards verified.');

    console.log('\nAll ScamScope integration and safeguard tests passed successfully!');
}

runTests().catch((err) => {
    console.error('Test failed:', err);
    process.exit(1);
});

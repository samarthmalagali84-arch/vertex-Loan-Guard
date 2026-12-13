const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '../..');
const manifestPath = path.join(root, 'ml_engine/data/manifests/dataset_manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));

const required = [
    'findroid_bd_400',
    'killerloanapps_tracker',
    'mh_100k_android_malware'
];

for (const key of required) {
    assert(manifest.datasets[key], `manifest missing ${key}`);
    assert.strictEqual(manifest.datasets[key].is_synthetic, false);
    assert(manifest.datasets[key].processed_file, `${key} missing processed_file`);
}

assert.strictEqual(manifest.datasets.findroid_bd_400.record_count, 311);
assert.strictEqual(manifest.datasets.killerloanapps_tracker.record_count, 1476);
assert.strictEqual(manifest.datasets.mh_100k_android_malware.record_count, 101975);

const killerPath = path.join(root, 'ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv');
const killerCsv = fs.readFileSync(killerPath, 'utf8');
assert(killerCsv.includes('not_proven'));
assert(killerCsv.includes('Risk scores are public-listing metadata signals'));

const findroidPath = path.join(root, 'ml_engine/data/processed/android_security/findroid_bd_400.csv');
const mhPath = path.join(root, 'ml_engine/data/processed/android_security/mh_100k_labels.csv');
assert(fs.statSync(findroidPath).size > 1000);
assert(fs.statSync(mhPath).size > 1000);
assert(fs.readFileSync(findroidPath, 'utf8').includes('third_party_real'));
assert(fs.readFileSync(mhPath, 'utf8').includes('third_party_historical_benchmark'));

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.strictEqual(pkg.name, 'scamscope');

const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
assert(readme.includes('# ScamScope'));
assert(readme.includes('ScamScope'));
assert(readme.includes('not fraud verdict'));

for (const file of [
    'src/app/page.tsx',
    'src/app/scan/page.tsx',
    'src/app/rbi-info/page.tsx',
    'src/app/scannerx/page.tsx'
]) {
    const contents = fs.readFileSync(path.join(root, file), 'utf8');
    assert(!/LoanGuard/i.test(contents), `${file} still contains the old brand`);
}

console.log('Dataset manifest and ScamScope name consistency tests passed.');

const fs = require('fs');
const path = require('path');

const CSV_PATH = path.join(__dirname, '../../ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv');

const EVIDENCE_DISCLAIMER = "Risk signals are not fraud verdicts. Storefront listing reports, risk scores, and historical deletions do not prove fraud, harassment, or illegal conduct. Treat all outputs as exposure evidence requiring corroboration.";

class KillerLoanAppsLoader {
    constructor(filePath = null) {
        this.filePath = filePath || CSV_PATH;
        this.byPackage = new Map();
        this.byTitle = new Map();
        this.totalRecords = 0;
        this.isLoaded = false;
        this._load();
    }

    _load() {
        if (!fs.existsSync(this.filePath)) {
            return;
        }

        try {
            const content = fs.readFileSync(this.filePath, 'utf8').replace(/^\uFEFF/, '');
            const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0);
            if (lines.length < 2) return;

            const header = this._parseCsvLine(lines[0]);
            const pkgIdx = header.indexOf('app_id');
            const titleIdx = header.indexOf('title');
            const jurisIdx = header.indexOf('jurisdiction');
            const scoreIdx = header.indexOf('score');
            const ratingsIdx = header.indexOf('ratings');
            const minInstallsIdx = header.indexOf('min_installs');
            const devIdIdx = header.indexOf('developer_id');
            const devEmailIdx = header.indexOf('developer_email');
            const caveatIdx = header.indexOf('evidence_caveat');

            for (let i = 1; i < lines.length; i++) {
                const values = this._parseCsvLine(lines[i]);
                if (!values || values.length === 0) continue;

                const pkg = pkgIdx !== -1 && values[pkgIdx] ? values[pkgIdx].trim().toLowerCase() : '';
                const title = titleIdx !== -1 && values[titleIdx] ? values[titleIdx].trim().toLowerCase() : '';

                const record = {
                    app_id: pkgIdx !== -1 ? values[pkgIdx] : null,
                    title: titleIdx !== -1 ? values[titleIdx] : null,
                    jurisdiction: jurisIdx !== -1 ? values[jurisIdx] : null,
                    score: scoreIdx !== -1 && values[scoreIdx] ? parseFloat(values[scoreIdx]) : null,
                    ratings: ratingsIdx !== -1 && values[ratingsIdx] ? parseInt(values[ratingsIdx], 10) : null,
                    min_installs: minInstallsIdx !== -1 && values[minInstallsIdx] ? parseInt(values[minInstallsIdx], 10) : null,
                    developer_id: devIdIdx !== -1 ? values[devIdIdx] : null,
                    developer_email: devEmailIdx !== -1 ? values[devEmailIdx] : null,
                    provenance_tag: "third_party_historical_or_live",
                    provenance_type: "third_party_historical_and_live_storefront_signals",
                    dataset_kind: "storefront_risk_signals",
                    is_synthetic: false,
                    license_status: "not_disclosed_in_archive",
                    fraud_verdict: "not_proven",
                    is_fraud: false,
                    evidence_caveat: caveatIdx !== -1 && values[caveatIdx] ? values[caveatIdx] : EVIDENCE_DISCLAIMER
                };

                if (pkg) this.byPackage.set(pkg, record);
                if (title) this.byTitle.set(title, record);
            }

            this.totalRecords = lines.length - 1;
            this.isLoaded = true;
        } catch (e) {
            console.warn(`[KillerLoanAppsLoader] Failed to parse CSV: ${e.message}`);
        }
    }

    _parseCsvLine(line) {
        const result = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (ch === ',' && !inQuotes) {
                result.push(cur);
                cur = '';
            } else {
                cur += ch;
            }
        }
        result.push(cur);
        return result;
    }

    lookup(packageName, appName) {
        let match = null;
        if (packageName) {
            match = this.byPackage.get(packageName.trim().toLowerCase());
        }
        if (!match && appName) {
            match = this.byTitle.get(appName.trim().toLowerCase());
        }

        if (!match) {
            return {
                matched: false,
                signals_found: false,
                evidence_nature: "EXPOSURE_RISK_SIGNAL_ONLY",
                fraud_verdict: "not_proven",
                is_fraud: false,
                provenance_type: "third_party_historical_and_live_storefront_signals",
                license_status: "not_disclosed_in_archive",
                disclaimer: EVIDENCE_DISCLAIMER
            };
        }

        return {
            matched: true,
            signals_found: true,
            evidence_nature: "EXPOSURE_RISK_SIGNAL_ONLY",
            fraud_verdict: "not_proven",
            is_fraud: false,
            package_name: match.app_id,
            app_title: match.title,
            jurisdiction: match.jurisdiction,
            storefront_risk_score: match.score,
            ratings: match.ratings,
            min_installs: match.min_installs,
            developer_id: match.developer_id,
            developer_email: match.developer_email,
            provenance_tag: match.provenance_tag,
            provenance_type: match.provenance_type,
            dataset_kind: match.dataset_kind,
            is_synthetic: match.is_synthetic,
            license_status: match.license_status,
            disclaimer: EVIDENCE_DISCLAIMER
        };
    }
}

const defaultLoader = new KillerLoanAppsLoader();
defaultLoader.KillerLoanAppsLoader = KillerLoanAppsLoader;

module.exports = defaultLoader;


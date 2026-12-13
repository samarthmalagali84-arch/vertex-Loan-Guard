const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const PYTHON_SERVICE_URL = process.env.PYTHON_ML_SERVICE_URL || 'http://127.0.0.1:5055';
const PYTHON_SCRIPT_PATH = path.join(__dirname, '../../ml_engine/service.py');

/**
 * Communicates with the Python ML Detection Engine.
 * Dual-transport: Attempts high-speed HTTP first, falls back to direct stdin process execution.
 */
class MLInferenceClient {
    constructor(serviceUrl = null) {
        this.serviceUrl = serviceUrl || process.env.PYTHON_ML_SERVICE_URL || 'http://127.0.0.1:5055';
        this.lastHealthCheck = { status: 'unknown', checkedAt: 0 };
    }

    async checkHealth(force = false) {
        const now = Date.now();
        if (!force && (now - this.lastHealthCheck.checkedAt < 5000)) {
            return this.lastHealthCheck;
        }

        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 1500);
            const res = await fetch(`${this.serviceUrl}/health`, { signal: controller.signal });
            clearTimeout(timeout);
            if (res.ok) {
                const data = await res.json();
                this.lastHealthCheck = { status: 'online', details: data, checkedAt: now };
                return this.lastHealthCheck;
            }
        } catch (e) {
            this.lastHealthCheck = { status: 'offline', error: e.message, checkedAt: now };
        }
        return this.lastHealthCheck;
    }

    async evaluate(payload) {
        // Try HTTP microservice first
        let timeout;
        try {
            const controller = new AbortController();
            timeout = setTimeout(() => controller.abort(), 3000);

            const permissionsProvided = payload.declaredPermissions !== undefined && payload.declaredPermissions !== null;
            const permissionsAvailable = payload.permissionsAvailable !== undefined ? payload.permissionsAvailable : permissionsProvided;
            const reviewsProvided = payload.reviews !== undefined && payload.reviews !== null;
            const reviewsAvailable = payload.reviewsAvailable !== undefined ? payload.reviewsAvailable : reviewsProvided;

            const res = await fetch(`${this.serviceUrl}/evaluate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    app_name: payload.appName || payload.app_name || 'Unknown Application',
                    package_name: payload.packageName || payload.package_name || null,
                    developer_name: payload.developer || payload.developer_name || null,
                    developer_website: payload.developerWebsite || payload.developer_website || null,
                    developer_email: payload.developerEmail || payload.developer_email || null,
                    privacy_policy: payload.privacyPolicy || payload.privacy_policy || null,
                    claimed_lender: payload.claimedLender || payload.claimed_lender || null,
                    declared_permissions: permissionsAvailable ? (payload.declaredPermissions || payload.declared_permissions || []) : null,
                    permissions_available: permissionsAvailable,
                    reviews: reviewsAvailable ? (payload.reviews || []) : null,
                    reviews_available: reviewsAvailable,
                    source_urls: payload.sourceUrls || payload.source_urls || [],
                    checked_sources: payload.checkedSources || payload.checked_sources || []
                }),
                signal: controller.signal
            });

            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (httpErr) {
            console.warn(`[ML CLIENT FALLBACK] HTTP service at ${this.serviceUrl} unavailable or timed out: ${httpErr.message}. Executing via local Python CLI process.`);
        } finally {
            if (timeout) clearTimeout(timeout);
        }

        // Direct Process Fallback via stdin
        const fallbackRes = await this.evaluateViaProcess(payload);
        if (fallbackRes && typeof fallbackRes === 'object') {
            fallbackRes._transport = 'LOCAL_CLI_FALLBACK';
        }
        return fallbackRes;
    }

    evaluateViaProcess(payload) {
        return new Promise((resolve, reject) => {
            const venvPy = path.join(__dirname, '../../.venv/Scripts/python.exe');
            const pyBin = process.env.PYTHON_BIN || (fs.existsSync(venvPy) ? venvPy : 'python');

            const pyProcess = spawn(pyBin, [PYTHON_SCRIPT_PATH, '--eval-stdin'], {
                stdio: ['pipe', 'pipe', 'pipe']
            });

            let stdoutData = '';
            let stderrData = '';

            pyProcess.stdout.on('data', (chunk) => {
                stdoutData += chunk.toString();
            });

            pyProcess.stderr.on('data', (chunk) => {
                stderrData += chunk.toString();
            });

            pyProcess.on('close', (code) => {
                if (code !== 0) {
                    return reject(new Error(`ML Engine inference process exited with code ${code}: ${stderrData}`));
                }

                try {
                    const parsed = JSON.parse(stdoutData.trim());
                    parsed._transport = 'LOCAL_CLI_FALLBACK';
                    resolve(parsed);
                } catch (jsonErr) {
                    reject(new Error(`Failed to parse ML Engine output: ${jsonErr.message}. Output was: ${stdoutData.substring(0, 300)}`));
                }
            });

            pyProcess.on('error', (err) => {
                reject(new Error(`Failed to spawn Python process: ${err.message}`));
            });

            const permissionsProvided = (payload.declaredPermissions !== undefined && payload.declaredPermissions !== null) ||
                                      (payload.declared_permissions !== undefined && payload.declared_permissions !== null);
            const permissionsAvailable = payload.permissionsAvailable !== undefined ? payload.permissionsAvailable :
                                         (payload.permissions_available !== undefined ? payload.permissions_available : permissionsProvided);
            const reviewsProvided = payload.reviews !== undefined && payload.reviews !== null;
            const reviewsAvailable = payload.reviewsAvailable !== undefined ? payload.reviewsAvailable : reviewsProvided;

            const inputJson = JSON.stringify({
                action: payload.action || 'evaluate_app',
                app_name: payload.appName || payload.app_name || 'Unknown Application',
                package_name: payload.packageName || payload.package_name || null,
                developer_name: payload.developer || payload.developer_name || null,
                developer_website: payload.developerWebsite || payload.developer_website || null,
                developer_email: payload.developerEmail || payload.developer_email || null,
                privacy_policy: payload.privacyPolicy || payload.privacy_policy || null,
                claimed_lender: payload.claimedLender || payload.claimed_lender || null,
                declared_permissions: permissionsAvailable ? (payload.declaredPermissions || payload.declared_permissions || []) : null,
                permissions_available: permissionsAvailable,
                reviews: reviewsAvailable ? (payload.reviews || []) : null,
                reviews_available: reviewsAvailable,
                source_urls: payload.sourceUrls || payload.source_urls || [],
                checked_sources: payload.checkedSources || payload.checked_sources || [],
                message_text: payload.message_text || payload.text,
                phone_number: payload.phone_number || payload.phoneNumber,
                apk_base64: payload.apk_base64 || payload.apkBase64,
                pdf_base64: payload.pdf_base64 || payload.pdfBase64,
                filename: payload.filename
            });

            pyProcess.stdin.write(inputJson);
            pyProcess.stdin.end();
        });
    }

    async evaluateMessage({ text, platform, sender }) {
        try {
            const res = await fetch(`${this.serviceUrl}/evaluate/message`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, platform: platform || 'SMS', sender }),
                signal: AbortSignal.timeout(2500)
            });
            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (e) {
            console.warn(`[ML CLIENT FALLBACK] evaluateMessage HTTP failed: ${e.message}. Using CLI fallback.`);
        }

        return await this.evaluateViaProcess({ action: 'message', message_text: text, platform, sender });
    }

    async evaluateCaller({ phoneNumber }) {
        try {
            const res = await fetch(`${this.serviceUrl}/evaluate/caller`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone_number: phoneNumber }),
                signal: AbortSignal.timeout(2500)
            });
            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (e) {
            console.warn(`[ML CLIENT FALLBACK] evaluateCaller HTTP failed: ${e.message}. Using CLI fallback.`);
        }

        return await this.evaluateViaProcess({ action: 'caller', phone_number: phoneNumber });
    }

    async inspectAPK({ apkBase64, declaredPermissions, filename }) {
        try {
            const res = await fetch(`${this.serviceUrl}/evaluate/apk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ apk_base64: apkBase64, declared_permissions: declaredPermissions, filename }),
                signal: AbortSignal.timeout(6000)
            });
            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (e) {
            console.warn(`[ML CLIENT FALLBACK] inspectAPK HTTP failed: ${e.message}. Using CLI fallback.`);
        }

        return await this.evaluateViaProcess({ action: 'apk', apk_base64: apkBase64, declared_permissions: declaredPermissions, filename });
    }

    async analyzeLoanDocument({ pdfBase64, filename }) {
        try {
            const res = await fetch(`${this.serviceUrl}/evaluate/loan-document`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pdf_base64: pdfBase64, filename }),
                signal: AbortSignal.timeout(6000)
            });
            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (e) {
            console.warn(`[ML CLIENT FALLBACK] analyzeLoanDocument HTTP failed: ${e.message}. Using CLI fallback.`);
        }

        return await this.evaluateViaProcess({ action: 'loan_document', pdf_base64: pdfBase64, filename });
    }

    async getModelsStatus() {
        try {
            const res = await fetch(`${this.serviceUrl}/models/status`, { signal: AbortSignal.timeout(2500) });
            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (e) {
            console.warn(`[ML CLIENT FALLBACK] getModelsStatus HTTP failed: ${e.message}. Reading local files.`);
        }

        // Direct file read fallback
        const baseDir = path.join(__dirname, '../../ml_engine');
        const readJson = (rel) => {
            const p = path.join(baseDir, rel);
            return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
        };

        const isServerless = String(process.env.VERCEL || '') === '1';
        const hasRemotePython = Boolean(process.env.PYTHON_ML_SERVICE_URL);
        return {
            engine_version: "2.1.0",
            source: "local_artifact_cache",
            _transport: "LOCAL_CLI_FALLBACK",
            pythonMlAvailable: hasRemotePython || !isServerless,
            inferenceMode: hasRemotePython
                ? "REMOTE_PYTHON_FASTAPI"
                : (isServerless ? "RULE_ENGINE_FALLBACK_ONLY (PYTHON_ML_SERVICE_URL not configured)" : "LOCAL_PYTHON_OR_CLI"),
            models: {
                model_a_android_security: {
                    metadata: readJson('models/model_a_android_security/metadata.json'),
                    metrics: readJson('models/model_a_android_security/metrics.json')
                },
                model_b_review_intelligence: {
                    metadata: readJson('models/model_b_review_intelligence/metadata.json'),
                    metrics: readJson('models/model_b_review_intelligence/metrics.json')
                },
                model_c_sms_messaging: {
                    metadata: readJson('models/model_c_sms_messaging/metadata.json'),
                    metrics: readJson('models/model_c_sms_messaging/metrics.json')
                },
                module_c_regulatory: {
                    name: "Authoritative RBI Regulated Entities Directory",
                    lenders_count: readJson('data/authoritative/rbi_regulated_lenders.json').length || 0,
                    confirmed_dlas_count: readJson('data/authoritative/rbi_known_dlas.json').length || 0,
                    sachet_alerts_count: readJson('data/authoritative/rbi_sachet_alerts.json').length || 0
                }
            }
        };
    }

    async getDatasetsStatus() {
        try {
            const res = await fetch(`${this.serviceUrl}/datasets/status`, { signal: AbortSignal.timeout(2500) });
            if (res.ok) {
                const data = await res.json();
                data._transport = 'HTTP_SERVICE';
                return data;
            }
        } catch (e) {
            console.warn(`[ML CLIENT FALLBACK] getDatasetsStatus HTTP failed: ${e.message}. Reading manifest directly.`);
        }

        const manifestPath = path.join(__dirname, '../../ml_engine/data/manifests/dataset_manifest.json');
        if (fs.existsSync(manifestPath)) {
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
            manifest._transport = 'LOCAL_CLI_FALLBACK';
            return manifest;
        }
        return { error: "Dataset manifest not found", _transport: "LOCAL_CLI_FALLBACK" };
    }

    async getDatasets() {
        const status = await this.getDatasetsStatus();
        return {
            manifest_version: status.manifest_version || "3.0.0",
            total_datasets: Object.keys(status.datasets || {}).length,
            datasets: status.datasets || {},
            _transport: status._transport
        };
    }

    async getDataset(datasetIdOrKey) {
        const status = await this.getDatasetsStatus();
        const datasets = status.datasets || {};
        if (datasets[datasetIdOrKey]) {
            return {
                key: datasetIdOrKey,
                ...datasets[datasetIdOrKey],
                _transport: status._transport
            };
        }
        for (const [key, ds] of Object.entries(datasets)) {
            if (ds.dataset_id === datasetIdOrKey) {
                return {
                    key,
                    ...ds,
                    _transport: status._transport
                };
            }
        }
        return null;
    }
}

const defaultClient = new MLInferenceClient();
defaultClient.MLInferenceClient = MLInferenceClient;

module.exports = defaultClient;

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const VENV_PYTHON = path.resolve(__dirname, '../../.venv/Scripts/python.exe');
const SYSTEM_PYTHON = 'python';
const PYTHON_BIN = fs.existsSync(VENV_PYTHON) ? VENV_PYTHON : SYSTEM_PYTHON;
const INFERENCE_SCRIPT = path.resolve(__dirname, '../../ml_engine/inference.py');

/**
 * Executes ml_engine/inference.py with safe timeout and error boundaries.
 */
function runPythonInference(task, inputArg) {
    return new Promise((resolve) => {
        if (!fs.existsSync(INFERENCE_SCRIPT)) {
            return resolve({
                success: false,
                fallback: true,
                source: 'RULE_ENGINE_FALLBACK',
                reason: 'Inference script not found',
                limitations: 'Using heuristic rule evaluation.'
            });
        }

        let stdout = '';
        let stderr = '';
        const inputStr = typeof inputArg === 'object' ? JSON.stringify(inputArg) : String(inputArg);

        const child = spawn(PYTHON_BIN, [INFERENCE_SCRIPT, '--task', task, '--input', inputStr], {
            stdio: ['ignore', 'pipe', 'pipe']
        });

        const timer = setTimeout(() => {
            child.kill();
            resolve({
                success: false,
                fallback: true,
                source: 'RULE_ENGINE_FALLBACK',
                reason: 'Python inference process timed out (12000ms limit)',
                limitations: 'Fell back to deterministic heuristic pattern evaluation.'
            });
        }, 12000);

        child.stdout.on('data', (d) => { stdout += d.toString(); });
        child.stderr.on('data', (d) => { stderr += d.toString(); });

        child.on('close', (code) => {
            clearTimeout(timer);
            if (code !== 0) {
                return resolve({
                    success: false,
                    fallback: true,
                    source: 'RULE_ENGINE_FALLBACK',
                    reason: `Inference process exited with code ${code}: ${stderr.trim()}`,
                    limitations: 'Fell back to rule engine due to runtime exception.'
                });
            }

            try {
                const parsed = JSON.parse(stdout.trim());
                if (parsed.error) {
                    return resolve({
                        success: false,
                        fallback: true,
                        source: 'RULE_ENGINE_FALLBACK',
                        reason: parsed.message || parsed.error,
                        limitations: 'Model unavailable; evaluated via heuristic rule engine.'
                    });
                }
                parsed.success = true;
                parsed.source = `ML_MODEL:${parsed.model_version}`;
                parsed.is_malware = parsed.is_malicious || parsed.is_malware || false;
                parsed.is_threat_or_harassment = parsed.is_extortionate || parsed.is_threat || false;
                resolve(parsed);
            } catch (jsonErr) {
                resolve({
                    success: false,
                    fallback: true,
                    source: 'RULE_ENGINE_FALLBACK',
                    reason: `Invalid JSON from inference script: ${jsonErr.message}`,
                    limitations: 'Fell back to deterministic heuristic pattern evaluation.'
                });
            }
        });

        child.on('error', (err) => {
            clearTimeout(timer);
            resolve({
                success: false,
                fallback: true,
                source: 'RULE_ENGINE_FALLBACK',
                reason: `Failed to spawn Python: ${err.message}`,
                limitations: 'Fell back to deterministic heuristic pattern evaluation.'
            });
        });
    });
}

class ModelInferenceService {
    /**
     * Evaluates SMS / WhatsApp message text
     */
    async evaluateSms(messageText) {
        return await runPythonInference('sms', messageText);
    }

    /**
     * Evaluates URL against lexical phishing model
     */
    async evaluateUrl(url) {
        return await runPythonInference('url', url);
    }

    /**
     * Evaluates declared permissions against Android malware model
     */
    async evaluateApkPermissions(permissions) {
        return await runPythonInference('apk', permissions);
    }

    /**
     * Evaluates collection/caller notes against harassment extortion model
     */
    async evaluateHarassment(notes) {
        return await runPythonInference('harassment', notes);
    }

    /**
     * Evaluates array of borrower reviews against Review Intelligence Model B
     */
    async evaluateReviews(reviews) {
        if (!Array.isArray(reviews) || reviews.length === 0) {
            return { success: false, evaluated: false, status: 'NO_REVIEWS_AVAILABLE' };
        }
        const compact = reviews
            .slice(0, 25)
            .map((r) =>
                typeof r === 'string'
                    ? { text: r.slice(0, 500) }
                    : { text: String(r.text || r.content || '').slice(0, 500), score: r.score || null }
            )
            .filter((r) => r.text.length > 2);
        if (compact.length === 0) {
            return { success: false, evaluated: false, status: 'NO_REVIEWS_AVAILABLE' };
        }
        return await runPythonInference('reviews', compact);
    }
}

module.exports = new ModelInferenceService();

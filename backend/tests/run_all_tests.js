const { spawnSync } = require('child_process');
const path = require('path');

console.log("==================================================================");
console.log("ScamScope — Complete Test Runner (Python ML + Node.js)");
console.log("==================================================================\n");

const fs = require('fs');
const venvPy = path.join(__dirname, '../../.venv/Scripts/python.exe');
const pyBin = fs.existsSync(venvPy) ? venvPy : 'python';

// 1. Run Python ML Engine Tests
console.log("--- 1. RUNNING PYTHON ML & RISK ENGINE TESTS ---");
const pyTest = spawnSync(pyBin, [path.join(__dirname, '../../ml_engine/test_ml_engine.py')], {
    stdio: 'inherit'
});

if (pyTest.status !== 0) {
    console.error("\n❌ Python ML Engine Tests Failed.");
    process.exit(pyTest.status || 1);
}

// 2. Run Node.js Integration Tests
console.log("\n--- 2. RUNNING NODE.JS INTEGRATION TESTS ---");
const nodeTest = spawnSync('node', [path.join(__dirname, 'automated_detection_engine.test.js')], {
    stdio: 'inherit'
});

if (nodeTest.status !== 0) {
    console.error("\n❌ Node.js Backend Integration Tests Failed.");
    process.exit(nodeTest.status || 1);
}

// 3. Run Trust Center & Evidence Acceptance Tests
console.log("\n--- 3. RUNNING TRUST CENTER & EVIDENCE ACCEPTANCE TESTS ---");
const trustTest = spawnSync('node', [path.join(__dirname, 'trust_center_and_evidence.test.js')], {
    stdio: 'inherit'
});

if (trustTest.status !== 0) {
    console.error("\n❌ Trust Center Acceptance Tests Failed.");
    process.exit(trustTest.status || 1);
}

// 4. Run Phase 3 Verification & Reliability Tests
console.log("\n--- 4. RUNNING PHASE 3 DATASET & MODEL RELIABILITY TESTS ---");
const phase3Test = spawnSync('node', [path.join(__dirname, 'test_phase3_verification.js')], {
    stdio: 'inherit'
});

if (phase3Test.status !== 0) {
    console.error("\n❌ Phase 3 Verification Tests Failed.");
    process.exit(phase3Test.status || 1);
}

// 5. Run App-Centric Threat Intelligence Suite
console.log("\n--- 5. RUNNING APP-CENTRIC THREAT INTELLIGENCE SUITE ---");
const appCentricTest = spawnSync('node', [path.join(__dirname, 'test_app_centric_intelligence.js')], {
    stdio: 'inherit'
});

if (appCentricTest.status !== 0) {
    console.error("\n❌ App-Centric Threat Intelligence Tests Failed.");
    process.exit(appCentricTest.status || 1);
}

// 6. Run Autonomous Threat Intelligence Suite
console.log("\n--- 6. RUNNING AUTONOMOUS THREAT INTELLIGENCE SUITE ---");
const autoThreatTest = spawnSync('node', [path.join(__dirname, 'autonomous_threat_intelligence.test.js')], {
    stdio: 'inherit'
});

if (autoThreatTest.status !== 0) {
    console.error("\n❌ Autonomous Threat Intelligence Tests Failed.");
    process.exit(autoThreatTest.status || 1);
}

// 7. Run ML Service Lifecycle & Resilience Suite
console.log("\n--- 7. RUNNING ML SERVICE LIFECYCLE & RESILIENCE SUITE ---");
const resilienceTest = spawnSync('node', [path.join(__dirname, 'test_service_resilience.js')], {
    stdio: 'inherit'
});

if (resilienceTest.status !== 0) {
    console.error("\n❌ ML Service Lifecycle & Resilience Tests Failed.");
    process.exit(resilienceTest.status || 1);
}

// 8. Dataset manifest and brand consistency suite
console.log("\n--- 8. RUNNING DATASET & NAME CONSISTENCY SUITE ---");
const consistencyTest = spawnSync('node', [path.join(__dirname, 'dataset_name_consistency.test.js')], {
    stdio: 'inherit'
});

if (consistencyTest.status !== 0) {
    console.error("\n❌ Dataset & Name Consistency Tests Failed.");
    process.exit(consistencyTest.status || 1);
}

console.log("\n==================================================================");
console.log("🎉 ALL 8 TEST SUITES (PYTHON ML + BACKEND + TRUST + PHASE 3 + APP-CENTRIC + AUTONOMOUS THREAT + RESILIENCE + DATASET/NAME) PASSED!");
console.log("==================================================================");

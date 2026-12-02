/**
 * ScamScope — Python ML Service Lifecycle & Resilience Test
 * Validates:
 * 1. Online health check probe and HTTP transport
 * 2. Graceful offline fallback to Python CLI process
 * 3. Fallback reporting and transport telemetry
 * 4. Concurrent request resilience without process conflict
 */

const assert = require('assert');
const mlClient = require('../services/mlInferenceClient');
const { MLInferenceClient } = mlClient;

async function runServiceResilienceTests() {
    console.log('==================================================================');
    console.log('ScamScope — Python ML Service Resilience & Fallback Tests');
    console.log('==================================================================\n');

    let passed = 0;

    // 1. TEST ONLINE SERVICE HEALTH CHECK
    console.log('[TEST 1] Testing online service health check probe...');
    const healthOnline = await mlClient.checkHealth(true);
    console.log('Health probe result:', healthOnline.status);
    assert.strictEqual(healthOnline.status, 'online', 'Live Python ML service on port 5055 should be online');
    assert.strictEqual(healthOnline.details.service, 'ScamScope ML Detection Engine');
    console.log('✓ TEST 1 Passed: Online health check probe verified.');
    passed++;

    // 2. TEST ONLINE EVALUATION VIA HTTP
    console.log('\n[TEST 2] Testing message evaluation over live HTTP microservice...');
    const onlineMsgRes = await mlClient.evaluateMessage({
        text: 'Dear customer, your loan is sanctioned. Pay Rs 2500 processing fee first to unlock disbursement.',
        platform: 'SMS'
    });
    assert.strictEqual(onlineMsgRes.category, 'advance_fee_scam');
    assert.strictEqual(onlineMsgRes.threat_state, 'HIGH RISK');
    assert.strictEqual(onlineMsgRes._transport, 'HTTP_SERVICE', 'Transport should be HTTP_SERVICE when daemon is active');
    console.log(`✓ TEST 2 Passed: HTTP transport verified (category: ${onlineMsgRes.category}, transport: ${onlineMsgRes._transport}).`);
    passed++;

    // 3. TEST OFFLINE SERVICE DETECTION & CLI FALLBACK
    console.log('\n[TEST 3] Testing offline service detection on unassigned port (59999)...');
    const offlineClient = new MLInferenceClient('http://127.0.0.1:59999');
    const healthOffline = await offlineClient.checkHealth(true);
    assert.strictEqual(healthOffline.status, 'offline', 'Health check must detect offline status');
    console.log('✓ TEST 3 Passed: Offline status correctly detected without throwing unhandled exceptions.');
    passed++;

    // 4. TEST CONTROLLED FALLBACK TO DIRECT PYTHON CLI
    console.log('\n[TEST 4] Testing controlled fallback to Python CLI process when service is offline...');
    const fallbackMsgRes = await offlineClient.evaluateMessage({
        text: 'Dear customer, your loan is sanctioned. Pay Rs 2500 processing fee first to unlock disbursement.',
        platform: 'SMS'
    });
    assert.strictEqual(fallbackMsgRes.category, 'advance_fee_scam');
    assert.strictEqual(fallbackMsgRes.threat_state, 'HIGH RISK');
    assert.strictEqual(fallbackMsgRes._transport, 'LOCAL_CLI_FALLBACK', 'Transport should report LOCAL_CLI_FALLBACK');
    console.log(`✓ TEST 4 Passed: Controlled fallback succeeded (category: ${fallbackMsgRes.category}, transport: ${fallbackMsgRes._transport}).`);
    passed++;

    // 5. TEST CONCURRENT REQUEST RESILIENCE
    console.log('\n[TEST 5] Testing concurrent request handling under fallback...');
    const callers = ['+919876543210', '+918111222333', '+919999999999'];
    const concurrentResults = await Promise.all(
        callers.map(phone => offlineClient.evaluateCaller({ phoneNumber: phone }))
    );
    assert.strictEqual(concurrentResults.length, 3);
    assert.strictEqual(concurrentResults[0].threat_state, 'HIGH RISK'); // Corroborated
    assert.strictEqual(concurrentResults[1].threat_state, 'INSUFFICIENT EVIDENCE'); // Single report
    assert.strictEqual(concurrentResults[2].threat_state, 'INSUFFICIENT EVIDENCE'); // Unknown
    concurrentResults.forEach(r => assert.strictEqual(r._transport, 'LOCAL_CLI_FALLBACK'));
    console.log('✓ TEST 5 Passed: Concurrent CLI fallback executions isolated and resolved cleanly.');
    passed++;

    console.log('\n==================================================================');
    console.log(`ALL ${passed}/${passed} SERVICE RESILIENCE & FALLBACK TESTS PASSED!`);
    console.log('==================================================================');
}

runServiceResilienceTests().catch(err => {
    console.error('❌ Service Resilience Test Failed:', err);
    process.exit(1);
});

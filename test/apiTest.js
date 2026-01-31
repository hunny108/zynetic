const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

async function test(name, fn) {
    try {
        await fn();
        console.log(`✓ ${name}`);
    } catch (error) {
        console.log(`✗ ${name}: ${error.message}`);
    }
}

async function post(endpoint, data) {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    return response.json();
}

async function get(endpoint) {
    const response = await fetch(`${BASE_URL}${endpoint}`);
    return response.json();
}

async function runTests() {
    console.log('Running API tests...\n');

    await test('Health check', async () => {
        const res = await get('/health');
        if (res.status !== 'ok' && res.status !== 'degraded') throw new Error('Health not ok');
    });

    await test('Ingest vehicle telemetry', async () => {
        const res = await post('/v1/telemetry', {
            type: 'VEHICLE',
            vehicleId: 'TEST001',
            timestamp: new Date().toISOString(),
            soc: 85.5,
            kwhDeliveredDc: 45.2,
            batteryTemp: 32.5,
        });
        if (!res.success) throw new Error(res.error);
    });

    await test('Ingest meter telemetry', async () => {
        const res = await post('/v1/telemetry', {
            type: 'METER',
            meterId: 'MTEST001',
            timestamp: new Date().toISOString(),
            kwhConsumedAc: 52.8,
            voltage: 230.5,
        });
        if (!res.success) throw new Error(res.error);
    });

    await test('Validation - missing type', async () => {
        const res = await post('/v1/telemetry', { vehicleId: 'TEST001' });
        if (res.success) throw new Error('Should have failed');
    });

    await test('Validation - missing required field', async () => {
        const res = await post('/v1/telemetry', {
            type: 'VEHICLE',
            vehicleId: 'TEST001',
            timestamp: new Date().toISOString(),
        });
        if (res.success) throw new Error('Should have failed');
    });

    await test('Link vehicle to meter', async () => {
        const res = await post('/v1/analytics/link', {
            vehicleId: 'TEST001',
            meterId: 'MTEST001',
        });
        if (!res.success) throw new Error(res.error);
    });

    await test('Queue stats', async () => {
        const res = await get('/v1/telemetry/queue');
        if (!res.success) throw new Error(res.error);
    });

    await test('Flush queues', async () => {
        const res = await post('/v1/telemetry/flush', {});
        if (!res.success) throw new Error(res.error);
    });

    await new Promise((r) => setTimeout(r, 1000));

    await test('Get analytics', async () => {
        const res = await get('/v1/analytics/performance/TEST001');
        if (!res.success) throw new Error(res.error);
        if (res.data.analytics.efficiencyRatio === undefined) throw new Error('Missing efficiency');
    });

    await test('Analytics - not found', async () => {
        const res = await get('/v1/analytics/performance/NONEXISTENT');
        if (res.success) throw new Error('Should have returned 404');
    });

    await test('Failed logs', async () => {
        const res = await get('/v1/logs/failed');
        if (!res.success) throw new Error(res.error);
    });

    console.log('\nTests complete!');
}

runTests();

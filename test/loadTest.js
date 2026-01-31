const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const NUM_VEHICLES = 10000;
const NUM_METERS = 1000;
const CONCURRENT_BATCH = 100;

async function sendRequest(endpoint, data) {
    try {
        const response = await fetch(`${BASE_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return await response.json();
    } catch (error) {
        return null;
    }
}

function generateVehicleTelemetry(vehicleId) {
    return {
        type: 'VEHICLE',
        vehicleId: `VH${String(vehicleId).padStart(4, '0')}`,
        timestamp: new Date().toISOString(),
        soc: Math.random() * 100,
        kwhDeliveredDc: Math.random() * 50 + 10,
        batteryTemp: Math.random() * 20 + 25,
    };
}

function generateMeterTelemetry(meterId) {
    return {
        type: 'METER',
        meterId: `MT${String(meterId).padStart(4, '0')}`,
        timestamp: new Date().toISOString(),
        kwhConsumedAc: Math.random() * 60 + 15,
        voltage: Math.random() * 20 + 220,
    };
}

async function sendInBatches(items, batchSize) {
    let success = 0;
    let failed = 0;

    for (let i = 0; i < items.length; i += batchSize) {
        const batch = items.slice(i, i + batchSize);
        const results = await Promise.all(
            batch.map((item) => sendRequest('/v1/telemetry', item))
        );
        success += results.filter((r) => r && r.success).length;
        failed += results.filter((r) => !r || !r.success).length;

        process.stdout.write(`\rSent ${i + batch.length}/${items.length} - Success: ${success}, Failed: ${failed}`);
    }
    console.log();
    return { success, failed };
}

async function linkVehiclesToMeters() {
    console.log('Linking vehicles to meters...');
    const links = Math.min(NUM_VEHICLES, NUM_METERS);
    for (let i = 1; i <= links; i += CONCURRENT_BATCH) {
        const batch = [];
        for (let j = i; j < Math.min(i + CONCURRENT_BATCH, links + 1); j++) {
            batch.push(sendRequest('/v1/analytics/link', {
                vehicleId: `VH${String(j).padStart(4, '0')}`,
                meterId: `MT${String(j).padStart(4, '0')}`,
            }));
        }
        await Promise.all(batch);
    }
    console.log('Linking complete');
}

async function checkHealth() {
    try {
        const response = await fetch(`${BASE_URL}/health`);
        const data = await response.json();
        console.log('Health:', JSON.stringify(data));
        return data.status === 'ok';
    } catch (error) {
        console.error('Health check failed');
        return false;
    }
}

async function checkQueueStats() {
    try {
        const response = await fetch(`${BASE_URL}/v1/telemetry/queue`);
        const data = await response.json();
        console.log('Queue:', JSON.stringify(data.data));
    } catch (error) {
        console.error('Queue stats failed');
    }
}

async function testAnalytics(vehicleId) {
    try {
        const response = await fetch(`${BASE_URL}/v1/analytics/performance/${vehicleId}`);
        const data = await response.json();
        if (data.success) {
            console.log(`${vehicleId}: Efficiency ${data.data.analytics.efficiencyRatio}% (${data.data.analytics.efficiencyStatus})`);
        }
    } catch (error) {
        console.error('Analytics failed');
    }
}

async function runLoadTest() {
    console.log(`\nLoad Test: ${NUM_VEHICLES} vehicles, ${NUM_METERS} meters`);
    console.log(`Batch size: ${CONCURRENT_BATCH} concurrent requests`);
    console.log('---');

    const healthy = await checkHealth();
    if (!healthy) {
        console.log('Server not healthy');
        return;
    }

    await linkVehiclesToMeters();

    const allTelemetry = [];
    for (let i = 1; i <= NUM_VEHICLES; i++) {
        allTelemetry.push(generateVehicleTelemetry(i));
    }
    for (let i = 1; i <= NUM_METERS; i++) {
        allTelemetry.push(generateMeterTelemetry(i));
    }

    console.log(`\nSending ${allTelemetry.length} telemetry records...`);
    const start = Date.now();
    const { success, failed } = await sendInBatches(allTelemetry, CONCURRENT_BATCH);
    const duration = (Date.now() - start) / 1000;

    console.log(`\nCompleted in ${duration.toFixed(1)}s`);
    console.log(`Throughput: ${Math.round(success / duration)} requests/sec`);

    await checkQueueStats();

    console.log('\nFlushing...');
    await sendRequest('/v1/telemetry/flush', {});
    await new Promise((r) => setTimeout(r, 2000));

    console.log('\nAnalytics:');
    await testAnalytics('VH0001');
    await testAnalytics('VH0500');
    await testAnalytics('VH5000');

    console.log('\nDone!');
}

runLoadTest();

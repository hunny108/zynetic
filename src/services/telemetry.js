const redis = require('../database/redis');
const VehicleTelemetryHistory = require('../models/vehicleTelemetryHistory');
const VehicleLiveStatus = require('../models/vehicleLiveStatus');
const MeterTelemetryHistory = require('../models/meterTelemetryHistory');
const MeterLiveStatus = require('../models/meterLiveStatus');
const { logFailedTelemetry } = require('../utils/logger');

const VEHICLE_QUEUE = 'telemetry:vehicle:queue';
const METER_QUEUE = 'telemetry:meter:queue';
const BATCH_SIZE = 500;
const FLUSH_INTERVAL = 3000;

let isDbHealthy = true;
let flushTimer = null;

async function checkDbHealth() {
    try {
        await VehicleLiveStatus.findOne({ limit: 1 });
        isDbHealthy = true;
        return true;
    } catch (error) {
        isDbHealthy = false;
        console.error('DB health check failed:', error.message);
        return false;
    }
}

async function handleVehicleTelemetry(data) {
    const payload = JSON.stringify({ ...data, queuedAt: Date.now() });

    await redis.lpush(VEHICLE_QUEUE, payload);

    await redis.hset('vehicle:live:' + data.vehicleId, {
        vehicleId: data.vehicleId,
        timestamp: data.timestamp,
        soc: data.soc || '',
        kwhDeliveredDc: data.kwhDeliveredDc || '',
        batteryTemp: data.batteryTemp || '',
    });

    const queueLength = await redis.llen(VEHICLE_QUEUE);
    if (queueLength >= BATCH_SIZE) {
        flushVehicleQueue();
    }

    return { vehicleId: data.vehicleId, queued: true };
}

async function handleMeterTelemetry(data) {
    const payload = JSON.stringify({ ...data, queuedAt: Date.now() });

    await redis.lpush(METER_QUEUE, payload);

    await redis.hset('meter:live:' + data.meterId, {
        meterId: data.meterId,
        timestamp: data.timestamp,
        kwhConsumedAc: data.kwhConsumedAc || '',
        voltage: data.voltage || '',
    });

    const queueLength = await redis.llen(METER_QUEUE);
    if (queueLength >= BATCH_SIZE) {
        flushMeterQueue();
    }

    return { meterId: data.meterId, queued: true };
}

async function flushVehicleQueue() {
    if (!isDbHealthy) {
        const healthy = await checkDbHealth();
        if (!healthy) {
            console.log('DB still down, skipping vehicle flush');
            return;
        }
    }

    const items = await redis.lrange(VEHICLE_QUEUE, -BATCH_SIZE, -1);
    if (items.length === 0) return;

    try {
        const records = items.map((item) => {
            const data = JSON.parse(item);
            return {
                vehicleId: data.vehicleId,
                timestamp: new Date(data.timestamp),
                soc: data.soc,
                kwhDeliveredDc: data.kwhDeliveredDc,
                batteryTemp: data.batteryTemp,
            };
        });

        await VehicleTelemetryHistory.bulkCreate(records);
        await redis.ltrim(VEHICLE_QUEUE, 0, -(items.length + 1));

        for (const data of records) {
            await VehicleLiveStatus.upsert({
                vehicleId: data.vehicleId,
                lastTimestamp: data.timestamp,
                soc: data.soc,
                kwhDeliveredDc: data.kwhDeliveredDc,
                batteryTemp: data.batteryTemp,
            });
        }

        console.log(`Flushed ${items.length} vehicle records to DB`);
    } catch (error) {
        isDbHealthy = false;
        console.error('Vehicle flush failed:', error.message);
        await logFailedTelemetry('VEHICLE_BATCH_FLUSH', { count: items.length }, error);
    }
}

async function flushMeterQueue() {
    if (!isDbHealthy) {
        const healthy = await checkDbHealth();
        if (!healthy) {
            console.log('DB still down, skipping meter flush');
            return;
        }
    }

    const items = await redis.lrange(METER_QUEUE, -BATCH_SIZE, -1);
    if (items.length === 0) return;

    try {
        const records = items.map((item) => {
            const data = JSON.parse(item);
            return {
                meterId: data.meterId,
                timestamp: new Date(data.timestamp),
                kwhConsumedAc: data.kwhConsumedAc,
                voltage: data.voltage,
            };
        });

        await MeterTelemetryHistory.bulkCreate(records);
        await redis.ltrim(METER_QUEUE, 0, -(items.length + 1));

        for (const data of records) {
            await MeterLiveStatus.upsert({
                meterId: data.meterId,
                lastTimestamp: data.timestamp,
                kwhConsumedAc: data.kwhConsumedAc,
                voltage: data.voltage,
            });
        }

        console.log(`Flushed ${items.length} meter records to DB`);
    } catch (error) {
        isDbHealthy = false;
        console.error('Meter flush failed:', error.message);
        await logFailedTelemetry('METER_BATCH_FLUSH', { count: items.length }, error);
    }
}

function startFlushTimer() {
    flushTimer = setInterval(async () => {
        await flushVehicleQueue();
        await flushMeterQueue();
    }, FLUSH_INTERVAL);
    console.log(`Flush timer started (${FLUSH_INTERVAL}ms interval)`);
}

function stopFlushTimer() {
    if (flushTimer) {
        clearInterval(flushTimer);
        flushTimer = null;
    }
}

async function getQueueStats() {
    const vehicleQueueLen = await redis.llen(VEHICLE_QUEUE);
    const meterQueueLen = await redis.llen(METER_QUEUE);
    return {
        vehicleQueue: vehicleQueueLen,
        meterQueue: meterQueueLen,
        dbHealthy: isDbHealthy,
    };
}

module.exports = {
    handleVehicleTelemetry,
    handleMeterTelemetry,
    flushVehicleQueue,
    flushMeterQueue,
    startFlushTimer,
    stopFlushTimer,
    getQueueStats,
    checkDbHealth,
};

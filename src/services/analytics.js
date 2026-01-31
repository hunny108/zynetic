const { Op } = require('sequelize');
const redis = require('../database/redis');
const VehicleTelemetryHistory = require('../models/vehicleTelemetryHistory');
const VehicleLiveStatus = require('../models/vehicleLiveStatus');
const MeterTelemetryHistory = require('../models/meterTelemetryHistory');
const MeterLiveStatus = require('../models/meterLiveStatus');
const VehicleMeterLink = require('../models/vehicleMeterLink');

const CACHE_TTL = 60;

async function getVehiclePerformance(vehicleId) {
    const cacheKey = `analytics:${vehicleId}`;

    const cached = await redis.get(cacheKey);
    if (cached) {
        const ttl = await redis.ttl(cacheKey);
        const data = JSON.parse(cached);
        data.cacheRefreshIn = ttl;
        return data;
    }

    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const vehicleStatus = await VehicleLiveStatus.findByPk(vehicleId);
    if (!vehicleStatus) {
        return null;
    }

    const link = await VehicleMeterLink.findByPk(vehicleId);
    const meterId = link ? link.meterId : null;

    const vehicleHistory = await VehicleTelemetryHistory.findAll({
        where: {
            vehicleId,
            timestamp: { [Op.gte]: last24h },
        },
        order: [['timestamp', 'ASC']],
    });

    let meterHistory = [];
    if (meterId) {
        meterHistory = await MeterTelemetryHistory.findAll({
            where: {
                meterId,
                timestamp: { [Op.gte]: last24h },
            },
            order: [['timestamp', 'ASC']],
        });
    }

    let totalDcDelivered = 0;
    if (vehicleHistory.length >= 2) {
        const first = parseFloat(vehicleHistory[0].kwhDeliveredDc) || 0;
        const last = parseFloat(vehicleHistory[vehicleHistory.length - 1].kwhDeliveredDc) || 0;
        totalDcDelivered = last - first;
    }

    let totalAcConsumed = 0;
    if (meterHistory.length >= 2) {
        const first = parseFloat(meterHistory[0].kwhConsumedAc) || 0;
        const last = parseFloat(meterHistory[meterHistory.length - 1].kwhConsumedAc) || 0;
        totalAcConsumed = last - first;
    }

    const batteryTemps = vehicleHistory
        .map((h) => parseFloat(h.batteryTemp) || 0)
        .filter((t) => t > 0);
    const avgBatteryTemp =
        batteryTemps.length > 0
            ? batteryTemps.reduce((a, b) => a + b, 0) / batteryTemps.length
            : 0;

    const efficiencyRatio =
        totalAcConsumed > 0 ? (totalDcDelivered / totalAcConsumed) * 100 : 0;

    const efficiencyStatus = efficiencyRatio >= 85 ? 'HEALTHY' : 'CRITICAL';

    const result = {
        vehicleId,
        meterId,
        period: {
            start: last24h.toISOString(),
            end: now.toISOString(),
        },
        currentStatus: {
            soc: vehicleStatus.soc,
            kwhDeliveredDc: vehicleStatus.kwhDeliveredDc,
            batteryTemp: vehicleStatus.batteryTemp,
            lastUpdated: vehicleStatus.lastTimestamp,
        },
        analytics: {
            totalEnergyConsumedAc: Math.round(totalAcConsumed * 100) / 100,
            totalEnergyDeliveredDc: Math.round(totalDcDelivered * 100) / 100,
            efficiencyRatio: Math.round(efficiencyRatio * 100) / 100,
            efficiencyStatus,
            avgBatteryTemp: Math.round(avgBatteryTemp * 100) / 100,
        },
        dataPoints: {
            vehicle: vehicleHistory.length,
            meter: meterHistory.length,
        },
        cached: false,
        cacheRefreshIn: CACHE_TTL,
    };

    await redis.setex(cacheKey, CACHE_TTL, JSON.stringify({ ...result, cached: true }));

    return result;
}

async function linkVehicleToMeter(vehicleId, meterId) {
    await VehicleMeterLink.upsert({ vehicleId, meterId });
    await redis.del(`analytics:${vehicleId}`);
    return { vehicleId, meterId };
}

module.exports = { getVehiclePerformance, linkVehicleToMeter };

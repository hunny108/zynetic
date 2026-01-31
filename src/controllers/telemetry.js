const Joi = require('joi');
const telemetryService = require('../services/telemetry');

const vehicleSchema = Joi.object({
    type: Joi.string().required(),
    vehicleId: Joi.string().required(),
    timestamp: Joi.string().required(),
    soc: Joi.number(),
    kwhDeliveredDc: Joi.number().required(),
    batteryTemp: Joi.number(),
});

const meterSchema = Joi.object({
    type: Joi.string().required(),
    meterId: Joi.string().required(),
    timestamp: Joi.string().required(),
    kwhConsumedAc: Joi.number().required(),
    voltage: Joi.number(),
});

async function ingestTelemetry(req, res) {
    try {
        const payload = req.body;

        if (!payload.type) {
            return res.status(400).json({ success: false, error: 'type is required' });
        }

        if (payload.type === 'VEHICLE') {
            const { error, value } = vehicleSchema.validate(payload);
            if (error) {
                return res.status(400).json({ success: false, error: error.message });
            }
            const result = await telemetryService.handleVehicleTelemetry(value);
            return res.status(201).json({ success: true, data: result });
        }

        if (payload.type === 'METER') {
            const { error, value } = meterSchema.validate(payload);
            if (error) {
                return res.status(400).json({ success: false, error: error.message });
            }
            const result = await telemetryService.handleMeterTelemetry(value);
            return res.status(201).json({ success: true, data: result });
        }

        return res.status(400).json({ success: false, error: 'Invalid type' });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

async function getQueueStats(req, res) {
    try {
        const stats = await telemetryService.getQueueStats();
        return res.json({ success: true, data: stats });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

async function flushQueues(req, res) {
    try {
        await telemetryService.flushVehicleQueue();
        await telemetryService.flushMeterQueue();
        return res.json({ success: true, message: 'Queues flushed' });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

module.exports = { ingestTelemetry, getQueueStats, flushQueues };

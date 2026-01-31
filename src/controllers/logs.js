const { getFailedLogs } = require('../utils/logger');
const FailedTelemetryLog = require('../models/failedTelemetryLog');

async function getFailedTelemetryLogs(req, res) {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const logs = await getFailedLogs(limit);
        return res.json({ success: true, count: logs.length, data: logs });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

async function markLogResolved(req, res) {
    try {
        const { id } = req.params;
        const log = await FailedTelemetryLog.findByPk(id);
        if (!log) {
            return res.status(404).json({ success: false, error: 'Log not found' });
        }
        await log.update({ resolved: true });
        return res.json({ success: true, message: 'Log resolved' });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

module.exports = { getFailedTelemetryLogs, markLogResolved };

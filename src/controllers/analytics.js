const analyticsService = require('../services/analytics');

async function getVehiclePerformance(req, res) {
    try {
        const { vehicleId } = req.params;

        if (!vehicleId) {
            return res.status(400).json({ success: false, error: 'Vehicle ID required' });
        }

        const analytics = await analyticsService.getVehiclePerformance(vehicleId);

        if (!analytics) {
            return res.status(404).json({ success: false, error: 'Vehicle not found' });
        }

        return res.json({ success: true, data: analytics });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

async function linkVehicleToMeter(req, res) {
    try {
        const { vehicleId, meterId } = req.body;

        if (!vehicleId || !meterId) {
            return res.status(400).json({ success: false, error: 'vehicleId and meterId required' });
        }

        const result = await analyticsService.linkVehicleToMeter(vehicleId, meterId);
        return res.json({ success: true, data: result });
    } catch (err) {
        console.error('Error:', err);
        return res.status(500).json({ success: false, error: 'Server error' });
    }
}

module.exports = { getVehiclePerformance, linkVehicleToMeter };

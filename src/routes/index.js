const express = require('express');
const router = express.Router();

const telemetryController = require('../controllers/telemetry');
const analyticsController = require('../controllers/analytics');
const logsController = require('../controllers/logs');

/**
 * @swagger
 * /telemetry:
 *   post:
 *     summary: Ingest telemetry data
 *     tags: [Telemetry]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - $ref: '#/components/schemas/MeterTelemetry'
 *               - $ref: '#/components/schemas/VehicleTelemetry'
 *     responses:
 *       201:
 *         description: Data queued successfully
 *       400:
 *         description: Validation error
 */
router.post('/telemetry', telemetryController.ingestTelemetry);

/**
 * @swagger
 * /telemetry/queue:
 *   get:
 *     summary: Get queue statistics
 *     tags: [Telemetry]
 *     responses:
 *       200:
 *         description: Queue stats
 */
router.get('/telemetry/queue', telemetryController.getQueueStats);

/**
 * @swagger
 * /telemetry/flush:
 *   post:
 *     summary: Manually flush queues to database
 *     tags: [Telemetry]
 *     responses:
 *       200:
 *         description: Queues flushed
 */
router.post('/telemetry/flush', telemetryController.flushQueues);

/**
 * @swagger
 * /analytics/performance/{vehicleId}:
 *   get:
 *     summary: Get 24h vehicle performance analytics
 *     tags: [Analytics]
 *     parameters:
 *       - in: path
 *         name: vehicleId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Analytics data
 *       404:
 *         description: Vehicle not found
 */
router.get('/analytics/performance/:vehicleId', analyticsController.getVehiclePerformance);

/**
 * @swagger
 * /analytics/link:
 *   post:
 *     summary: Link vehicle to meter for efficiency calculation
 *     tags: [Analytics]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               vehicleId:
 *                 type: string
 *               meterId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Link created
 */
router.post('/analytics/link', analyticsController.linkVehicleToMeter);

/**
 * @swagger
 * /logs/failed:
 *   get:
 *     summary: Get failed telemetry logs
 *     tags: [Logs]
 *     responses:
 *       200:
 *         description: Failed logs list
 */
router.get('/logs/failed', logsController.getFailedTelemetryLogs);

/**
 * @swagger
 * /logs/failed/{id}/resolve:
 *   patch:
 *     summary: Mark failed log as resolved
 *     tags: [Logs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Log resolved
 */
router.patch('/logs/failed/:id/resolve', logsController.markLogResolved);

/**
 * @swagger
 * components:
 *   schemas:
 *     MeterTelemetry:
 *       type: object
 *       required:
 *         - type
 *         - meterId
 *         - kwhConsumedAc
 *         - timestamp
 *       properties:
 *         type:
 *           type: string
 *           enum: [METER]
 *         meterId:
 *           type: string
 *         kwhConsumedAc:
 *           type: number
 *         voltage:
 *           type: number
 *         timestamp:
 *           type: string
 *           format: date-time
 *     VehicleTelemetry:
 *       type: object
 *       required:
 *         - type
 *         - vehicleId
 *         - kwhDeliveredDc
 *         - timestamp
 *       properties:
 *         type:
 *           type: string
 *           enum: [VEHICLE]
 *         vehicleId:
 *           type: string
 *         soc:
 *           type: number
 *         kwhDeliveredDc:
 *           type: number
 *         batteryTemp:
 *           type: number
 *         timestamp:
 *           type: string
 *           format: date-time
 */

module.exports = router;

const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '../../logs');
const FAILED_LOG_FILE = path.join(LOG_DIR, 'failed_telemetry.log');

let FailedTelemetryLog = null;

function initLogger(model) {
    FailedTelemetryLog = model;
    if (!fs.existsSync(LOG_DIR)) {
        fs.mkdirSync(LOG_DIR, { recursive: true });
    }
}

async function logFailedTelemetry(type, data, error) {
    const logEntry = {
        timestamp: new Date().toISOString(),
        type,
        data,
        error: error.message || String(error),
        stack: error.stack,
    };

    const logLine = JSON.stringify(logEntry) + '\n';
    fs.appendFileSync(FAILED_LOG_FILE, logLine);

    console.error(`[ALERT] ${type} telemetry ingestion failed:`, error.message);

    if (FailedTelemetryLog) {
        try {
            await FailedTelemetryLog.create({
                type,
                payload: data,
                errorMessage: error.message || String(error),
                errorStack: error.stack,
            });
        } catch (dbError) {
            console.error('[ALERT] Failed to save error to database:', dbError.message);
        }
    }

    return logEntry;
}

async function getFailedLogs(limit = 100) {
    if (FailedTelemetryLog) {
        return await FailedTelemetryLog.findAll({
            where: { resolved: false },
            order: [['created_at', 'DESC']],
            limit,
        });
    }

    if (!fs.existsSync(FAILED_LOG_FILE)) {
        return [];
    }

    const content = fs.readFileSync(FAILED_LOG_FILE, 'utf-8');
    const lines = content.trim().split('\n').filter(Boolean);
    return lines.map((line) => JSON.parse(line)).slice(-limit);
}

module.exports = { initLogger, logFailedTelemetry, getFailedLogs };

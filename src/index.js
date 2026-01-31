const express = require('express');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const sequelize = require('./database');
const redis = require('./database/redis');
const routes = require('./routes');
const swaggerSpec = require('./swagger');
const { initLogger } = require('./utils/logger');
const { startFlushTimer } = require('./services/telemetry');
const FailedTelemetryLog = require('./models/failedTelemetryLog');
require('./models/vehicleMeterLink');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/health', async (req, res) => {
    let dbStatus = 'ok';
    let redisStatus = 'ok';

    try {
        await sequelize.authenticate();
    } catch (e) {
        dbStatus = 'down';
    }

    try {
        await redis.ping();
    } catch (e) {
        redisStatus = 'down';
    }

    res.json({
        status: dbStatus === 'ok' && redisStatus === 'ok' ? 'ok' : 'degraded',
        db: dbStatus,
        redis: redisStatus,
        timestamp: new Date().toISOString(),
    });
});

app.use('/v1', routes);

app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error' });
});

async function start() {
    try {
        await sequelize.sync({ alter: false });
        console.log('Database synced');

        initLogger(FailedTelemetryLog);
        startFlushTimer();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`Swagger docs: http://localhost:${PORT}/docs`);
        });
    } catch (err) {
        console.error('Failed to start:', err);
        process.exit(1);
    }
}

start();

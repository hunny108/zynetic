const Redis = require('ioredis');

const redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    maxRetriesPerRequest: 3,
    retryDelayOnFailover: 100,
});

redis.on('error', (err) => {
    console.error('Redis error:', err.message);
});

redis.on('connect', () => {
    console.log('Redis connected');
});

module.exports = redis;

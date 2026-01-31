# Energy Telemetry System - Architecture Documentation

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        INGESTION FLOW                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Smart Meters ──┐                                               │
│  (10,000+)      │     ┌─────────┐     ┌─────────┐     ┌──────┐ │
│                 ├────▶│   API   │────▶│  Redis  │────▶│  DB  │ │
│  EV Vehicles ───┘     │ Server  │     │  Queue  │     │      │ │
│  (10,000+)            └─────────┘     └─────────┘     └──────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Database Schema (PostgreSQL)

### Hot Storage (Live Status - UPSERT)

| Table | Purpose | Primary Key |
|-------|---------|-------------|
| `vehicle_live_status` | Current vehicle state | `vehicle_id` |
| `meter_live_status` | Current meter state | `meter_id` |

### Cold Storage (History - INSERT only)

| Table | Purpose | Index |
|-------|---------|-------|
| `vehicle_telemetry_history` | Audit trail | `(vehicle_id, timestamp DESC)` |
| `meter_telemetry_history` | Audit trail | `(meter_id, timestamp DESC)` |

### Link Table

| Table | Purpose |
|-------|---------|
| `vehicle_meter_link` | Correlate vehicle to meter for efficiency |

---

## Redis Keys

### Telemetry Queues

| Key | Type | Purpose |
|-----|------|---------|
| `telemetry:vehicle:queue` | List | Pending vehicle data |
| `telemetry:meter:queue` | List | Pending meter data |

**Operations:**
- `LPUSH` - Add new telemetry
- `LRANGE` - Get batch for flush
- `LTRIM` - Remove flushed items

### Live Status Cache

| Key Pattern | Type | Purpose |
|-------------|------|---------|
| `vehicle:live:{vehicleId}` | Hash | Latest vehicle state |
| `meter:live:{meterId}` | Hash | Latest meter state |

**Operations:**
- `HSET` - Update on ingestion

### Analytics Cache

| Key Pattern | Type | TTL |
|-------------|------|-----|
| `analytics:{vehicleId}` | String (JSON) | 60 seconds |

**Operations:**
- `GET` - Check cache
- `SETEX` - Store with TTL
- `TTL` - Get remaining seconds

---

## Data Flow

### 1. Ingestion (Write Path)

```
Request → Validate → Redis Queue → Response (instant)
                         │
                    Background
                         │
                         ▼
                   Batch Flush
                   (500 records or 3 seconds)
                         │
                         ▼
              ┌──────────┴──────────┐
              ▼                     ▼
         History Table         Live Status
         (INSERT)              (UPSERT)
```

### 2. Analytics (Read Path)

```
Request → Check Redis Cache
              │
              ├── HIT → Return cached (with TTL)
              │
              └── MISS → Query DB → Compute → Cache → Return
```

---

## Efficiency Calculation

```
Efficiency = (DC Delivered / AC Consumed) × 100

≥85% → HEALTHY
<85% → CRITICAL (hardware fault or energy leakage)
```

**Data Used:**
- `kwhDeliveredDc` from vehicle history
- `kwhConsumedAc` from linked meter history
- Formula: `(last_reading - first_reading)` for 24h period

---

## Batch Flush Process

```javascript
BATCH_SIZE = 500
FLUSH_INTERVAL = 3000ms

Every 3 seconds:
  1. Check DB health
  2. Get up to 500 items from queue
  3. bulkCreate to history table
  4. upsert each to live status table
  5. Remove flushed items from queue
```

**DB Down Handling:**
- Skip flush if DB unhealthy
- Data stays safe in Redis (persisted)
- Auto-retry when DB recovers

---

## Connection Pool

```javascript
PostgreSQL Pool:
  max: 20 connections
  min: 5 connections
  acquire: 30s timeout
  idle: 10s before release
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/v1/telemetry` | Ingest meter/vehicle |
| GET | `/v1/telemetry/queue` | Queue stats |
| POST | `/v1/telemetry/flush` | Manual flush |
| GET | `/v1/analytics/performance/:vehicleId` | 24h analytics |
| POST | `/v1/analytics/link` | Link vehicle to meter |
| GET | `/health` | DB + Redis status |
| GET | `/docs` | Swagger UI |

---

## Scale Capacity

| Metric | Value |
|--------|-------|
| Daily records | 14.4M (10K devices × 2 streams × 1440 min) |
| Records/second | ~167 |
| Redis capacity | 100,000+ ops/sec |
| Utilization | <0.2% of Redis capacity |

---

## File Structure

```
src/
├── controllers/
│   ├── telemetry.js      → Ingestion endpoint
│   ├── analytics.js      → Performance endpoint
│   └── logs.js           → Failed logs endpoint
├── services/
│   ├── telemetry.js      → Queue + batch flush logic
│   └── analytics.js      → 24h calculation + caching
├── models/
│   ├── vehicleTelemetryHistory.js
│   ├── vehicleLiveStatus.js
│   ├── meterTelemetryHistory.js
│   ├── meterLiveStatus.js
│   ├── vehicleMeterLink.js
│   └── failedTelemetryLog.js
├── database/
│   ├── index.js          → PostgreSQL connection
│   └── redis.js          → Redis connection
├── routes/
│   └── index.js          → Route definitions + Swagger
├── utils/
│   └── logger.js         → Failed log handling
├── index.js              → App entry
├── cluster.js            → Multi-core mode
└── swagger.js            → API docs config
```

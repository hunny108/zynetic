# Energy Telemetry API

High-scale ingestion for Smart Meters and EV Fleet telemetry.

## Quick Start

```bash
# Start services
docker-compose up -d

# Run API
npm run dev

# Test
npm test
npm run test:load
```

## How It Works
Telemetry → Redis Queue → Batch Write → PostgreSQL
(instant)      (500/3s)

- Incoming data queues instantly in Redis
- Background job flushes to PostgreSQL in batches
- If DB is down, data stays safe in Redis

## API

bash
# Ingest meter
POST /v1/telemetry
{"type":"METER", "meterId":"MT001", "kwhConsumedAc":52.8, "voltage":230, "timestamp":"..."}

# Ingest vehicle
POST /v1/telemetry
{"type":"VEHICLE", "vehicleId":"VH001", "soc":85, "kwhDeliveredDc":45.2, "batteryTemp":32, "timestamp":"..."}

# Link vehicle to meter (for efficiency calc)
POST /v1/analytics/link
{"vehicleId":"VH001", "meterId":"MT001"}

# Get 24h analytics
GET /v1/analytics/performance/VH001
```

## Analytics Response

```json
{
  "totalEnergyConsumedAc": 520.5,
  "totalEnergyDeliveredDc": 442.4,
  "efficiencyRatio": 85.0,
  "efficiencyStatus": "HEALTHY",
  "avgBatteryTemp": 31.2
}
```

Efficiency = DC / AC × 100
- ≥85% = HEALTHY
- 70-84% = WARNING  
- <70% = CRITICAL (hardware fault)

## Production Scaling

```bash
# Use all CPU cores ( if you have more than 1 core)
npm run start:cluster

Future: Kafka for 100M+ Records ( personal suggestion for the future)

If data sources grow beyond current capacity:
Devices → Kafka Topics → Consumer Workers → Redis → PostgreSQL

Why Kafka:
- Handles 1M+ msgs/sec
- Persistent message storage
- Multiple consumers
- Replay capability

Current Redis approach handles 14.4M/day easily kafka needed only if sources multiply 10x

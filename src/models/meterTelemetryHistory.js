const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const MeterTelemetryHistory = sequelize.define(
    'MeterTelemetryHistory',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        meterId: {
            type: DataTypes.STRING(50),
            allowNull: false,
            field: 'meter_id',
        },
        kwhConsumedAc: {
            type: DataTypes.DECIMAL(12, 4),
            allowNull: false,
            field: 'kwh_consumed_ac',
        },
        voltage: {
            type: DataTypes.DECIMAL(8, 2),
            allowNull: true,
        },
        timestamp: {
            type: DataTypes.DATE,
            allowNull: false,
        },
    },
    {
        tableName: 'meter_telemetry_history',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: false,
        indexes: [
            {
                name: 'idx_meter_history_device_time',
                fields: ['meter_id', { name: 'timestamp', order: 'DESC' }],
            },
        ],
    }
);

module.exports = MeterTelemetryHistory;

const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const VehicleTelemetryHistory = sequelize.define(
    'VehicleTelemetryHistory',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        vehicleId: {
            type: DataTypes.STRING(50),
            allowNull: false,
            field: 'vehicle_id',
        },
        soc: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: true,
        },
        kwhDeliveredDc: {
            type: DataTypes.DECIMAL(12, 4),
            allowNull: false,
            field: 'kwh_delivered_dc',
        },
        batteryTemp: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: true,
            field: 'battery_temp',
        },
        timestamp: {
            type: DataTypes.DATE,
            allowNull: false,
        },
    },
    {
        tableName: 'vehicle_telemetry_history',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: false,
        indexes: [
            {
                name: 'idx_vehicle_history_device_time',
                fields: ['vehicle_id', { name: 'timestamp', order: 'DESC' }],
            },
        ],
    }
);

module.exports = VehicleTelemetryHistory;

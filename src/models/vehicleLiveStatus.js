const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const VehicleLiveStatus = sequelize.define(
    'VehicleLiveStatus',
    {
        vehicleId: {
            type: DataTypes.STRING(50),
            primaryKey: true,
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
        lastTimestamp: {
            type: DataTypes.DATE,
            allowNull: false,
            field: 'last_timestamp',
        },
    },
    {
        tableName: 'vehicle_live_status',
        timestamps: true,
        createdAt: false,
        updatedAt: 'updated_at',
    }
);

module.exports = VehicleLiveStatus;

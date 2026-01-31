const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const VehicleMeterLink = sequelize.define(
    'VehicleMeterLink',
    {
        vehicleId: {
            type: DataTypes.STRING(50),
            primaryKey: true,
            field: 'vehicle_id',
        },
        meterId: {
            type: DataTypes.STRING(50),
            allowNull: false,
            field: 'meter_id',
        },
    },
    {
        tableName: 'vehicle_meter_link',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
    }
);

module.exports = VehicleMeterLink;

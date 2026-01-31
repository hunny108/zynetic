const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const MeterLiveStatus = sequelize.define(
    'MeterLiveStatus',
    {
        meterId: {
            type: DataTypes.STRING(50),
            primaryKey: true,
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
        lastTimestamp: {
            type: DataTypes.DATE,
            allowNull: false,
            field: 'last_timestamp',
        },
    },
    {
        tableName: 'meter_live_status',
        timestamps: true,
        createdAt: false,
        updatedAt: 'updated_at',
    }
);

module.exports = MeterLiveStatus;

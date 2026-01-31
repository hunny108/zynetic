const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const FailedTelemetryLog = sequelize.define(
    'FailedTelemetryLog',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        type: {
            type: DataTypes.STRING(50),
            allowNull: false,
        },
        payload: {
            type: DataTypes.JSONB,
            allowNull: false,
        },
        errorMessage: {
            type: DataTypes.TEXT,
            allowNull: false,
            field: 'error_message',
        },
        errorStack: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: 'error_stack',
        },
        resolved: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
        },
    },
    {
        tableName: 'failed_telemetry_logs',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
    }
);

module.exports = FailedTelemetryLog;

const { DataTypes } = require('sequelize');

module.exports = model;

function model(sequelize) {
    const attributes = {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        operationId: { type: DataTypes.INTEGER, allowNull: false },
        panNumber: { type: DataTypes.STRING, allowNull: false },
    };

    const options = {
        timestamps: false
    };

    const OperationRecord = sequelize.define('operationRecords', attributes, options);

    // Define associations if any

    return OperationRecord;
}
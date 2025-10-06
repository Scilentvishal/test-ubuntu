// operations.js
const { DataTypes } = require('sequelize');

module.exports = model;

function model(sequelize) {
    const attributes = {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        name: { type: DataTypes.STRING, allowNull: false },
        emails: { type: DataTypes.STRING },
        filename: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING },
        retryCount: { type: DataTypes.INTEGER },
        clientId: { type: DataTypes.STRING },
        downloadLink: { type: DataTypes.STRING },
        noOfRecords: { type: DataTypes.INTEGER },
        fileLink: { type: DataTypes.STRING },
        fileSize: { type: DataTypes.INTEGER },
        createdDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        updateDate: { type: DataTypes.DATE },
    };

    const options = {
        timestamps: false
    };

    const Operation = sequelize.define('operations', attributes, options);

    // Define associations if any

    return Operation;
}

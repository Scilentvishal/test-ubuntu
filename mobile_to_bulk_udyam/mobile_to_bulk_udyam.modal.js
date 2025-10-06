// bulk_pan_to_udyams.js
const { DataTypes } = require('sequelize');

module.exports = model;

function model(sequelize) {
    const attributes = {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        name: { type: DataTypes.STRING, allowNull: false },
        emails: { type: DataTypes.STRING },
        mobileNumbers: { type: DataTypes.JSON, allowNull: false },
        status: { type: DataTypes.STRING },
        noOfRecords: { type: DataTypes.INTEGER },
        createdDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        updateDate: { type: DataTypes.DATE },
    };

    const options = {
        timestamps: false
    };

    const BulkMobileToUdyam = sequelize.define('bulk_mobile_to_udyam', attributes, options);

    // Define associations if any

    return BulkMobileToUdyam;
}

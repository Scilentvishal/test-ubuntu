// bulk_pan_to_udyams.js
const { DataTypes } = require('sequelize');

module.exports = model;

function model(sequelize) {
    const attributes = {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        recordId: { type: DataTypes.INTEGER, allowNull: false },
        mobileNumbers: { type: DataTypes.STRING, allowNull: false },
        status: { type: DataTypes.INTEGER },
        data: { type: DataTypes.TEXT, allowNull: true  },
        createdDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        updateDate: { type: DataTypes.DATE },
        errorMessage: { type: DataTypes.TEXT, allowNull:true }, 
    };

    const options = {
        timestamps: false
    };

    const BulkMobileToUdyamData = sequelize.define('mobile_to_udyam_data', attributes, options);

    // Define associations if any

    return BulkMobileToUdyamData;
}

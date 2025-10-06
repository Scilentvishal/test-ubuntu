const { DataTypes } = require('sequelize');

module.exports = model;

function model(sequelize) {
    const attributes = {
        userId: { type: DataTypes.INTEGER, allowNull: false },
        panNumber: { type: DataTypes.STRING, allowNull: false },
        name: { type: DataTypes.STRING },
        dateOfBirth: { type: DataTypes.DATEONLY },
        gender: { type: DataTypes.STRING },
        address: { type: DataTypes.TEXT },
        criminalRecords: { type: DataTypes.JSON },
        legalCases: { type: DataTypes.JSON },
        verificationStatus: { 
            type: DataTypes.ENUM('pending', 'verified', 'failed'), 
            defaultValue: 'pending' 
        },
        verificationDate: { type: DataTypes.DATE },
        createdAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        updatedAt: { type: DataTypes.DATE }
    };

    const options = {
        timestamps: true,
        defaultScope: {
            attributes: { exclude: ['createdAt', 'updatedAt'] }
        }
    };

    return sequelize.define('LegalIndividualData', attributes, options);
}

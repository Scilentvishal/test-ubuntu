const { DataTypes } = require("sequelize");
module.exports = model;

function model(sequelize) {
  const attributes = {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    emails: { type: DataTypes.STRING },
    panNumbers: { type: DataTypes.JSON, allowNull: false },
    status: { type: DataTypes.STRING },
    noOfRecords: { type: DataTypes.INTEGER },
    createdDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updateDate: { type: DataTypes.DATE },
};


  const options = {
    timestamps: false,
  };

  const BulkPanDetails = sequelize.define("BulkPanDetails", attributes, options);

  return BulkPanDetails;
}

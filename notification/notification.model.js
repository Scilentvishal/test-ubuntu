const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    recordId: { type: DataTypes.INTEGER, allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "pending",
    },
    readStatus: { type: DataTypes.BOOLEAN, defaultValue: false },
    reportName: { type: DataTypes.STRING, allowNull: true },
    reportType: { type: DataTypes.STRING, allowNull: true },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: { type: DataTypes.DATE, allowNull: true },
  };

  const options = {
    timestamps: false, // Disable automatic timestamp fields
  };

  return sequelize.define("Notification", attributes, options);
}

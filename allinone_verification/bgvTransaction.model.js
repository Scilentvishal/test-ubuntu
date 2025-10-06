// BgvTransaction.js
const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    bgv_details_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    user_id: { type: DataTypes.INTEGER },
    unique_key: { type: DataTypes.STRING, allowNull: true },
    type: { type: DataTypes.TEXT, allowNull: false },
    request: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.INTEGER, allowNull: false },
    details: { type: DataTypes.TEXT, allowNull: true },
    initial_response: { type: DataTypes.TEXT, allowNull: true },
    created_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  };

  const options = {
    timestamps: false, // Disables Sequelize's automatic timestamps
    underscored: true, // Keeps field names in snake_case format
  };

  const BGVTransaction = sequelize.define("bgv_transactions", attributes, options);

  return BGVTransaction;
}

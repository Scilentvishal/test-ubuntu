// crimeCheck.js
const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    request: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.INTEGER, allowNull: false },
    initial_response: { type: DataTypes.TEXT, allowNull: true },
    response: { type: DataTypes.TEXT, allowNull: true },
    summary: { type: DataTypes.TEXT, allowNull: true },
    ai_social_summary: { type: DataTypes.TEXT, allowNull: true },
    ai_credit_summary: { type: DataTypes.TEXT, allowNull: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    unique_key: { type: DataTypes.STRING, allowNull: false },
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

  const CrimeCheck = sequelize.define("crime_checks", attributes, options);

  return CrimeCheck;
}

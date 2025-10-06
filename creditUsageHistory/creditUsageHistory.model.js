// creditUsageHistory.js
const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    id: { 
      type: DataTypes.INTEGER, 
      primaryKey: true, 
      autoIncrement: true, 
      allowNull: false 
    },
    user_id: { 
      type: DataTypes.INTEGER, 
      allowNull: false 
    },
    owner_id: { 
      type: DataTypes.INTEGER, 
      allowNull: true 
    },
    verification_type: { 
      type: DataTypes.STRING, 
      allowNull: false 
    },
    payment: { 
      type: DataTypes.DECIMAL(10, 2), // For payment amount (precision and scale)
      allowNull: false 
    },
    recharge_amount: { 
      type: DataTypes.DECIMAL(10, 2), // For payment amount (precision and scale)
      allowNull: true 
    },
    running_balance: { 
      type: DataTypes.DECIMAL(10, 2), // For payment amount (precision and scale)
      allowNull: true 
    },
    created_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    request_data: { type: DataTypes.TEXT, allowNull: true },
  };

  const options = {
    timestamps: false, // Disables Sequelize's automatic timestamps
    underscored: true, // Keeps field names in snake_case format
  };

  const CreditUsageHistory = sequelize.define("credit_usage_history", attributes, options);

  return CreditUsageHistory;
}

const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    task_id: { type: DataTypes.UUID, allowNull: false },
    group_id: { type: DataTypes.UUID, allowNull: false },
    rc_number: { type: DataTypes.STRING, allowNull: false },
    risk_report: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
    request_id: { type: DataTypes.UUID, allowNull: true },
    status: { type: DataTypes.STRING, allowNull: true },
    initial_response: { type: DataTypes.JSON, allowNull: true },
    final_response: { type: DataTypes.JSON, allowNull: true },
    summary: { type: DataTypes.JSON, allowNull: true },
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
    timestamps: false,
    underscored: true,
  };

  const FullVehicleBackgroundCheck = sequelize.define("full-vehicle-background-check", attributes, options);
  return FullVehicleBackgroundCheck;
}

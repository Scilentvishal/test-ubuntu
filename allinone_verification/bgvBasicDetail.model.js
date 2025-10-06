const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER },
    session_id: { type: DataTypes.STRING, allowNull: false, unique: true },
    name: { type: DataTypes.STRING, allowNull: false },
    middle_name: { type: DataTypes.STRING, allowNull: true },
    surname: { type: DataTypes.STRING, allowNull: false },
    dob: { type: DataTypes.STRING, allowNull: true },
    pan_number: { type: DataTypes.STRING, allowNull: false },
    uan_number: { type: DataTypes.STRING, allowNull: true },
    // email: { type: DataTypes.STRING, allowNull: false },
    status: { type: DataTypes.INTEGER, allowNull: false },
    summary: { type: DataTypes.JSON, allowNull: true },
    ai_social_summary: { type: DataTypes.TEXT, allowNull: true },
    types: { type: DataTypes.JSON, allowNull: true },
    mobile_number: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        isNumeric: true, // Ensure mobile number is numeric
        len: [10, 10],   // Ensures the mobile number has exactly 10 digits
      }
    },
    address: { type: DataTypes.STRING, allowNull: false },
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

  const BasicDetail = sequelize.define("bgv_basic_detail", attributes, options);

  return BasicDetail;
}
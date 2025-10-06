const { DataTypes } = require("sequelize");

module.exports = model;


function model(sequelize) {
  const attributes = {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    cin: { type: DataTypes.STRING, allowNull: false },
    response_data: { type: DataTypes.JSON, allowNull: false },
    final_response: { type: DataTypes.JSON, allowNull: true },
    status: { type: DataTypes.INTEGER, allowNull: false },
    created_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  };

  const options = {
    timestamps: false, // Disables Sequelize's automatic timestamps
    underscored: true, // Keeps field names in snake_case format
  };

  const CompanyDataDownload = sequelize.define(
    "company_data_download",
    attributes,
    options
  );

  return CompanyDataDownload;
}

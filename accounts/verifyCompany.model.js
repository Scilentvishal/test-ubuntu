const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    accountId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    companyName: DataTypes.STRING,
    pan: DataTypes.STRING,
    gst: {
      type: DataTypes.STRING,
      allowNull: true, 
    },
    address: DataTypes.STRING,
    missMatch:  {
      type: DataTypes.STRING,
      allowNull: true,
    },
    created: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  };

  const options = {
    timestamps: false,
  };

  return sequelize.define("verifyCompanies", attributes, options);
}

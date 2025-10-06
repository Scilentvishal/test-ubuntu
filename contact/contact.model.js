const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        isEmail: true,
      },
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    created: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated: {
      type: DataTypes.DATE,
    },
  };

  const options = {
    timestamps: false, // Disable default timestamps (createdAt and updatedAt)
    defaultScope: {
      attributes: { exclude: [] }, // Default attributes to include
    },
    scopes: {
      withTimestamps: {
        timestamps: true, // Include timestamps for specific queries
      },
    },
  };

  return sequelize.define("contact", attributes, options);
}

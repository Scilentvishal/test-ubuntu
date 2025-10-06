const { DataTypes } = require("sequelize");

module.exports = model;

function model(sequelize) {
  const attributes = {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    orderId: { type: DataTypes.STRING, allowNull: false },
    gstNumber: { type: DataTypes.STRING, allowNull: true },
    amount: { type: DataTypes.INTEGER, allowNull: false },
    razorpayPaymentId: { type: DataTypes.STRING },
    razorpaySign: { type: DataTypes.STRING },
    status: {
      type: DataTypes.ENUM("pending", "failed", "success"),
      defaultValue: "pending",
    },
    createdDate: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    updatedDate: { type: DataTypes.DATE },
  };

  const options = {
    timestamps: false,
    createdAt: "createdDate",
    updatedAt: "updatedDate",
  };

  return sequelize.define("order", attributes, options);
}

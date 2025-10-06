const { DataTypes } = require("sequelize");

module.exports = function(sequelize) {
  const attributes = {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    accountId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'accounts',
        key: 'id'
      }
    },
    action: {
      type: DataTypes.ENUM('login', 'logout', 'password_change', 'profile_update', 'system_event'),
      allowNull: false
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true
    },
   
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  };

  const options = {
    timestamps: false,
    tableName: 'audit_logs',
    indexes: [
      {
        fields: ['accountId']
      },
      {
        fields: ['action']
      },
      {
        fields: ['createdAt']
      }
    ]
  };

  const AuditLog = sequelize.define("AuditLog", attributes, options);

  // Define associations
  AuditLog.associate = function(models) {
    AuditLog.belongsTo(models.Account, {
      foreignKey: 'accountId',
      as: 'account'
    });
  };

  return AuditLog;
};
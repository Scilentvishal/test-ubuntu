const config = require("../config.json");
const mysql = require("mysql2/promise");
const { Sequelize } = require("sequelize");

module.exports = db = {};
initialize();

async function initialize() {
  // create db if it doesn't already exist
  const { host, port, user, password, database } = config.database;
  // const connection = await mysql.createConnection({ host, port, user, password, define: {
  //     timestamps: false
  // }     });
  // await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\`;`);

  // connect to db
  const sequelize = new Sequelize(database, user, password, {
    host: host,
    port: port,
    dialect: "mysql",
    dialectOptions: {
      connectTimeout: 60000, // 60 seconds
    },
    logging: console.log,
    define: {
      timestamps: false,
    },
  });

  db.Sequelize = Sequelize;


  // init models and add them to the exported db object
  db.Account = require("../accounts/account.model")(sequelize);
  db.AuditLog = require("../auditlog/auditLog.model")(sequelize);
  db.verifyCompanies = require("../accounts/verifyCompany.model")(sequelize);
  db.RefreshToken = require("../accounts/refresh-token.model")(sequelize);
  db.Operations = require("../operations/operations.model")(sequelize);
  db.OperationsRecord = require("../operation_records/operation_records.model")(
    sequelize
  );
  db.CreateCreditUsageHistory =
    require("../creditUsageHistory/creditUsageHistory.model")(sequelize);
  db.CreateCreditUsageHistory.belongsTo(db.Account, {
    foreignKey: 'owner_id',
    as: "owner"
  });
  db.CreateCreditUsageHistory.belongsTo(db.Account, { foreignKey: 'user_id', as: "user" });

  db.CrimeCheck = require("../crime_check/crime.model")(sequelize);
  db.CrimeCheck.belongsTo(db.Account, { foreignKey: "user_id", as: "user" });

  db.BgvBasicDetail = require("../allinone_verification/bgvBasicDetail.model")(
    sequelize
  );

  db.BgvBasicDetail.belongsTo(db.Account, { foreignKey: 'user_id', as: 'user' });
  db.BgvTransaction = require("../allinone_verification/bgvTransaction.model")(
    sequelize
  );
  db.contact = require("../contact/contact.model")(sequelize);
  db.CompanyDataDownload = require("../CompanyDataDownload/CompanyDataDownload.model")(sequelize);
  db.BulkPanDetails = require("../pan_details/pan_details.model")(sequelize);
  db.BulkPanData = require("../pan_details/bulk_pan_data.model")(sequelize);
  db.Order = require("../orders/orders.model")(sequelize);
  db.BulkPanToUdyam = require("../bulk_pan_to_udyam/bulk_pan_to_udyam.model")(
    sequelize
  );
  db.BulkMobileToUdyam =
    require("../mobile_to_bulk_udyam/mobile_to_bulk_udyam.modal")(sequelize);
  db.BulkMobileToUdyam.belongsTo(db.Account, { foreignKey: "userId", as: "user" });
  db.BulkUdyamData = require("../bulk_pan_to_udyam/bulk_udyam_data.model")(
    sequelize
  );
  db.BulkMobileToUdyamData =
    require("../mobile_to_bulk_udyam/mobile_to_udyam_data.model")(sequelize);
  // define relationships
  db.Account.hasMany(db.RefreshToken, { onDelete: "CASCADE" });
  db.RefreshToken.belongsTo(db.Account);
  db.verifyCompanies.belongsTo(db.Account);
  db.Account.hasOne(db.verifyCompanies, {
    foreignKey: "accountId",
    as: "company"
  });

  // db.Account.hasOne(db.VerifyCompany, { foreignKey: "accountId" });
  // db.verifyCompanies.belongsTo(db.Account, { foreignKey: "accountId" });
  db.Pricing = require("../pricing/pricing.model")(sequelize);
  db.Notification = require("../notification/notification.model")(sequelize);
  db.FullVehicleBackgroundCheck = require("../fullVehicleBackgroundCheck/fullVehicleBackgroundCheck.model")(sequelize);
  db.FullVehicleBackgroundCheck.belongsTo(db.Account, {
    foreignKey: "user_id",
    as: "user",
  });
  db.BulkPanDetails.belongsTo(db.Account, {
    foreignKey: "userId", // or whatever your foreign key is
    as: "user",           // MUST match the alias used in the include
  });
  db.BulkPanToUdyam.belongsTo(db.Account, {
    foreignKey: "userId", // or whatever your foreign key is
    as: "user",           // MUST match the alias used in the include
  });

  db.Account.hasMany(db.AuditLog, {
    foreignKey: 'accountId',
    as: 'auditLogs'
  });

  db.AuditLog.belongsTo(db.Account, {
    foreignKey: 'accountId',
    as: 'account'
  });


  // sync all models with database
  await sequelize.sync();
}

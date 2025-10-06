const db = require("../_helpers/db");

const reportModels = [
  { model: db.BgvBasicDetail, key: "user_id" },
  { model: db.CrimeCheck, key: "user_id" },
  { model: db.FullVehicleBackgroundCheck, key: "user_id" },
  { model: db.Operations, key: "userId" },
  { model: db.BulkPanToUdyam, key: "userId" },
  { model: db.BulkMobileToUdyam, key: "userId" },
];

module.exports = {
  getReportsStats,
  getRecentReports,
};

async function getReportsStats(userId, isSuperAdmin) {
  const whereClause = isSuperAdmin ? {} : { user_id: userId };
  const totalVerifications = await db.CreateCreditUsageHistory.count({
    where: whereClause,
  });

  // Total money spent
  const totalSpentResult = await db.CreateCreditUsageHistory.findAll({
    where: whereClause,
    attributes: [
      [db.Sequelize.fn("SUM", db.Sequelize.col("payment")), "totalSpentMoney"],
    ],
    raw: true,
  });

  const totalSpentMoney = parseFloat(totalSpentResult[0].totalSpentMoney || 0);

  let pending = 0;

  for (const { model, key } of reportModels) {
    const where = isSuperAdmin ? {} : { [key]: userId };

    const statusCounts = await model.findAll({
      where,
      attributes: [
        "status",
        [db.Sequelize.fn("COUNT", db.Sequelize.col("status")), "count"],
      ],
      group: ["status"],
      raw: true,
    });

    for (const row of statusCounts) {
      const status = row.status;
      const count = Number(row.count);

      if (status === 0 || status === "pending") pending += count;
    }
  }

  const TotalCrimeCheck = await db.CrimeCheck.count({
    where: whereClause,
  });

  const TotalvehicleCheck = await db.FullVehicleBackgroundCheck.count({
    where: whereClause,
  });

  const TotalFullBackgroundCheck = await db.BgvBasicDetail.count({
    where: whereClause,
  });

  return {
    totalVerifications,
    totalSpentMoney,
    TotalCrimeCheck: TotalCrimeCheck + TotalvehicleCheck,
    TotalFullBackgroundCheck,
    pending,
  };
}

async function getRecentReports(userId, isSuperAdmin) {
  const whereClause = isSuperAdmin ? {} : { user_id: userId };

  const reports = await db.CreateCreditUsageHistory.findAll({
    where: whereClause,
    order: [["created_date", "DESC"]],
    attributes: ["id", "verification_type", "created_date"],
    limit: 5,
  });

  return reports.map((r) => ({
    id: r.id,
    type: r.verification_type,
    date: r.created_date,
  }));

}

const { Op, fn, col, where: SequelizeWhere } = require("sequelize");
const db = require("../_helpers/db");
const { getPrice } = require("../_helpers/priceHelper");

const Role = require("../_helpers/role");
// Service to create a new credit usage history
async function createCreditUsageHistory({
  verification_type,
  payment,
  created_date,
  userId,
  request_data,
  ownerId
}) {
  try {
    const account = await db.Account.findByPk(userId);
    const balance = account.availableCredit + payment;

    // Check if user has enough balance
    // if (balance < payment) {
    //   throw new Error("Insufficient credit balance");
    // }

    // Deduct the payment from the user's available credit
    // account.availableCredit -= payment;
    // await account.save(); // Save the updated balance

    const newHistory = await db.CreateCreditUsageHistory.create({
      verification_type,
      payment,
      recharge_amount: balance, // Original balance before deduction
      running_balance: account.availableCredit, // Updated balance
      created_date,
      user_id: userId,
      request_data: request_data && typeof request_data === 'object'
        ? JSON.stringify(request_data)
        : request_data || null,
      owner_id: ownerId
    });

    return newHistory.id;
  } catch (error) {
    throw new Error("Error creating credit usage history");
  }
}

// Service to get the list of all credit usage histories
async function listCreditUsageHistories(userId, isSuperAdmin, { page = 1, limit = 10, search = "" }) {
  try {
    const offset = (page - 1) * limit;
    const whereClause = isSuperAdmin ? {} : { user_id: userId };
    // Add search condition if `search` is provided
    if (search) {
      whereClause[Op.or] = [
        SequelizeWhere(fn("LOWER", col("verification_type")), {
          [Op.like]: `%${search.toLowerCase()}%`
        }),
        SequelizeWhere(fn("LOWER", col("payment")), {
          [Op.like]: `%${search.toLowerCase()}%`
        }),
        SequelizeWhere(fn("LOWER", col("recharge_amount")), {
          [Op.like]: `%${search.toLowerCase()}%`
        }),
      ];
    }

    const { count, rows } = await db.CreateCreditUsageHistory.findAndCountAll({
      where: whereClause,
      include: [
        // Include owner details (the user who owns the credit usage record)
        {
          model: db.Account,
          as: "owner",
          foreignKey: "owner_id",
          attributes: ["id", "firstName", "lastName"],
          required: false // Use left join so records without owners still appear
        },
        // Include user details (only for super admin)
        ...(isSuperAdmin ? [
          {
            model: db.Account,
            as: "user",
            attributes: ["id", "parentId"],
            include: [
              {
                model: db.verifyCompanies,
                as: "company",
                attributes: ["companyName"],
              },
            ],
          }
        ] : [])
      ],

      order: [["created_date", "DESC"]],
      offset,
      limit,
      attributes: { exclude: ['request_data'] },
    });

    const result = rows.map((item) => {
      const plain = item.get({ plain: true });
      return {
        ...plain,
        ...(isSuperAdmin && plain.user?.company && {
          companyName: plain.user.company.companyName,
        }),
        ...(isSuperAdmin && { user: undefined }), // Hide user info
      };
    });


    return {
      data: result,
      total: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
    };
  } catch (error) {
    throw new Error("Error fetching credit usage histories");
  }
}


// Service to get credit usage history details by ID
async function creditUsageHistoryDetails(id) {
  try {
    const history = await db.CreateCreditUsageHistory.findByPk(id);
    if (!history) {
      throw new Error("Credit usage history not found");
    }
    return history;
  } catch (error) {
    throw new Error("Error fetching credit usage history");
  }
}

// Service to edit a credit usage history record
async function editCreditUsageHistory(id, updateParams) {
  try {
    const history = await db.CreateCreditUsageHistory.findByPk(id);
    if (!history) {
      throw new Error("Credit usage history not found");
    }

    await history.update(updateParams);
    return history;
  } catch (error) {
    throw new Error("Error updating credit usage history");
  }
}

// Service to delete a credit usage history record
async function deleteCreditUsageHistory(id) {
  try {
    const history = await db.CreateCreditUsageHistory.findByPk(id);
    if (!history) {
      throw new Error("Credit usage history not found");
    }

    await history.destroy();
  } catch (error) {
    throw new Error("Error deleting credit usage history");
  }
}

module.exports = {
  createCreditUsageHistory,
  listCreditUsageHistories,
  creditUsageHistoryDetails,
  editCreditUsageHistory,
  deleteCreditUsageHistory,
};

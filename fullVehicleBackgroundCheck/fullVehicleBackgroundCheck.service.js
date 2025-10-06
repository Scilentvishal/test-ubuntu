const axios = require("axios");
const config = require("../config.json");
const db = require("../_helpers/db");
const { Op, fn, col, where: SequelizeWhere } = require("sequelize");
const Role = require("../_helpers/role");
const {
  initiateVehicleBackgroundCheck,
} = require("../fullVehicleBackgroundCheck/idfyService");
const {
  safeParseJSON,
  isTestMode,
  formatVehicleBackgroundCheck,
  generateAISummery,
} = require("../utils");

module.exports = {
  vehicleBackgroundCheck,
  deleteVehicleCheck,
  listVehicleChecks,
  vehicleCheckDetail,
  updateStatus,
  createVehicleSummary,
  retryVehicleBackgroundCheck,
};

async function vehicleBackgroundCheck(rc_number, id) {
  try {
    return await initiateVehicleBackgroundCheck(rc_number, id);
  } catch (error) {
    console.error("Error fetching vehicle background check details:", error);
    throw new Error("Unable to fetch vehicle background check details.");
  }
}

//  list vehicle background checks for a user
async function listVehicleChecks(userId, isSuperAdmin, { page = 1, limit = 10, search = "" }) {
  try {
    const offset = (page - 1) * limit;
    const whereClause = isSuperAdmin ? {} : { user_id: userId };

    if (search) {
      whereClause[Op.or] = [
        SequelizeWhere(fn("LOWER", col("rc_number")), { [Op.like]: `%${search.toLowerCase()}%` }),
        SequelizeWhere(fn("LOWER", col("status")), { [Op.like]: `%${search.toLowerCase()}%` }),
      ];
    }

    const include = isSuperAdmin
      ? [
        {
          model: db.Account,
          as: "user",
          attributes: ["id"],
          include: [
            {
              model: db.verifyCompanies,
              as: "company",
              attributes: ["companyName"],
            },
          ],
        },
      ]
      : [];

    const { count, rows } = await db.FullVehicleBackgroundCheck.findAndCountAll({
      where: whereClause,
      order: [["created_date", "DESC"]],
      offset,
      limit,
      attributes: ["id", "rc_number", "status", "created_date", "final_response"],
      include,
    });

    // Update null statuses and map results
    const data = await Promise.all(
      rows.map(async (check) => {
        const plain = check.get({ plain: true });

        // Patch null status from final_response
        if (plain.status === null && plain.final_response) {
          try {
            const parsed = JSON.parse(plain.final_response);
            if (Array.isArray(parsed) && parsed[0]?.status) {
              check.status = parsed[0].status;
              await check.save();
              plain.status = parsed[0].status;
            }
          } catch (e) {
            console.warn("Invalid final_response:", e.message);
          }
        }

        return {
          ...plain,
          ...(isSuperAdmin && plain.user?.company && {
            companyName: plain.user.company.companyName,
          }),
          ...(isSuperAdmin && { user: undefined }),
        };
      })
    );

    return {
      data,
      total: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
    };
  } catch (error) {
    console.error("Error in listVehicleChecks:", error);
    throw new Error("Error fetching vehicle checks");
  }
}

// Delete a vehicle background check record
async function deleteVehicleCheck(id) {
  try {
    const result = await db.FullVehicleBackgroundCheck.destroy({
      where: { id },
    });
    return result;
  } catch (error) {
    console.error("Error deleting vehicle check record:", error);
    throw error;
  }
}

async function vehicleCheckDetail(userId, id, isSuperAdmin) {
  const whereClause = isSuperAdmin ? { id } : { user_id: userId, id };
  try {
    const record = await db.FullVehicleBackgroundCheck.findOne({
      where: whereClause,
      raw: true,
    });

    if (!record) throw new Error("Vehicle check record not found");
    const API_KEY = isTestMode(record.user_id)
      ? "Aatheshanalytics-sandbox-Vd9lo"
      : "5121bb3c-38e3-4b31-aece-7690a5ff6cd8";

    const parsedFinalResponse = safeParseJSON(record.final_response);
    const result = Array.isArray(parsedFinalResponse?.result)
      ? parsedFinalResponse.result[0]
      : parsedFinalResponse;

    const data = {
      rc_number: record.rc_number,
      status: record.status,
      created_date: record.created_date,
      updated_date: record.updated_date,
      task_id: record.task_id,
      risk_report: record.risk_report,
      result: result,
    };

    return data;
  } catch (error) {
    console.error("Error fetching vehicle check detail:", error);
    throw error;
  }
}

// Update the status of a vehicle background check
async function updateStatus(id, status, final_response = null) {
  try {
    const record = await db.FullVehicleBackgroundCheck.findOne({ where: { id } });
    if (!record) throw new Error("Vehicle check record not found");

    let finalStatus = status;

    if (final_response) {
      // store full response
      record.final_response = JSON.stringify(final_response);

      // if inner status exists, prefer that
      try {
        if (Array.isArray(final_response) && final_response[0]?.status) {
          finalStatus = final_response[0].status;
        } else if (final_response?.status) {
          finalStatus = final_response.status;
        }
      } catch (err) {
        console.warn("Final response parse error:", err.message);
      }
    }

    record.status = finalStatus;
    await record.save();

    return record;
  } catch (error) {
    console.error("Error updating vehicle check status:", error);
    throw new Error("Unable to update vehicle check status.");
  }
}

async function createVehicleSummary(userId, id, isSuperAdmin) {
  try {
    const whereClause = isSuperAdmin ? { id } : { user_id: userId, id };
    const vehicleChecks = await db.FullVehicleBackgroundCheck.findAll({
      where: whereClause,
      order: [["created_date", "DESC"]],
      // raw: true,
    });

    if (!vehicleChecks.length) {
      throw new Error("No crime check records found.");
    }

    // Check if any of the records already have a summary
    const existingSummary = vehicleChecks.find((c) => c?.dataValues?.summary)
      ?.dataValues?.summary;
    if (existingSummary) return existingSummary;

    const latestFinalResponse = vehicleChecks[0]?.dataValues?.final_response;
    // const combinedData = vehicleChecks
    //   .map((record, index) => `Record ${index + 1}:\n${record.response}`)
    //   .join("\n\n");

    const prompt = `
      Summarize the following vehicle accident and challan check data into a single professional paragraph inside a <p> tag.
      Avoid listing raw details. Instead, extract and summarize the key findings, potential legal or financial red flags, and overall risk level.
      Use <strong> to emphasize critical points such as total cases, accident involvement, or pending challans.
      Use <span style="color:red;"> to highlight any serious issues, such as criminal cases, pending challans, or blacklisted status.
      
      Only return the <p> tag. Do not include any extra markup or explanation.
      
      Vehicle Accident & Challan Check Data:
      ${latestFinalResponse}
      `;

    const summary = await generateAISummery(prompt);

    // Save summary to all related records if needed
    if (summary) {
      await Promise.all(
        vehicleChecks.map((record) => record.update({ summary }))
      );
    }

    return summary || "No summary could be generated.";
  } catch (error) {
    console.error("Error generating crime summary:", error);
    throw error;
  }
}

async function retryVehicleBackgroundCheck(recordId, userId) {
  try {
    const existingRecord = await db.FullVehicleBackgroundCheck.findOne({
      where: { id: recordId, user_id: userId },
    });

    if (!existingRecord)
      throw new Error("Original vehicle check record not found.");

    // Re-initiate the background check using existing rc_number
    const request_id = existingRecord.request_id;

    const getResponse = await axios.get(
      `https://eve.idfy.com/v3/tasks?request_id=${request_id}`,
      {
        headers: {
          "account-id": config.validateAPIDetails.IDFY_ACCOUNT_ID,
          "api-key": config.validateAPIDetails.IDFY_API_KEY,
        },
      }
    );

    try {
      existingRecord.status = "completed";
      existingRecord.final_response = JSON.stringify(getResponse.data);
      existingRecord.updated_date = new Date();
      await existingRecord.save();
      console.log("Crime check updated successfully.");
    } catch (saveError) {
      console.error("Error saving vehicle check:", saveError);
    }
  } catch (error) {
    console.error("Error retrying vehicle background check:", error);
    throw error;
  }
}

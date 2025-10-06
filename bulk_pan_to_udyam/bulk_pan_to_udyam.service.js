const fs = require("fs");
const csv = require("csv-parser");
const path = require("path");
const db = require("../_helpers/db");
const ObjectsToCsv = require("objects-to-csv");
const sequelize = require("sequelize");
const axios = require("axios");
const FormData = require("form-data");
const fastCsv = require("fast-csv");
const configJSON = require("../config.json");
const rootDir = path.resolve(__dirname, "..");
const sendEmail = require("../_helpers/send-email");
const sendNotification = require("../_helpers/send-notification");
const Role = require("../_helpers/role");
const { Op, fn, col, where: SequelizeWhere } = require("sequelize");

const xlsx = require("xlsx");
const {
  apiRequest,
} = require("../identity_verification/invincibleApiCallHandler");

module.exports = {
  create,
  getBulkPanToUdyamData,
  getBulkUdyamDataByRecordList,
  getBulkUdyamDataById,
  deleteBulkUdyamRecordById,
};

async function create(params) {
  // Destructure params
  const { name, emails, user, panNumbers, status } = params;
  try {
    let processedEmails = emails;
    // if (typeof emails === "string") {
    //   processedEmails = emails.split(",").map((email) => email.trim());
    // }

    // Destructure params
    const date = new Date();
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0"); // Months are zero-based
    const yyyy = date.getFullYear();

    const datePart = `${dd}-${mm}-${yyyy}`;
    const userPart = user.id.toString().padStart(4, "0"); // Ensure the userId is at least 4 digits
    const dynamicNumber = Math.floor(100000 + Math.random() * 900000); // Generate a 6-digit random number

    const clientId = `order-${datePart}-${userPart}-${dynamicNumber}`;

    const udyamData = await db.BulkPanToUdyam.create({
      name,
      userId: user.id,
      emails: processedEmails,
      panNumbers,
      clientId: clientId, // Set default client ID
      status: "pending", // Set default status
      noOfRecords: panNumbers.length,
      createdDate: new Date(), // Set creation date
    });
    // Create udyamData record
    process.nextTick(() => runUdyamProcess(udyamData.id, status));

    return udyamData.id;
  } catch (error) {
    // Handle error
    console.error("Error creating operation:", error);
    throw error;
  }
}

async function runUdyamProcess(recordId, status) {
  try {
    const record = await db.BulkPanToUdyam.findByPk(recordId);

    if (!record) {
      console.error(`Record with ID ${recordId} not found`);
      return;
    }

    let allSuccess = true; // Track overall process success

    for (const panNumber of record.panNumbers) {
      const bulkUdyamData = await db.BulkUdyamData.create({
        userId: record.userId,
        recordId: record.id,
        panNumbers: panNumber,
        status: 0,
        data: null,
        createdDate: new Date(),
        errorMessage: null,
      });

      const payload = {
        type: "PAN_TO_UDYAM",
        status: status,
        data: { panNumber },
      };

      try {
        let response;
        let attempts = 0;

        while (attempts < 3) {
          response = await apiRequest(payload, record.userId);
          if (response) break;
          attempts++;
          console.log(`Retrying for PAN ${panNumber}... Attempt ${attempts}`);
        }

        await updateUdyamData(bulkUdyamData.id, {
          status: response ? 1 : 2,
          data: response ? JSON.stringify(response) : null,
          errorMessage: response ? null : "Invalid PAN",
        });

        if (!response) {
          console.error(`Failed processing PAN ${panNumber} after 3 attempts.`);
          allSuccess = false;
        }
      } catch (error) {
        console.error(`Error processing PAN ${panNumber}:`, error);
        allSuccess = false;
        // Update errorMessage field with "Not Found"
        await updateUdyamData(bulkUdyamData.id, {
          errorMessage: "Invalid PAN",
        });
      }
    }

    // if (!Array.isArray(record.emails) || record.emails.length === 0) {
    //   console.error("Invalid email list:", record.emails);
    //   return;
    // }
    await record.update({ status: "completed" });
    // Send email notification
    try {
      const type = allSuccess
        ? `Bulk PAN to udyam verification for ${record.name} completed successfully.`
        : `Bulk PAN to udyam verification for ${record.name} failed.`;
      if (allSuccess) {
        await sendNotification({
          to: record.emails,
          subject: "Bulk PAN to Udyam Process Completed Successfully",
          status: record.status,
          title: "Your Bulk PAN to udyam data is ready!",
          message: `We are pleased to inform you that your bulk PAN to udyam verification for client ${record.name} has been successfully completed. Their PAN data has been generated.`,
          recordId: record.id,
          userId: record.userId,
          reportType: "BULK_PAN_UDYAM_VERIFICATION",
          reportName: type,
          reportLink: `https://app.verifyme.ai/bulk-verification/bulk-pan-to-udyam/record/${record.id}`,
        });
      } else {
        await sendNotification({
          to: record.emails,
          subject: "Bulk PAN to Udyam Process Failed",
          type: "failure",
          message: `Bulk PAN to udyam verification for client ${record.name} encountered issues. Check logs or contact support.`,
          userId: record.userId,
          reportName: type,
        });
      }
    } catch (emailError) {
      console.error("Error sending email:", emailError);
    }
  } catch (error) {
    console.error("Error in background process:", error);
    try {
      console.log("Sending critical failure email to admin...");
      await sendEmail(
        "admin@example.com",
        "Udyam Process Critical Failure",
        `Error in process: ${error.message}`
      );
      console.log("Admin email sent!");
    } catch (adminEmailError) {
      console.error("Error sending admin email:", adminEmailError);
    }
  }
}

async function updateUdyamData(UdyamId, updatedData) {
  try {
    // Check if the transaction exists
    const existingTransaction = await db.BulkUdyamData.findByPk(UdyamId);

    if (!existingTransaction) {
      throw new Error(`Transaction with ID ${UdyamId} not found.`);
    }

    // Update the transaction
    const updatedTransaction = await existingTransaction.update({
      ...updatedData, // Spread updatedData to allow partial updates
      updated_date: new Date(), // Always update the timestamp
    });

    return updatedTransaction;
  } catch (error) {
    console.error("Error updating transaction:", error.message);
    throw new Error("Failed to update transaction. Please try again.");
  }
}

async function getBulkPanToUdyamData(userId, isSuperAdmin, {
  page = 1,
  limit = 10,
  search = ""
}) {
  try {
    const offset = (page - 1) * limit;
    let whereClause = isSuperAdmin ? {} : { userId };
    if (search) {
      whereClause[Op.or] = [
        SequelizeWhere(fn("LOWER", col("name")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
        SequelizeWhere(fn("LOWER", col("emails")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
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

    const { count, rows } = await db.BulkPanToUdyam.findAndCountAll({
      where: whereClause,
      order: [["createdDate", "DESC"]],
      offset,
      limit,
      include,
    });

    const data = rows.map((item) => {
      const plain = item.get({ plain: true });

      return {
        ...plain,
        ...(isSuperAdmin && plain.user?.company && {
          companyName: plain.user.company.companyName,
        }),
        ...(isSuperAdmin && { user: undefined }),
      };
    });
    return {
      data,
      total: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
    };
  } catch (error) {
    console.error("Error in getBulkPanToUdyamData:", error);
    throw new Error("Error fetching BulkPanToUdyam data");
  }
}


async function getBulkUdyamDataByRecordList(recordId, userId, isSuperAdmin) {
  try {
    const whereClause = isSuperAdmin ? { recordId } : { userId: userId, recordId };
    const bulkUdyamData = await db.BulkUdyamData.findAll({
      where: whereClause,
    });

    if (!bulkUdyamData || bulkUdyamData.length === 0) {
      throw new Error(`No BulkUdyamData found for record ID ${recordId}`);
    }

    return bulkUdyamData;
  } catch (error) {
    console.error(
      `Error fetching BulkUdyamData for record ID ${recordId}:`,
      error
    );
    throw error;
  }
}

async function getBulkUdyamDataById(udyamDataId, userId, isSuperAdmin) {
  try {
    // Fetch the BulkUdyamData record by its ID
    const whereClause = isSuperAdmin ? { id: udyamDataId } : { userId: userId, id: udyamDataId };
    const bulkUdyamData = await db.BulkUdyamData.findOne({
      where: whereClause,
    });

    if (!bulkUdyamData) {
      throw new Error(`No BulkUdyamData found for ID ${udyamDataId}`);
    }

    return bulkUdyamData;
  } catch (error) {
    console.error(
      `Error fetching BulkUdyamData with ID ${udyamDataId}:`,
      error
    );
    throw error;
  }
}

async function deleteBulkUdyamRecordById(recordId, userId) {
  try {
    const record = await db.BulkPanToUdyam.findOne({
      where: { id: recordId, userId: userId }, // Verify ownership
    });

    if (!record) {
      throw new Error(`No record found with ID ${recordId}`);
    }

    // Delete related records in BulkUdyamData first
    await db.BulkUdyamData.destroy({
      where: { recordId: recordId, userId: userId },
    });

    // Delete the main record
    await record.destroy();

    return { message: `Record ID ${recordId} and all related data deleted successfully.` };
  } catch (error) {
    console.error("Error deleting Udyam data:", error);
    throw error;
  }
}


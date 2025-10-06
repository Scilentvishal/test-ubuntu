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
const xlsx = require("xlsx");
const {
  apiRequest,
} = require("../identity_verification/invincibleApiCallHandler");
const { types } = require("joi");

const { Op, fn, col, where: SequelizeWhere } = require("sequelize");

module.exports = {
  create,
  getOperationData,
  getBulkPanByRecordList,
  getBulkPanDataById,
  deleteOperationData,
};

async function create(params) {
  // Destructure params
  const { name, emails, user, panNumbers, status } = params;
  try {
    // Destructure params
    const date = new Date();
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0"); // Months are zero-based
    const yyyy = date.getFullYear();

    const datePart = `${dd}-${mm}-${yyyy}`;
    const userPart = user.id.toString().padStart(4, "0"); // Ensure the userId is at least 4 digits
    const dynamicNumber = Math.floor(100000 + Math.random() * 900000); // Generate a 6-digit random number

    const clientId = `order-${datePart}-${userPart}-${dynamicNumber}`;

    const panData = await db.BulkPanDetails.create({
      name,
      userId: user.id,
      emails,
      panNumbers,
      clientId: clientId, // Set default client ID
      status: "pending", // Set default status
      noOfRecords: panNumbers.length,
      createdDate: new Date(), // Set creation date
    });
    // Create panData record
    process.nextTick(() => runPanProcess(panData.id, status));

    return panData.id;
  } catch (error) {
    // Handle error
    console.error("Error creating operation:", error);
    throw error;
  }
}

async function runPanProcess(recordId, status) {
  try {
    const record = await db.BulkPanDetails.findByPk(recordId);

    if (!record) {
      console.error(`Record with ID ${recordId} not found`);
      return;
    }

    let allSuccess = true; // Track overall process success

    for (const panNumber of record.panNumbers) {
      const bulkPanData = await db.BulkPanData.create({
        userId: record.userId,
        recordId: record.id,
        panNumber: panNumber,
        status: 0,
        data: null,
        createdDate: new Date(),
        errorMessage: null,
      });

      const payload = {
        type: "PAN",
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

        await updatePanData(bulkPanData.id, {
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
        await updatePanData(bulkPanData.id, {
          errorMessage: "Invalid PAN",
        });
      }
    }
    await record.update({ status: "completed" });
    console.log(record);
    // Send email notification
    const type = allSuccess
      ? `Bulk PAN verification for ${record.name} completed successfully.`
      : `Bulk PAN verification for ${record.name} failed.`;
    if (allSuccess) {
      await sendNotification({
        to: record.emails,
        subject: "Bulk PAN Process Completed Successfully",
        status: record.status,
        title: "Your PAN data is ready!",
        message: `We are pleased to inform you that your bulk PAN verification for client ${record.name} has been successfully completed. Their PAN data has been generated.`,
        recordId: record.id,
        userId: record.userId,
        reportType: "BULK_PAN_VERIFICATION",
        reportName: type,
        reportLink: `https://app.verifyme.ai/bulk-verification/bulk-pan-verification/record/${record.id}`,
      });
    } else {
      await sendNotification({
        to: record.emails,
        subject: "PAN Process Failed",
        type: "failure",
        message: `Bulk verification for client ${record.name} encountered issues. Check logs or contact support.`,
        userId: record.userId,
        reportName: type,
      });
    }
  } catch (error) {
    console.error("Error in background process:", error);
  }
}

async function updatePanData(panId, updatedData) {
  try {
    // Check if the transaction exists
    const existingTransaction = await db.BulkPanData.findByPk(panId);

    if (!existingTransaction) {
      throw new Error(`Transaction with ID ${panId} not found.`);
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

async function getOperationData(userId, isSuperAdmin, { page = 1, limit = 10, search = "" }) {
  try {
    const offset = (page - 1) * limit;
    let whereClause = isSuperAdmin ? {} : { userId };

    if (search) {
      whereClause[Op.or] = [
        SequelizeWhere(fn("LOWER", col("name")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
        SequelizeWhere(fn("LOWER", col("status")), {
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

    const { count, rows } = await db.BulkPanDetails.findAndCountAll({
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
    console.error("Error in getOperationData:", error);
    throw new Error("Error fetching BulkPanDetails data");
  }
}

async function getBulkPanByRecordList(recordId, userId, isSuperAdmin) {
  try {
    // Fetch BulkPanData records by BulkPanToUdyam.id (recordId)
    const whereClause = isSuperAdmin ? { recordId: recordId } : { userId: userId, recordId: recordId };
    const bulkPanData = await db.BulkPanData.findAll({
      where: whereClause,
    });

    if (!bulkPanData || bulkPanData.length === 0) {
      throw new Error(`No BulkPanData found for record ID ${recordId}`);
    }

    return bulkPanData;
  } catch (error) {
    console.error(
      `Error fetching BulkPanData for record ID ${recordId}:`,
      error
    );
    throw error;
  }
}

async function getBulkPanDataById(panDataId, userId, isSuperAdmin) {
  try {
    // Fetch the BulkPanData record by its ID
    const whereClause = isSuperAdmin ? { id: panDataId } : { userId: userId, id: panDataId };
    const bulkPanData = await db.BulkPanData.findOne({
      where: whereClause,
    });

    if (!bulkPanData) {
      throw new Error(`No Bulk Pan Data found for ID ${panDataId}`);
    }

    return bulkPanData;
  } catch (error) {
    console.error(`Error fetching Bulk Pan Data with ID ${panDataId}:`, error);
    throw error;
  }
}

async function deleteOperationData(recordId, userId) {
  try {
    // Fetch the main record
    const record = await db.BulkPanDetails.findOne({
      where: {
        id: recordId,
        userId: userId, // Ensure the user owns the data
      },
    });

    if (!record) {
      throw new Error(`No record found with ID ${recordId}`);
    }

    // Delete all related records in BulkPanData
    await db.BulkPanData.destroy({
      where: {
        recordId: recordId, // Delete all related BulkPanData records
        userId: userId,
      },
    });

    // Delete the main record
    await record.destroy();

    return { message: `Record ID ${recordId} and all related data deleted successfully.` };
  } catch (error) {
    console.error("Error deleting operation data:", error);
    throw error;
  }
}


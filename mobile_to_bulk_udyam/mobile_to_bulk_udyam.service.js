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
const { Op, fn, col, where: SequelizeWhere } = require("sequelize");
const Role = require("../_helpers/role");

const {
  apiRequest,
} = require("../identity_verification/invincibleApiCallHandler");

module.exports = {
  create,
  getBulkMobileToUdyamData,
  getBulkUdyamDataByRecordList,
  getBulkUdyamDataById,
  deleteBulkUdyamRecordById,
};

async function create(params) {
  // Destructure params
  const { name, emails, user, mobileNumbers, status } = params;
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

    const udyamData = await db.BulkMobileToUdyam.create({
      name,
      userId: user.id,
      emails,
      mobileNumbers,
      clientId: clientId, // Set default client ID
      status: "pending", // Set default status
      noOfRecords: mobileNumbers.length,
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
    const record = await db.BulkMobileToUdyam.findByPk(recordId);

    if (!record) {
      console.error(`Record with ID ${recordId} not found`);
      return;
    }

    let successList = [];
    let failureList = [];

    for (const mobileNumber of record.mobileNumbers) {
      // Create a new record for each Mobile number
      const bulkUdyamData = await db.BulkMobileToUdyamData.create({
        userId: record.userId,
        recordId: record.id,
        mobileNumbers: mobileNumber, // Store only the current mobileNumber
        status: 0, // Set initial status as pending
        data: null,
        createdDate: new Date(),
        errorMessage: null,
      });

      const payload = {
        type: "MOBILE_TO_UDYAM_NUMBER",
        status: status,
        data: { mobileNumber },
      };

      try {
        let response;
        let attempts = 0;
        let udyamData = [];

        // Retry the API request until success or max attempts reached
        while (attempts < 3) {
          response = await apiRequest(payload, record.userId);
          if (response) {
            break;
          }
          attempts++;
          console.log(
            `Retrying for Mobile ${mobileNumber}... Attempt ${attempts}`
          );
        }

        if (response) {
          for (const udyam of response) {
            const udyamPayload = {
              type: "UDYAM",
              status: status,
              data: { udyamNumber: udyam.udyam_number },
            };

            const singleUdyamData = await apiRequest(
              udyamPayload,
              record.userId
            );
            udyamData.push(singleUdyamData);
          }
          successList.push(mobileNumber);
        } else {
          failureList.push(mobileNumber);
        }

        // Update the transaction based on the response
        await updateUdyamData(bulkUdyamData.id, {
          status: response ? 1 : 2,
          data: response ? JSON.stringify(udyamData) : null,
          errorMessage: response ? null : "Invalid Mobile Number",
        });

        if (!response) {
          console.error(
            `Failed processing Mobile ${mobileNumber} after 3 attempts.`
          );
        }
      } catch (error) {
        console.error(`Error processing Mobile ${mobileNumber}:`, error);
        failureList.push(mobileNumber);
        // Update errorMessage field with "Not Found"
        await updateUdyamData(bulkUdyamData.id, {
          errorMessage: "Invalid Mobile Number",
        });
      }
    }

    // const emailRecipients = record.emails;
    await record.update({ status: "completed" });
    const reportName = `Bulk Mobile to Udyam verification for ${record.name} completed successfully.`;
    const notificationSub = `Bulk Mobile to Udyam verification for ${record.name} failed.`;
    // Send success email if there are successful numbers
    if (successList.length > 0) {
      await sendNotification({
        to: record.emails,
        subject: "Bulk Mobile to Udyam Process Completed Successfully",
        status: record.status,
        title: "Your udyam data is ready!",
        message: `We are pleased to inform you that your bulk Mobile to Udyam verification for client ${record.name} has been successfully completed. Their udyam data has been generated.`,
        recordId: record.id,
        userId: record.userId,
        reportType: "BULK_MOBILE_UDYAM_VERIFICATION",
        reportName: reportName,
        reportLink: `https://app.verifyme.ai/bulk-verification/bulk-mobile-to-udyam/record/${record.id}`,
      });
    }
    // Send failure email if there are failed numbers
    if (failureList.length > 0) {
      await sendNotification({
        to: record.emails,
        subject: "Bulk Mobile to Udyam Process Failed",
        type: "failure",
        message: `Bulk Mobile to Udyam verification for client ${record.name} encountered issues. Check logs or contact support.`,
        userId: record.userId,
        reportName: notificationSub,
      });
    }
  } catch (error) {
    console.error("Error in background process:", error);
  }
}

async function updateUdyamData(UdyamId, updatedData) {
  try {
    // Check if the transaction exists
    const existingTransaction = await db.BulkMobileToUdyamData.findByPk(
      UdyamId
    );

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

async function getBulkMobileToUdyamData(userId, isSuperAdmin, { page = 1, limit = 10, search = "" }) {
  try {
    const offset = (page - 1) * limit;

    const whereClause = isSuperAdmin ? {} : { userId };

    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      whereClause[Op.or] = [
        SequelizeWhere(fn("LOWER", col("name")), { [Op.like]: searchTerm }),
        SequelizeWhere(fn("LOWER", col("status")), { [Op.like]: searchTerm }),
        SequelizeWhere(fn("LOWER", col("emails")), { [Op.like]: searchTerm }),
      ];
    }

    const include = isSuperAdmin
      ? [
        {
          model: db.Account,
          as: "user",
          attributes: ["id", "firstName", "lastName", "email"],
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

    const { rows, count } = await db.BulkMobileToUdyam.findAndCountAll({
      where: whereClause,
      include,
      order: [["createdDate", "DESC"]],
      offset,
      limit,
    });

    const data = rows.map((record) => {
      const plain = record.get({ plain: true });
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
    console.error("Error in getBulkMobileToUdyamData:", error);
    throw new Error("Error fetching bulk mobile to Udyam data");
  }
}

async function getBulkUdyamDataByRecordList(recordId, user_id, isSuperAdmin) {
  try {
    const whereClause = isSuperAdmin ? { recordId } : { userId: user_id, recordId };
    const bulkUdyamData = await db.BulkMobileToUdyamData.findAll({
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
    const bulkUdyamData = await db.BulkMobileToUdyamData.findOne({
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
    const record = await db.BulkMobileToUdyam.findOne({
      where: { id: recordId, userId: userId }, // Ensure ownership
    });

    if (!record) {
      throw new Error(`No record found with ID ${recordId}`);
    }

    // Delete related records in BulkMobileToUdyamData **before** deleting parent
    await db.BulkMobileToUdyamData.destroy({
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

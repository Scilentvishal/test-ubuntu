const axios = require("axios");
const db = require("../_helpers/db");  
const CompanyDataDownload = db.CompanyDataDownload;
const config = require("config.json");

const INVINCIBLE_API_URL = config.validateAPIDetails.api;
const INVINCIBLE_CLIENT_ID = config.validateAPIDetails.clientId;
const INVINCIBLE_SECRET_KEY = config.validateAPIDetails.secretKey;

module.exports = {
  requestSubscriptionDocument,
  listDocuments,
  getDocumentById,
  deleteDocumentById,
  updateCompanyDataStatus,
  pullSubscriptionDocument
};

async function requestSubscriptionDocument(cin, userId) {
  try {
    const response = await axios.post(
      `${INVINCIBLE_API_URL}request/subscriptionDocument`,
      { CIN: [cin] },
      {
        headers: {
          "Content-Type": "application/json",
          clientId: INVINCIBLE_CLIENT_ID,
          secretKey: INVINCIBLE_SECRET_KEY,
        },
      }
    );

    const result = response.data?.result || response.data;

    const savedDoc = await CompanyDataDownload.create({
      user_id: userId,
      cin,
      status: 0, // Assuming 0 is the initial status for "pending"
      response_data: result,
    });

    return savedDoc;
  } catch (err) {
    console.error("Error in requestSubscriptionDocument:", err?.response?.data || err.message);
    throw new Error("Failed to fetch subscription document.");
  }
}

async function listDocuments(userId, isSuperAdmin, { page, limit, search }) {
  const where = {};

  if (!isSuperAdmin) {
    where.user_id = userId;
  }

  if (search) {
    where.cin = { [db.Sequelize.Op.like]: `%${search}%` };
  }

  const { rows, count } = await CompanyDataDownload.findAndCountAll({
    where,
    order: [["created_date", "DESC"]],
    offset: (page - 1) * limit,
    limit,
  });

  return {
    total: count,
    page,
    limit,
    records: rows,
  };
}

async function getDocumentById(id, userId, isSuperAdmin) {
  const doc = await CompanyDataDownload.findByPk(id);
  if (!doc) return null;

  if (!isSuperAdmin && doc.user_id !== userId) return null;

  return doc;
}

async function deleteDocumentById(id, userId, isSuperAdmin) {
  const doc = await CompanyDataDownload.findByPk(id);

  if (!doc) return false;

  if (!isSuperAdmin && doc.user_id !== userId) return false;

  await doc.destroy();
  return true;
}

async function updateCompanyDataStatus(id, status, final_response = null) {
  try {
    const record = await db.CompanyDataDownload.findOne({
      where: { id }
    });

    if (!record) throw new Error("Company data record not found");

    record.status = status;

    if (final_response) {
      record.final_response = JSON.stringify(final_response);
    }

    await record.save();
    return record;
  } catch (error) {
    console.error("Error updating company data status:", error);
    throw new Error("Unable to update company data status");
  }
}

async function pullSubscriptionDocument(cin, id) {
  try {
    const response = await axios.post(
      `${INVINCIBLE_API_URL}save/subscriptionDocument`,
      { CIN: [cin] },
      {
        headers: {
          "Content-Type": "application/json",
          clientId: INVINCIBLE_CLIENT_ID,
          secretKey: INVINCIBLE_SECRET_KEY,
        },
      }
    );

    const data = response.data;

    // Update the DB record with final response and mark status as completed
    const record = await CompanyDataDownload.findByPk(id);
    if (!record) throw new Error("Document record not found");

    record.final_response = data;
    record.status = 1; // 1 = completed
    await record.save();

    return record;
  } catch (err) {
    console.error("Error in pullSubscriptionDocument:", err?.response?.data || err.message);
    throw new Error("Failed to pull final document.");
  }
}

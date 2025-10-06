const { default: axios } = require("axios");
const db = require("../_helpers/db");
const config = require("config.json");
const {
  safeParseJSON,
  isTestMode,
  generateAISummery,
  getSocialData,
} = require("../utils");
const {
  apiRequest,
} = require("../identity_verification/invincibleApiCallHandler");
const { Op, fn, col, where: SequelizeWhere } = require("sequelize");
const Role = require("../_helpers/role");
// Service to create a new basic detail
async function createBasicDetail({
  session_id,
  user_id,
  name,
  surname,
  middle_name,
  dob,
  pan_number,
  mobile_number,
  status,
  address,
  uan_number,
  types,
  created_date,
  updated_date,
}) {
  try {
    const newDetail = await db.BgvBasicDetail.create({
      session_id,
      user_id,
      name,
      middle_name,
      surname,
      dob,
      pan_number,
      mobile_number,
      types,
      status,
      address,
      uan_number,
      created_date,
      updated_date,
    });
    return { bgv_details_id: newDetail.id, pan_number: newDetail.pan_number };
  } catch (error) {
    throw new Error("Error creating basic detail");
  }
}

async function updateBasicDetail(id, updatedData) {
  try {
    // Check if the detail exists
    const detail = await db.BgvBasicDetail.findByPk(id);
    if (!detail) {
      throw new Error("Basic detail not found");
    }

    // Update only the provided fields
    const updatedDetail = await detail.update({
      ...updatedData, // Only the fields present in updatedData will be updated
      updated_date: new Date(), // Always update the timestamp
    });

    return updatedDetail;
  } catch (error) {
    console.error("Error updating basic detail:", error.message);
    throw new Error("Failed to update basic detail. Please try again.");
  }
}

// Service to get the list of all basic details
async function listBasicDetails(
  userId,
  isSuperAdmin,
  { page = 1, limit = 10, search = "" }
) {
  try {
    const offset = (page - 1) * limit;
    const whereClause = isSuperAdmin ? {} : { user_id: userId };

    if (search) {
      whereClause[Op.or] = [
        SequelizeWhere(fn("LOWER", col("name")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
        SequelizeWhere(fn("LOWER", col("middle_name")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
        SequelizeWhere(fn("LOWER", col("surname")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
        SequelizeWhere(fn("LOWER", col("mobile_number")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
        SequelizeWhere(fn("LOWER", col("pan_number")), {
          [Op.like]: `%${search.toLowerCase()}%`,
        }),
      ];
    }

    const include = isSuperAdmin
      ? [
        {
          model: db.Account,
          as: "user",
          attributes: ["id"], // needed for join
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

    const { count, rows } = await db.BgvBasicDetail.findAndCountAll({
      where: whereClause,
      order: [["updated_date", "DESC"]],
      offset,
      limit,
      attributes: [
        "id",
        "name",
        "middle_name",
        "surname",
        "mobile_number",
        "pan_number",
        "status",
        "created_date",
      ],
      include,
    });

    return {
      data: rows,
      total: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
    };
  } catch (error) {
    console.error("Error in listBasicDetails:", error);
    throw new Error("Error fetching basic details");
  }
}

// Service to get a basic detail by ID
async function getTransactionDetailsById(id) {
  try {
    // Fetch all transactions related to the provided bgv_details_id
    const transactions = await db.BgvTransaction.findAll({
      where: {
        bgv_details_id: id,
      },
    });
    if (!transactions || transactions.length === 0) {
      throw new Error("No transaction details found");
    }

    // Format data properly
    const sanitizedData = transactions.map((item) => {
      const parsedDetails = safeParseJSON(item.details);
      const isCreditScore = item.type === "CREDIT_SCORE";

      return {
        id: item.id,
        type: item.type,
        status: item.status,
        created_date: item.created_date,
        details: isCreditScore
          ? parsedDetails?.SCORE?.FCIREXScore
          : parsedDetails,
        request: safeParseJSON(item.request),
        unique_key: item.unique_key,
      };
    });

    return sanitizedData;
  } catch (error) {
    console.error("Error fetching transaction detail:", error.message);
    throw new Error("Error fetching transaction detail");
  }
}

async function getBasicDetailById(id) {
  try {
    const detail = await db.BgvBasicDetail.findByPk(id);
    if (!detail) {
      throw new Error("Basic detail not found");
    }
    return detail;
  } catch (error) {
    throw new Error("Error fetching basic detail");
  }
}

async function deleteBasicDetail(id) {
  try {
    const detail = await db.BgvBasicDetail.findByPk(id);
    if (!detail) {
      throw new Error("Basic detail not found");
    }

    // Delete all associated transactions
    await db.BgvTransaction.destroy({
      where: { bgv_details_id: id },
    });

    // Delete the basic detail
    await detail.destroy();

    return {
      message: "Basic detail and associated transactions deleted successfully.",
    };
  } catch (error) {
    throw new Error("Error deleting basic detail and transactions");
  }
}

async function createTransaction(transactionData) {
  try {
    const newTransaction = await db.BgvTransaction.create({
      bgv_details_id: transactionData.bgv_details_id,
      type: transactionData.type,
      request: transactionData.request,
      status: transactionData.status,
      details: transactionData.details || null,
      initial_response: transactionData.initial_response || null,
      unique_key: transactionData.unique_key || null,
      created_date: new Date(),
      updated_date: new Date(),
    });

    return newTransaction;
  } catch (error) {
    console.error("Error creating transaction:", error.message);
    throw new Error("Failed to create transaction. Please try again.");
  }
}

async function updateTransaction(transactionId, updatedData) {
  try {
    // Check if the transaction exists
    const existingTransaction = await db.BgvTransaction.findByPk(transactionId);

    if (!existingTransaction) {
      throw new Error(`Transaction with ID ${transactionId} not found.`);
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
async function createCrimeCheck(request, bgvId, userId) {
  try {
    const userAccount = await db.Account.findByPk(bgvId);
    // Generate a unique key
    const randomKey = Math.random().toString(36).substring(2);

    // Ensure request is an object
    const data = typeof request === "string" ? JSON.parse(request) : request;

    // Validate request format
    if (!data?.data) {
      throw new Error("Invalid request format: Missing 'data' field");
    }

    // Create crime check entry in DB
    const crimeCheck = await createTransaction({
      bgv_details_id: userId,
      type: "CRIME",
      request: JSON.stringify(data),
      status: 0,
      details: null,
      unique_key: randomKey,
    });

    // Determine API key
    const isDummy = isTestMode(userAccount, data, 0);
    const apiKey = isDummy
      ? "Aatheshanalytics-sandbox-Vd9lo"
      : "AatheshAnalyticsProd-production-x66bB";

    console.log("Is Dummy:", isDummy, "Selected API Key:", apiKey);

    let response;

    if (isDummy) {
      response = await apiRequest(request, bgvId);
      await updateCrimeCheckStatus(randomKey, response);
      return response;
    }

    try {
      // Prepare API request payload
      const postData = {
        address: data.data.address,
        dob: data.data.dob,
        fatherName: data.data.fatherName,
        name: data.data.name,
        callbackUrl: `https://plankton-app-ygamm.ondigitalocean.app/full-verification/update-crime-status/${randomKey}`,
      };

      // Make API request
      const response = await axios.post(
        "https://crime.getupforchange.com/api/reports/v4",
        postData,
        {
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: apiKey, // Check if `Bearer ${apiKey}` is needed
          },
        }
      );

      // Save response in DB
      crimeCheck.initial_response = JSON.stringify(response.data);
      await crimeCheck.save();

      console.log("Response:", response.data);
      return response;
    } catch (apiError) {
      crimeCheck.status = 2;
      await crimeCheck.save();
      console.error("API Error:", apiError?.response?.data || apiError.message);
      throw new Error("Insufficient credits. Please recharge to proceed.");
    }
  } catch (error) {
    console.error("Error creating crime check record:", error);
    throw error;
  }
}

async function updateCrimeCheckStatus(unique_id, response) {
  try {
    const crimeCheck = await db.BgvTransaction.findOne({
      where: { unique_key: unique_id },
    });

    if (!crimeCheck) throw new Error("Crime check record not found");

    crimeCheck.status = 1;
    crimeCheck.details = JSON.stringify(response);
    crimeCheck.updated_date = new Date();
    await updateBasicDetail(crimeCheck.bgv_details_id, { status: 1 });
    await crimeCheck.save();
    return crimeCheck;
  } catch (error) {
    console.error("Error updating status:", error);
    throw error;
  }
}

async function getCheckList(bgv_details_id) {
  try {
    const compareValues = (expected, actual) => ({
      expected,
      actual,
      match: expected === actual,
    });

    const getObjectFromArray = (array, key, value) => {
      return array.find((item) => item[key] === value) || null;
    };

    const basicDetails = await db.BgvBasicDetail.findByPk(bgv_details_id);
    if (!basicDetails) throw new Error("Basic detail record not found");

    const backgroundData = await db.BgvTransaction.findAll({
      where: { bgv_details_id },
    });

    if (!backgroundData) throw new Error("Background data not found");

    const panDetails = getObjectFromArray(
      backgroundData,
      "type",
      "PAN_ALL_IN_ONE"
    );
    const epfoDetails = getObjectFromArray(
      backgroundData,
      "type",
      "MOBILE_TO_EPFO"
    );

    const parsedPanData = panDetails ? safeParseJSON(panDetails.details) : {};
    const parsedEPFOData = epfoDetails
      ? safeParseJSON(epfoDetails.details)
      : {};

    let checklist = [
      {
        field: "Date of Birth",
        ...compareValues(basicDetails.dob, parsedPanData.dob),
      },
      // { field: "Email", ...compareValues(basicDetails.email, parsedPanData.email) },
      {
        field: "First Name",
        ...compareValues(basicDetails.name, parsedPanData.fname),
      },
      {
        field: "Middle Name",
        ...compareValues(
          basicDetails.middle_name,
          parsedPanData.full_name_split?.[1] || ""
        ),
      },
      {
        field: "Last Name",
        ...compareValues(
          basicDetails.surname,
          parsedPanData.full_name_split?.[2] || ""
        ),
      },
      {
        field: "Address",
        ...compareValues(
          basicDetails.address,
          parsedPanData.address?.full || ""
        ),
      },
      {
        field: "PAN Number",
        ...compareValues(basicDetails.pan_number, parsedPanData.pan_number),
      },
      {
        field: "UAN Number",
        expected: basicDetails.uan_number,
        actual: parsedEPFOData.result?.uan || "",
        match:
          parsedEPFOData.result?.uan?.includes(basicDetails.uan_number) ||
          false,
      },
    ];

    return checklist;
  } catch (error) {
    console.error("Error generating checklist:", error);
    throw error;
  }
}

// Service function to retry a crime check using BgvTransaction
async function retryCrimeCheck(id) {
  try {
    // Find the crime check transaction by unique_key
    const crimeCheck = await db.BgvTransaction.findOne({
      where: {
        bgv_details_id: id,
        type: "crime",
      },
    });

    if (!crimeCheck) {
      throw new Error("Crime check transaction not found");
    }

    // Parse the initial_response to extract requestId
    const initialResponse = JSON.parse(crimeCheck.initial_response);
    const requestId = initialResponse.requestId;

    // Retry API call
    const apiKey = "AatheshAnalyticsUAT-production-4UCIY";
    const response = await axios.get(
      `https://crime.getupforchange.com/api/reports/v4?requestId=${requestId}`,
      {
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
        },
      }
    );

    // Update the transaction with new data
    crimeCheck.status = 1;
    crimeCheck.details = JSON.stringify(response.data);
    crimeCheck.updated_date = new Date();
    await crimeCheck.save();

    // Also update related BgvBasicDetail status
    await updateBasicDetail(crimeCheck.bgv_details_id, { status: 1 });

    console.log("Crime check retried and updated successfully.");
    return response.data;
  } catch (error) {
    console.error("Error retrying crime check:", error.message);
    throw new Error("Failed to retry crime check.");
  }
}

async function createBackgroundSummary(id) {
  try {
    const basicDetail = await db.BgvBasicDetail.findByPk(id);

    const existingSummary = await basicDetail.summary;

    const transactions = await db.BgvTransaction.findAll({
      where: {
        bgv_details_id: id,
      },
    });

    if (!transactions || transactions.length === 0) {
      throw new Error("No transaction details found");
    }

    // Format data properly
    const sanitizedData = transactions.map((item) => ({
      id: item.id,
      type: item.type,
      status: item.status,
      created_date: item.created_date,
      details: safeParseJSON(item.details),
      request: safeParseJSON(item.request),
      unique_key: item.unique_key,
    }));

    if (existingSummary) return existingSummary;

    // const latestFinalResponse = vehicleChecks[0]?.dataValues?.final_response;
    // const combinedData = vehicleChecks
    //   .map((record, index) => `Record ${index + 1}:\n${record.response}`)
    //   .join("\n\n");

    const prompt = `
        Summarize the following full background check data into a single professional paragraph enclosed in a <p> tag.

        Do not use Markdown-style formatting like **double asterisks**. Instead, use HTML formatting:
        - Apply <strong> tags exclusively to emphasize critical criminal findings (e.g., convictions, pending cases, serious offenses)
        - Use <span style="color:red;"> only for extremely serious criminal concerns (e.g., felony convictions, active warrants, violent crimes)
        - For all other information (employment, education, financial, identity verification), present findings in standard text without emphasis

        Avoid listing raw data. Instead, summarize key identity, financial, employment, and legal findings into a cohesive, readable paragraph.

        Only return the <p> tag. Do not include any extra markup, headings, or explanation.

        Background Check Data:
        ${JSON.stringify(sanitizedData)}
        `;

    const summary = await generateAISummery(prompt);

    // Save summary to all related records if needed
    if (summary) {
      basicDetail.summary = summary;
      await basicDetail.save();
    }

    return summary || "No summary could be generated.";
  } catch (error) {
    console.error("Error generating crime summary:", error);
    throw error;
  }
}

// AI-generated social profile summary for BGV
async function getPerplexitySocialData(id) {
  try {
    const basicDetail = await db.BgvBasicDetail.findByPk(id);
    if (!basicDetail) {
      throw new Error("Basic detail not found for the given ID");
    }
    const existingSummary = basicDetail.ai_social_summary;

    // If summary already exists and is a valid string, return parsed object
    if (existingSummary) {
      try {
        return JSON.parse(existingSummary); // ensure consistent return type
      } catch (err) {
        console.warn("Existing ai_social_summary is not valid JSON. Re-generating...");
      }
    }

    // Fetch PAN transaction details
    const transactions = await db.BgvTransaction.findAll({
      where: { bgv_details_id: id },
    });

    if (!transactions || transactions.length === 0) {
      throw new Error("No transaction details found");
    }

    const mobileToEpfoTransactionRaw = transactions.find(
      (tx) => tx.type === "MOBILE_TO_EPFO"
    )?.details;

    let mobileToEpfoTransaction;
    if (mobileToEpfoTransactionRaw) {
      try {
        mobileToEpfoTransaction = JSON.parse(mobileToEpfoTransactionRaw);
      } catch (err) {
        throw new Error("Failed to parse transaction JSON");
      }
    }

    const profileInfo = {
      name: basicDetail.name,
      surname: basicDetail.surname,
      establishment_name:
        mobileToEpfoTransaction?.result?.summary?.recent_employer_data?.establishment_name || null,
      address: basicDetail.address,
    };
    // Get AI-generated social summary
    const socialSummary = await getSocialData(profileInfo);

    const stringified = JSON.stringify(socialSummary);

    // Save JSON string to DB
    basicDetail.ai_social_summary = stringified;
    await basicDetail.save();

    return socialSummary;
  } catch (error) {
    console.error("Error generating social summary (BGV):", error);
    throw error;
  }
}


module.exports = {
  createBasicDetail,
  listBasicDetails,
  getBasicDetailById,
  deleteBasicDetail,
  createTransaction,
  updateTransaction,
  getTransactionDetailsById,
  updateBasicDetail,
  createCrimeCheck,
  updateCrimeCheckStatus,
  getCheckList,
  retryCrimeCheck,
  createBackgroundSummary,
  getPerplexitySocialData,
};

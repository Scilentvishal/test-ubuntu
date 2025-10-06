const { default: axios } = require("axios");
const db = require("../_helpers/db");
const { response } = require("express");
const { safeParseJSON, isTestMode, generateAISummery } = require("../utils");
const courtSummeryData = require("../CourtData");
const config = require("config.json");
const { Op, fn, col, where: SequelizeWhere } = require("sequelize");
const { getSocialData,callPerplexityCreditRating } = require("../utils");

const Role = require("../_helpers/role");
//import OpenAI from "openai";

const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey:
    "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", // Keep this in .env
});

module.exports = {
  createCrimeCheck,
  editCrimeCheck,
  updateCrimeCheck,
  deleteCrimeCheck,
  updateCrimeCheckStatus,
  handleCrimeCheckCallback,
  listCrimeChecks,
  crimeChecksDetail,
  retryCrimeCheck,
  createCrimeSummary,
  getPerplexitySocialData,
  getPerplexityCreditRatingData,
};

// Helper to get user credits
async function getUserCredits(userId) {
  try {
    const account = await db.Account.findByPk(userId);
    if (!account) {
      throw new Error("User credits not found");
    }
    return account;
  } catch (error) {
    console.error("Error fetching user credits:", error);
    throw error;
  }
}

// Deduct credits from user’s account
async function deductCredits(userId, requiredCredits) {
  try {
    const userCredits = await getUserCredits(userId);
    if (userCredits.availableCredit < requiredCredits) {
      throw new Error("Insufficient available credits");
    }

    userCredits.availableCredit -= requiredCredits;
    userCredits.frozenCredit += requiredCredits;
    await userCredits.save();
  } catch (error) {
    console.error("Error deducting credits:", error);
    throw error;
  }
}

// Create a single crime check record without file processing
async function createCrimeCheck(params) {
  const { request, userId } = params;
  const userCredits = await getUserCredits(userId);
  const userAccount = await db.Account.findByPk(userId);
  try {
    // Create the crime check record in the database
    const randomKey = Math.random().toString(36).substring(2);
    const crimeCheck = await db.CrimeCheck.create({
      request,
      user_id: userId,
      status: 0, // Assuming 0 is the initial status for "pending"
      unique_key: randomKey, // Generate a random unique key
      createdDate: new Date(),
    });

    const data = JSON.parse(request);
    //const apiKey = "Aatheshanalytics-sandbox-Vd9lo";

    const isDummy = isTestMode(userAccount, data, 0);
    const proApiKey = config.validateAPIDetails.prodApiKey;
    const prodSandbox = config.validateAPIDetails.prodSandbox;
    const apiKey = isDummy ? prodSandbox : proApiKey;

    try {
      const postData = {
        ...data,
        callbackUrl: `https://plankton-app-ygamm.ondigitalocean.app/crime/update-status/${randomKey}`,
      };

      if (data.type !== "business") {
        postData.dob = data.dob?.split("T")[0]; // Format DOB for non-business cases
      }
      delete postData.type;
      delete postData.mobile;
      delete postData.gstNumber;
      delete postData.cinNumber;
      delete postData.panNumber;

      if (data.directors) {
        data.directors = data.directors.filter(
          (director) => director.name.trim() !== ""
        );

        // Delete the directors key if no valid directors are left
        if (data.directors.length === 0) {
          delete data.directors;
        }
      }

      const response = await axios.post(
        "https://crime.getupforchange.com/api/reports/v4",
        postData,
        {
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: apiKey,
          },
        }
      );

      // Save the response in the database
      crimeCheck.initial_response = JSON.stringify(response.data);
      await crimeCheck.save();
    } catch (apiError) {
      crimeCheck.status = 2; // Assuming status '2' indicates failed\\
      await crimeCheck.save();
      console.error(
        "API Error:",
        apiError.response ? apiError.response.data : apiError.message
      );
      throw new Error("Insufficient credits. Please recharge to proceed.");
    }

    return crimeCheck.id;
  } catch (error) {
    const requiredCredits = 2000 + 2000 * (18 / 100);
    userAccount.availableCredit = userCredits.availableCredit + requiredCredits;
    await userAccount.save();
    console.error("Error creating crime check record:", error);
    throw error;
  }
}

async function listCrimeChecks(
  userId,
  isSuperAdmin,
  { page = 1, limit = 10, search = "", type = "all" } // Add type parameter
) {
  try {
    const offset = (page - 1) * limit;
    const whereClause = isSuperAdmin ? {} : { user_id: userId };
    
    // Add type filtering to whereClause
    if (type === "business") {
      whereClause.request = {
        [Op.like]: '%"companyType"%'
      };
    } else if (type === "individual") {
      whereClause.request = {
        [Op.notLike]: '%"companyType"%'
      };
    }

    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      
      // Create search conditions array
      const searchConditions = [
        Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("crime_checks.status")), {
          [Op.like]: searchTerm,
        }),
        Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("crime_checks.request")), {
          [Op.like]: searchTerm,
        })
      ];

      // Only add user-related search conditions if superadmin
      if (isSuperAdmin) {
        searchConditions.push(
          Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("user.firstName")), {
            [Op.like]: searchTerm,
          }),
          Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("user.lastName")), {
            [Op.like]: searchTerm,
          }),
          Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("user.email")), {
            [Op.like]: searchTerm,
          }),
          Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("user.role")), {
            [Op.like]: searchTerm,
          }),
          Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("user->company.companyName")), {
            [Op.like]: searchTerm,
          })
        );
      }

      whereClause[Op.or] = searchConditions;
    }

    const { rows: crimeChecks, count: total } = await db.CrimeCheck.findAndCountAll({
      where: whereClause,
      include: isSuperAdmin
        ? [
            {
              model: db.Account,
              as: "user",
              attributes: ["id", "firstName", "lastName", "email", "role"],
              include: [
                {
                  model: db.verifyCompanies,
                  as: "company",
                  attributes: ["companyName"],
                },
              ],
            },
          ]
        : [],
      order: [["created_date", "DESC"]],
      offset,
      limit,
      subQuery: false,
    });

    const individual = [];
    const business = [];

    crimeChecks.forEach((response) => {
      const request = safeParseJSON(response.request);

      const formatted = {
        id: response.id,
        created_date: response.created_date,
        status: response.status,
        request,
        ...(isSuperAdmin && response.user && {
          user: {
            id: response.user.id,
            firstName: response.user.firstName,
            lastName: response.user.lastName,
            email: response.user.email,
            role: response.user.role,
            companyName: response.user.company?.companyName || null,
          },
        }),
      };

      if (request && request.companyType) {
        delete request.directors;
        delete request.companyAddress;
        delete request.cinNumber;
        business.push(formatted);
      } else {
        delete request.dob;
        delete request.panNumber;
        delete request.address;
        delete request.address2;
        individual.push(formatted);
      }
    });

    // Get counts for each type when type is "all"
    let individualTotal = total;
    let businessTotal = total;
    
    if (type === "all") {
      individualTotal = await db.CrimeCheck.count({
        where: {
          ...whereClause,
          request: {
            [Op.notLike]: '%"companyType"%'
          }
        }
      });
      
      businessTotal = await db.CrimeCheck.count({
        where: {
          ...whereClause,
          request: {
            [Op.like]: '%"companyType"%'
          }
        }
      });
    }

    return {
      individual,
      business,
      total,
      individualTotal, // Add individual count
      businessTotal,   // Add business count
      page,
      limit,
    };
  } catch (error) {
    console.error("Error fetching crime check records:", error);
    throw error;
  }
}

// create a Crime summery using the courtSummeryData and open ai api
async function createCrimeSummary(userId, id, isSuperAdmin) {
  try {
    const whereClause = isSuperAdmin ? { id } : { user_id: userId, id };
    const crimeChecks = await db.CrimeCheck.findAll({
      where: whereClause,
      order: [["created_date", "DESC"]],
      // raw: true,
    });

    if (!crimeChecks.length) {
      throw new Error("No crime check records found.");
    }

    // Check if any of the records already have a summary
    const existingSummary = crimeChecks.find((c) => c.summary)?.summary;
    if (existingSummary) {
      return existingSummary;
    }

    // You can combine multiple responses if needed

    const combinedData = crimeChecks
      .map((record, index) => `Record ${index + 1}:\n${record.response}`)
      .join("\n\n");

    const prompt = `
      Review the legal background check data below and generate a concise, professional summary enclosed in a <p> tag.
      Focus on summarizing key observations, patterns, or notable entries, without including raw data.
      Avoid making direct judgments or using terms like "high risk" or "low risk".
      Do not label or assume anything about the individual's intent or character.

      Use <strong> to emphasize noteworthy details and <span style="color:red;"> to subtly highlight any sensitive or potentially concerning points, if relevant.

      Only return the <p> tag. No other markup or explanation.

      Legal Background Check Data:
      ${combinedData}
      `;

    const rawSummary = await generateAISummery(prompt);
    const summary = typeof rawSummary === "string" ? rawSummary.trim() : "";

    // Save summary to all related records if needed
    if (summary) {
      await Promise.all(
        crimeChecks.map((record) => record.update({ summary }))
      );
    }

    return summary || "No summary could be generated.";
  } catch (error) {
    console.error("Error generating crime summary:", error);
    throw error;
  }
}

//  AI-generated social profile summary 
async function getPerplexitySocialData(userId, id, isSuperAdmin) {
  try {
    const whereClause = isSuperAdmin ? { id } : { user_id: userId, id };
    const crimeChecks = await db.CrimeCheck.findAll({
      where: whereClause,
      order: [["created_date", "DESC"]],
    });

    if (!crimeChecks.length) {
      throw new Error("No crime check records found.");
    }

    // If any record already has social summary, return it
    const existing = crimeChecks.find((record) => record.ai_social_summary);
    if (existing) {
      return JSON.parse(existing.ai_social_summary);
    }

    // Use the most recent crimeCheck record with a valid response
    const targetRecord = crimeChecks.find((record) => record.response);
    if (!targetRecord) {
      throw new Error("No valid response found in crime check data.");
    }

    let parsed;
    try {
      parsed = JSON.parse(targetRecord.request);
    } catch {
      throw new Error("Response is not valid JSON.");
    }

    const socialInput = parsed;

    // const socialInput = parsed?.result || parsed;
    const aiResult = await getSocialData(socialInput);

    // Save to all related records
    const stringified = JSON.stringify(aiResult);
    await Promise.all(
      crimeChecks.map((record) =>
        record.update({ ai_social_summary: stringified })
      )
    );

    return aiResult;
  } catch (error) {
    console.error("Error generating social summary:", error);
    throw error;
  }
}


async function crimeChecksDetail(userId, id, isSuperAdmin) {
  try {
    const whereClause = isSuperAdmin ? { id } : { id: id, user_id: userId };
    // Fetch all crime checks for the specific user
    const crimeChecks = await db.CrimeCheck.findAll({
      where: whereClause,
      order: [["created_date", "DESC"]], // Order by creation date in descending order
      raw: true,
    });
    const sanitizedCrimeChecks = safeParseJSON(crimeChecks[0].response);
    const parsedRequest = safeParseJSON(crimeChecks[0].request);
    const courtNames = sanitizedCrimeChecks.caseDetails.map((data) => ({
      court: data.courtType,
      year: data.caseYear,
    }));

    const courtSummary = Object.values(
      courtNames.reduce((acc, { court, year }) => {
        if (!acc[court]) {
          acc[court] = { court, year, count: 0 };
        }
        acc[court].count += 1;
        return acc;
      }, {})
    );

    const data = {
      caseDetails: sanitizedCrimeChecks.caseDetails,
      searchTerm: sanitizedCrimeChecks.searchTerm,
      courtSummary: courtSummary,
      request: parsedRequest,
    };
    return data;
  } catch (error) {
    console.error("Error fetching crime check records:", error);
    throw error;
  }
}

// Edit an existing crime check record
async function editCrimeCheck(crimeCheckId, updateParams) {
  try {
    const crimeCheck = await db.CrimeCheck.findByPk(crimeCheckId);
    if (!crimeCheck) throw new Error("Crime check record not found");

    Object.assign(crimeCheck, updateParams);
    await crimeCheck.save();
    return crimeCheck;
  } catch (error) {
    console.error("Error editing crime check record:", error);
    throw error;
  }
}

// Update specific fields in a crime check record
async function updateCrimeCheck(crimeCheckId, fieldsToUpdate) {
  try {
    const result = await db.CrimeCheck.update(fieldsToUpdate, {
      where: { id: crimeCheckId },
    });
    return result;
  } catch (error) {
    console.error("Error updating crime check record:", error);
    throw error;
  }
}

// Delete a crime check record
async function deleteCrimeCheck(crimeCheckId) {
  try {
    const result = await db.CrimeCheck.destroy({
      where: { id: crimeCheckId },
    });
    return result;
  } catch (error) {
    console.error("Error deleting crime check record:", error);
    throw error;
  }
}

// Update status and response after API callback
async function updateCrimeCheckStatus(unique_id, response) {
  try {
    const crimeCheck = await db.CrimeCheck.findOne({
      where: { unique_key: unique_id },
    });

    if (!crimeCheck) throw new Error("Crime check record not found");

    crimeCheck.status = 1;
    crimeCheck.response = JSON.stringify(response);
    crimeCheck.updatedDate = new Date();
    await crimeCheck.save();
    return crimeCheck;
  } catch (error) {
    console.error("Error updating status:", error);
    throw error;
  }
}

// Handle callback with data response from external API
async function handleCrimeCheckCallback(crimeCheckId, callbackData) {
  try {
    await updateCrimeCheckStatus(crimeCheckId, 1, JSON.stringify(callbackData));
  } catch (error) {
    console.error("Error handling callback response:", error);
    throw error;
  }
}

// Service function to retry a crime check
async function retryCrimeCheck(id) {
  try {
    const crimeCheck = await db.CrimeCheck.findByPk(id);
    if (!crimeCheck) {
      throw new Error("Crime check record not found");
    }

    // Parse the initial_response JSON string to extract requestTime
    const initialResponse = JSON.parse(crimeCheck.initial_response);
    const requestId = initialResponse.requestId;

    // Call retry API
    const apiKey = config.validateAPIDetails.prodApiKey;
    const response = await axios.get(
      `https://crime.getupforchange.com/api/reports/v4?requestId=${requestId}`,
      {
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
        },
      }
    );

    // Update the status to 1 (completed) if retry succeeds
    try {
      crimeCheck.status = 1;
      crimeCheck.response = JSON.stringify(response.data);
      crimeCheck.updatedDate = new Date();
      await crimeCheck.save();
      console.log("Crime check updated successfully.");
    } catch (saveError) {
      console.error("Error saving crime check:", saveError);
    }

    return response.data;
  } catch (error) {
    console.error("Error retrying crime check:", error);
    throw error;
  }
}

// AI-generated credit rating report
async function getPerplexityCreditRatingData(userId, id, isSuperAdmin) {
  try {
    debugger;
   const whereClause = isSuperAdmin ? { id } : { user_id: userId, id };
    const crimeChecks = await db.CrimeCheck.findAll({
      where: whereClause,
      order: [["created_date", "DESC"]],
      // raw: true,
    });

    if (!crimeChecks.length) {
      throw new Error("No crime check records found.");
    }

    // If any record already has a credit rating summary, return it
    const existing = crimeChecks.find((record) => record.ai_credit_summary);
    if (existing) {
      return JSON.parse(existing.ai_credit_summary);
    }

    // Use the most recent creditCheck record with valid request JSON
    const targetRecord = crimeChecks.find((record) => record.request);
    if (!targetRecord) {
      throw new Error("No valid request found in credit check data.");
    }

    let parsed;
    try {
      parsed = JSON.parse(targetRecord.request);
    } catch {
      throw new Error("Request is not valid JSON.");
    }

    // const companyInput = parsed; 
    const { panNumber,...companyInput } = parsed;
debugger

    // Call Perplexity / AI model to fetch credit rating report
    const aiResult = await callPerplexityCreditRating({ data: companyInput });

    // Save to all related records
    const stringified = JSON.stringify(aiResult);
    await Promise.all(
      crimeChecks.map((record) =>
        record.update({ ai_credit_summary: stringified })
      )
    );

    return aiResult;
  } catch (error) {
    console.error("Error generating credit rating report:", error);
    throw error;
  }
}

const db = require("../_helpers/db");
const e = require("express");

const creditUsageHistoryService = require("../creditUsageHistory/creditUsageHistory.service");
const {
  logCreditUsage,
  processRefund,
  apiRequest,
} = require("./invincibleApiCallHandler");
const {
  createTransaction,
  updateTransaction,
} = require("../allinone_verification/bgvBasicDetail.service");

module.exports = {
  getIdentityDetails,
  getAllIdentityDetails,
  getMobileToUdyamDetails,
  getMobileToUANDetails,
  getUANToEPFODetails,
  getBulkMobileToUdyamDetails,
  getVehicleDetails,
  getCreditDetails,
};

/**
 * Main function to get identity details based on type
 * @returns {Object} Response data
 */
async function getIdentityDetails(body, user_id, ownerId) {
  const { type, data: requestData  } = body;
  if (!type) throw new Error("Type is required");

  try {
    // Check if user exists
    // const user = await getUserById(user_id);
    // if (!user) {
    //   throw new Error(`Account not found for user ID: ${user_id}`);
    // }

    // Proceed with API request if user exists
    const response = await apiRequest(body, user_id);
    await logCreditUsage(user_id, type, requestData, ownerId);

    return response;
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );

    if (error.message.includes("Account not found")) {
      throw new Error("Authentication Error: User account not found.");
    }

    // Handle network errors
    if (
      error.code === "ECONNREFUSED" ||
      error.code === "ENOTFOUND" ||
      error.message.includes("Network Error")
    ) {
      throw new Error(
        "Network Error: Unable to connect to the server. Please try again later."
      );
    }

    // Handle API timeouts
    if (error.code === "ETIMEDOUT") {
      throw new Error(
        "Request Timeout: The request took too long to process. Please try again."
      );
    }

    // Handle API rate limits
    if (error.response && error.response.status === 429) {
      throw new Error(
        "Rate Limit Exceeded: Too many requests. Please wait and try again later."
      );
    }

    // Handle unauthorized access
    if (error.response && error.response.status === 401) {
      throw new Error("Unauthorized: Invalid authentication credentials.");
    }

    // Handle forbidden access
    if (error.response && error.response.status === 403) {
      throw new Error(
        "Forbidden: You do not have permission to access this resource."
      );
    }

    // Handle not found errors (404)
    if (error.response && error.response.status === 404) {
      throw new Error(
        "Resource Not Found: The requested resource does not exist."
      );
    }

    // Handle internal server errors
    if (error.response && error.response.status === 500) {
      throw new Error(
        "Server Error: Something went wrong on the server. Please try again later."
      );
    }

    // Attempt refund only if it was an API failure (not for authentication or network errors)
    if (
      !error.message.includes("Authentication Error") &&
      !error.message.includes("Network Error")
    ) {
      try {
        await processRefund(user_id, type);
        console.warn(
          `Refund processed for user ${user_id} due to failed API request.`
        );
      } catch (refundError) {
        console.error(
          `Refund process failed for user ${user_id}:`,
          refundError.message
        );
      }
    }

    // Generic fallback error
    throw new Error(
      `Service Error: Failed to get identity details - ${error.message}`
    );
  }
}

async function getMobileToUANDetails(body, user_id, ownerId) {
  const { type } = body;

  if (!type) throw new Error("Type is required");
  try {
    const uanNumber = await apiRequest(body, user_id);
    const uanData = {
      type: "EMPLOYMENT_HISTORY_BY_UAN",
      status: body.status,
      data: { uanNumber: uanNumber.uan },
    };
    const uanDetails = await apiRequest(uanData, user_id);
    await logCreditUsage(user_id, type, undefined, ownerId);
    return uanDetails;
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );

    if (error.message.includes("Account not found")) {
      throw new Error("Authentication Error: User account not found.");
    }

    // Handle network errors
    if (
      error.code === "ECONNREFUSED" ||
      error.code === "ENOTFOUND" ||
      error.message.includes("Network Error")
    ) {
      throw new Error(
        "Network Error: Unable to connect to the server. Please try again later."
      );
    }

    // Handle API timeouts
    if (error.code === "ETIMEDOUT") {
      throw new Error(
        "Request Timeout: The request took too long to process. Please try again."
      );
    }

    // Handle API rate limits
    if (error.response && error.response.status === 429) {
      throw new Error(
        "Rate Limit Exceeded: Too many requests. Please wait and try again later."
      );
    }

    // Handle unauthorized access
    if (error.response && error.response.status === 401) {
      throw new Error("Unauthorized: Invalid authentication credentials.");
    }

    // Handle forbidden access
    if (error.response && error.response.status === 403) {
      throw new Error(
        "Forbidden: You do not have permission to access this resource."
      );
    }

    // Handle not found errors (404)
    if (error.response && error.response.status === 404) {
      throw new Error(
        "Resource Not Found: The requested resource does not exist."
      );
    }

    // Handle internal server errors
    if (error.response && error.response.status === 500) {
      throw new Error(
        "Server Error: Something went wrong on the server. Please try again later."
      );
    }

    // Attempt refund only if it was an API failure (not for authentication or network errors)
    if (
      !error.message.includes("Authentication Error") &&
      !error.message.includes("Network Error")
    ) {
      try {
        await processRefund(user_id, type);
        console.warn(
          `Refund processed for user ${user_id} due to failed API request.`
        );
      } catch (refundError) {
        console.error(
          `Refund process failed for user ${user_id}:`,
          refundError.message
        );
      }
    }

    // Generic fallback error
    throw new Error(
      `Service Error: Failed to get identity details - ${error.message}`
    );
  }
}
async function getUANToEPFODetails(body, user_id, ownerId) {
  const { type } = body;

  if (!type) throw new Error("Type is required");
  try {
    const response = await apiRequest(body, user_id);
    await logCreditUsage(user_id, type, undefined, ownerId);

    return response;
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );

    if (error.message.includes("Account not found")) {
      throw new Error("Authentication Error: User account not found.");
    }

    // Handle network errors
    if (
      error.code === "ECONNREFUSED" ||
      error.code === "ENOTFOUND" ||
      error.message.includes("Network Error")
    ) {
      throw new Error(
        "Network Error: Unable to connect to the server. Please try again later."
      );
    }

    // Handle API timeouts
    if (error.code === "ETIMEDOUT") {
      throw new Error(
        "Request Timeout: The request took too long to process. Please try again."
      );
    }

    // Handle API rate limits
    if (error.response && error.response.status === 429) {
      throw new Error(
        "Rate Limit Exceeded: Too many requests. Please wait and try again later."
      );
    }

    // Handle unauthorized access
    if (error.response && error.response.status === 401) {
      throw new Error("Unauthorized: Invalid authentication credentials.");
    }

    // Handle forbidden access
    if (error.response && error.response.status === 403) {
      throw new Error(
        "Forbidden: You do not have permission to access this resource."
      );
    }

    // Handle not found errors (404)
    if (error.response && error.response.status === 404) {
      throw new Error(
        "Resource Not Found: The requested resource does not exist."
      );
    }

    // Handle internal server errors
    if (error.response && error.response.status === 500) {
      throw new Error(
        "Server Error: Something went wrong on the server. Please try again later."
      );
    }

    // Attempt refund only if it was an API failure (not for authentication or network errors)
    if (
      !error.message.includes("Authentication Error") &&
      !error.message.includes("Network Error")
    ) {
      try {
        await processRefund(user_id, type);
        console.warn(
          `Refund processed for user ${user_id} due to failed API request.`
        );
      } catch (refundError) {
        console.error(
          `Refund process failed for user ${user_id}:`,
          refundError.message
        );
      }
    }

    // Generic fallback error
    throw new Error(
      `Service Error: Failed to get identity details - ${error.message}`
    );
  }
}

async function getMobileToUdyamDetails(body, user_id, ownerId) {
  const { type } = body;
  if (!type) throw new Error("Type is required");
  try {
    const udyamNumbers = await apiRequest(body, user_id);
    const udyamDetails = await Promise.all(
      udyamNumbers.map(async (udyam) => {
        const data = {
          type: "UDYAM",
          status: body.status,
          data: { udyamNumber: udyam.udyam_number },
        };
        return await apiRequest(data, user_id);
      })
    );
    await logCreditUsage(user_id, type, undefined, ownerId);
    return udyamDetails;
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );

    if (error.message.includes("Account not found")) {
      throw new Error("Authentication Error: User account not found.");
    }

    // Handle network errors
    if (
      error.code === "ECONNREFUSED" ||
      error.code === "ENOTFOUND" ||
      error.message.includes("Network Error")
    ) {
      throw new Error(
        "Network Error: Unable to connect to the server. Please try again later."
      );
    }

    // Handle API timeouts
    if (error.code === "ETIMEDOUT") {
      throw new Error(
        "Request Timeout: The request took too long to process. Please try again."
      );
    }

    // Handle API rate limits
    if (error.response && error.response.status === 429) {
      throw new Error(
        "Rate Limit Exceeded: Too many requests. Please wait and try again later."
      );
    }

    // Handle unauthorized access
    if (error.response && error.response.status === 401) {
      throw new Error("Unauthorized: Invalid authentication credentials.");
    }

    // Handle forbidden access
    if (error.response && error.response.status === 403) {
      throw new Error(
        "Forbidden: You do not have permission to access this resource."
      );
    }

    // Handle not found errors (404)
    if (error.response && error.response.status === 404) {
      throw new Error(
        "Resource Not Found: The requested resource does not exist."
      );
    }

    // Handle internal server errors
    if (error.response && error.response.status === 500) {
      throw new Error(
        "Server Error: Something went wrong on the server. Please try again later."
      );
    }

    // Attempt refund only if it was an API failure (not for authentication or network errors)
    if (
      !error.message.includes("Authentication Error") &&
      !error.message.includes("Network Error")
    ) {
      try {
        await processRefund(user_id, type);
        console.warn(
          `Refund processed for user ${user_id} due to failed API request.`
        );
      } catch (refundError) {
        console.error(
          `Refund process failed for user ${user_id}:`,
          refundError.message
        );
      }
    }

    // Generic fallback error
    throw new Error(
      `Service Error: Failed to get identity details - ${error.message}`
    );
  }
}

async function getAllIdentityDetails(body, user_id, bgvId) {
  const { type } = body;
  if (!type) throw new Error("Type is required");
  try {
    const data = await createTransaction({
      bgv_details_id: bgvId,
      type,
      request: JSON.stringify(body),
      status: 0,
      details: null,
    });

    const response = await apiRequest(body, user_id);

    const updateData = await updateTransaction(data.id, {
      status: response ? 1 : 2,
      details: response ? JSON.stringify(response) : null,
    });
    if (!data) {
      throw new Error("Transaction creation failed");
    }
    return response;
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );

    if (error.message.includes("Account not found")) {
      throw new Error("Authentication Error: User account not found.");
    }

    // Handle network errors
    if (
      error.code === "ECONNREFUSED" ||
      error.code === "ENOTFOUND" ||
      error.message.includes("Network Error")
    ) {
      throw new Error(
        "Network Error: Unable to connect to the server. Please try again later."
      );
    }

    // Handle API timeouts
    if (error.code === "ETIMEDOUT") {
      throw new Error(
        "Request Timeout: The request took too long to process. Please try again."
      );
    }

    // Handle API rate limits
    if (error.response && error.response.status === 429) {
      throw new Error(
        "Rate Limit Exceeded: Too many requests. Please wait and try again later."
      );
    }

    // Handle unauthorized access
    if (error.response && error.response.status === 401) {
      throw new Error("Unauthorized: Invalid authentication credentials.");
    }

    // Handle forbidden access
    if (error.response && error.response.status === 403) {
      throw new Error(
        "Forbidden: You do not have permission to access this resource."
      );
    }

    // Handle not found errors (404)
    if (error.response && error.response.status === 404) {
      throw new Error(
        "Resource Not Found: The requested resource does not exist."
      );
    }

    // Handle internal server errors
    if (error.response && error.response.status === 500) {
      throw new Error(
        "Server Error: Something went wrong on the server. Please try again later."
      );
    }

    // Attempt refund only if it was an API failure (not for authentication or network errors)
    if (
      !error.message.includes("Authentication Error") &&
      !error.message.includes("Network Error")
    ) {
      try {
        await processRefund(user_id, type);
        console.warn(
          `Refund processed for user ${user_id} due to failed API request.`
        );
      } catch (refundError) {
        console.error(
          `Refund process failed for user ${user_id}:`,
          refundError.message
        );
      }
    }

    // Generic fallback error
    throw new Error(
      `Service Error: Failed to get identity details - ${error.message}`
    );
  }
}

async function getBulkMobileToUdyamDetails(body, user_id) {
  const { type } = body;
  if (!type) throw new Error("Type is required");
  try {
    const udyamNumbers = await apiRequest(body, user_id);
    const udyamDetails = await Promise.all(
      udyamNumbers.map(async (udyam) => {
        const data = {
          type: "UDYAM",
          status: body.status,
          data: { udyamNumber: udyam.udyam_number },
        };
        return await apiRequest(data, user_id);
      })
    );
    return udyamDetails;
  } catch (error) {
    throw new Error(
      `Service Error: Failed to get identity details - ${error.message}`
    );
  }
}

async function getVehicleDetails(body, user_id, ownerId) {
  const { type, data, status } = body;
  if (!type) throw new Error("Type is required");
  try {
    const vehiclePayload = {
      type: "VEHICLE_DATA",
      status: status,
      data: { vehicleNumber: data.vehicleNumber },
    };

    const vehicleData = await apiRequest(vehiclePayload, user_id);

    let challanDetails = null; // default empty challan

    try {
      const challanPayload = {
        type: "VEHICLE_CHALLAN",
        status: status,
        data: {
          vehicleNumber: vehicleData.rc_number,
          // chassisNumber: vehicleData.vehicle_chasi_number,
          // engineNumber: vehicleData.vehicle_engine_number,
        },
      };
      challanDetails = await apiRequest(challanPayload, user_id);
    } catch (challanError) {
      console.warn(`Challan details not found for user ${user_id}:`, challanError.message);
      // continue without breaking
    }

    await logCreditUsage(user_id, type, undefined, ownerId);

    return { challanDetails: challanDetails, vehicleDetails: vehicleData };
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );
    throw error; // rethrow if vehicle fetch itself failed
  }
}

async function getCreditDetails(body, user_id, ownerId) {
  const { type, data, status } = body;
  if (!type) throw new Error("Type is required");
  try {
    const PANPayload = {
      type: "PAN",
      status: status,
      data: { panNumber: data.panNumber },
    };

    const PANData = await apiRequest(PANPayload, user_id);
    const CreditPayload = {
      type: "CREDIT_SCORE",
      status: status,
      data: {
        firstName: PANData?.full_name_split?.[0] || "",
        lastname: PANData?.full_name_split?.[2] || "",
        panNumber: PANData?.pan_number,
        dob: PANData?.dob?.replaceAll("-", ""),
        mobileNumber: "9295390874",
        email: "SHANAYA@example.com",
        gender: PANData?.gender === "M" ? "male" : "female",
        pinCode: PANData?.address?.zip,
      },
    };
    const creditDetails = await apiRequest(CreditPayload, user_id);

    await logCreditUsage(user_id, type, undefined, ownerId);
    return { creditDetails: creditDetails, PANDetails: PANData };
  } catch (error) {
    console.error(
      `Error for user ${user_id} with type ${type}:`,
      error.message
    );
  }
}

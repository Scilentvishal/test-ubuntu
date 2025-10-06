const axios = require("axios");
const config = require("../config.json");
const { isFreeEndpoint } = require("../_helpers/freeEndpoints");
const creditUsageHistoryService = require("../creditUsageHistory/creditUsageHistory.service");
const { getPrice } = require("../_helpers/priceHelper");
const {
  isTestMode,
  getEndpoint,
  getDummyResponse,
  refundBalance,
} = require("../utils");

/**
 * Makes an API request
 * @param {string} endpoint The API endpoint
 * @param {Object} requestData The request data
 * @returns {Object} The response from the API call
 */
async function apiRequest(body, user_id) {
  const { data, type, status } = body;
  const endpoint = getEndpoint(type);
  if (!endpoint) throw new Error(`Unsupported identity type: ${type}`);
  const account = await db.Account.findByPk(user_id);
  const isDummy = isTestMode(account, data, status);

  if (isDummy) {
    const dummyResponse = getDummyResponse(type);
    if (!dummyResponse || !dummyResponse.result) {
      throw new Error(`Dummy response not defined for type: ${type}`);
    }
    return dummyResponse.result;
  }

  try {
    const response = await axios({
      method: "post",
      url: config.validateAPIDetails.api + endpoint,
      headers: {
        "Content-Type": "application/json",
        clientId: config.validateAPIDetails.clientId,
        secretKey: config.validateAPIDetails.secretKey,
      },
      data: data,
    });
    return response.data ? response.data.result ?? response.data.message: { data: response };
  } catch (error) { 
    console.error("Error making API request:", {
      endpoint,
      data,
      message: error.message,
      stack: error.stack,
    });
    throw new Error(
      `API request failed for endpoint: ${endpoint}. ${error.message}`
    );
  }
}

/**
 * Logs credit usage for a specific user and type
 * @param {string} userId The user ID
 * @param {string} type The verification type
 * @returns {Promise<void>}
 */

async function logCreditUsage(userId, type, requestData = null, ownerId) {
  if (isFreeEndpoint(type)) {
    console.log(`Skipping credit log for free endpoint: ${type}`);
    return;
  }
  try {
    const Price = await getPrice(type, userId);
    await creditUsageHistoryService.createCreditUsageHistory({
      verification_type: type,
      payment: Price,
      created_date: new Date(),
      userId: userId,
      request_data: requestData,
      ownerId
    });
  } catch (error) {
    console.error("Error logging credit usage:", error);
    throw error;
  }
}

async function logBulkCreditUsage(userId, type, APIPrice, ownerId) {
  if (isFreeEndpoint(type)) {
    console.log(`Skipping bulk credit log for free endpoint: ${type}`);
    return;
  }
  try {
    await creditUsageHistoryService.createCreditUsageHistory({
      verification_type: type,
      payment: APIPrice,
      created_date: new Date(),
      userId: userId,
      undefined,
      ownerId
    });
  } catch (error) {
    console.error("Error logging credit usage:", error);
    throw error;
  }
}

/**
 * Processes refund for the user if an error occurs
 * @param {string} userId The user ID
 * @param {string} type The verification type
 * @returns {Promise<void>}
 */
async function processRefund(userId, type) {
  if (isFreeEndpoint(type)) {
    console.log(`Skipping refund for free endpoint: ${type}`);
    return;
  }
  try {
    await refundBalance(userId, type);
  } catch (error) {
    console.error("Error processing refund:", error);
    throw error;
  }
}

/**
 * Makes an API call and handles credit usage and refund based on the response
 * @param {string} endpoint The API endpoint
 * @param {Object} requestData The request data
 * @param {string} userId The user ID
 * @param {string} type The verification type
 * @returns {Promise<Object>} The response from the API call
 */
async function makeApiCall(endpoint, requestData, userId, type) {
  try {
    const response = await apiRequest(endpoint, requestData);
    await logCreditUsage(userId, type);
    return response;
  } catch (error) {
    await processRefund(userId, type);
    throw error;
  }
}

async function makeAllIdentityApiCall(endpoint, requestData, userId, type) {
  try {
    const response = await apiRequest(endpoint, requestData);
    return response;
  } catch (error) {
    throw error;
  }
}

module.exports = {
  apiRequest,
  logCreditUsage,
  processRefund,
  makeApiCall,
  logBulkCreditUsage,
  makeAllIdentityApiCall,
};

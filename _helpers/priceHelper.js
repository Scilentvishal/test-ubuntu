const { Op } = require("sequelize");
const db = require("../_helpers/db");
const { isFreeEndpoint } = require("../_helpers/freeEndpoints");
const { getPriceByTypeOptimized } = require("../pricing/pricing.service");

const Pricing = db.Pricing; // Adjust based on your setup

const getPrice = async (type, userId) => {
  try {

    // Step 1: Check for free endpoint
    if (isFreeEndpoint(type)) {
      return 0;
    }

    const result = await getPriceByTypeOptimized(userId, type); // Fetch the first result (there will be at most 1 record)

    if (!result) {
      throw new Error(`Invalid type: ${type}`);
    }

    const basePrice = result.price; // Fetch base price from the model
    const priceWithTax = basePrice + basePrice * 0.18; // Adding 18% tax
    return Math.ceil(priceWithTax); // Rounding up to the nearest integer
  } catch (error) {
    console.error("Error in getPrice:", error.message);
    throw error;
  }
};

module.exports = { getPrice };

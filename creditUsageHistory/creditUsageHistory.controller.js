const express = require("express");
const router = express.Router();
const creditUsageHistoryService = require("./creditUsageHistory.service");
const authorize = require("../_middleware/authorize");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// Routes
router.post("/create", authorize(), createCreditUsageHistory);
router.get("/list", authorize(), checkIsSuperAdmin, listCreditUsageHistories);
router.get("/list/:id", authorize(), creditUsageHistoryDetails);

module.exports = router;

// Controller to create a new credit usage history
async function createCreditUsageHistory(req, res, next) {
  try {
    const { verification_type, payment, ...otherDetails } = req.body;
    const userId = req.user.id;
    // Pass whole request body or parts of it to store in request_data
    const creditUsageHistoryId = await creditUsageHistoryService.createCreditUsageHistory({
      verification_type,
      payment,
      created_date: new Date(),
      userId,
      request_data: req.body,
    });

    res.json({
      message: "Credit usage history created successfully.",
      creditUsageHistoryId,
    });
  } catch (error) {
    next(error);
  }
}


// Controller to get the list of credit usage histories
async function listCreditUsageHistories(req, res, next) {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const data = await creditUsageHistoryService.listCreditUsageHistories(
      req.user.id,
      req.isSuperAdmin,
      {
        page: parseInt(page),
        limit: parseInt(limit),
        search: search.toString(),
      }
    );

    res.json({ message: "", data });
  } catch (error) {
    next(error);
  }
}

// Controller to get credit usage history details by ID
async function creditUsageHistoryDetails(req, res, next) {
  const { id } = req.params;

  try {
    const data = await creditUsageHistoryService.creditUsageHistoryDetails(id);
    res.json({ message: "", data });
  } catch (error) {
    next(error);
  }
}

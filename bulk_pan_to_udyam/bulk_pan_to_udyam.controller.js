const express = require("express");
const router = express.Router();
const Joi = require("joi");
const authorize = require("../_middleware/authorize");
const Role = require("../_helpers/role");
const {
  create,
  getBulkPanToUdyamData,
  getBulkUdyamDataByRecordList,
  getBulkUdyamDataById,
  deleteBulkUdyamRecordById,
} = require("./bulk_pan_to_udyam.service");
const uploadFileMiddleware = require("../_middleware/upload");
const {
  checkAndDeductBulkVerificationBalance,
  refundBulkVerificationBalance,
} = require("../_middleware/checkAndDeductBulkVerificationBalance");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// routes
router.post(
  "/create",
  authorize(),
  checkAndDeductBulkVerificationBalance,
  createUdyam
);
router.get("/", authorize(), checkIsSuperAdmin, getBulkPanToUdyam);
router.delete("/:recordId", authorize(), deleteRecordById);
router.get("/record/:recordId", authorize(), checkIsSuperAdmin, getBulkUdyamDataByRecord);
router.get("/response/:udyamDataId", authorize(), checkIsSuperAdmin, getBulkUdyamData);

// Create Udyam Data
async function createUdyam(req, res, next) {
  try {
    const { data, status, type } = req.body;
    const { name, emails, panNumbers } = data;
    const { user } = req;

    // Create Udyam data
    const udyamDataId = await create({
      name,
      emails,
      panNumbers,
      status,
      user,
    });

    res.json({
      message:
        "Udyam data successfully created. Processing will begin shortly.",
      udyamDataId,
    });
  } catch (error) {
    await refundBulkVerificationBalance(
      req.user.id,
      req.body.type,
      data.panNumbers
    );
    next(error);
  }
}

// Get all Bulk Pan to Udyam Data
async function getBulkPanToUdyam(req, res, next) {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const bulkPanData = await getBulkPanToUdyamData(
      req.user.id,
      req.isSuperAdmin,
      {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        search
      });
    res.json(bulkPanData);
  } catch (error) {
    next(error);
  }
}

// Get Bulk Udyam Data by Record ID
async function getBulkUdyamDataByRecord(req, res, next) {
  const { recordId } = req.params;

  try {
    const bulkUdyamData = await getBulkUdyamDataByRecordList(
      recordId,
      req.user.id,
      req.isSuperAdmin
    );
    res.json(bulkUdyamData);
  } catch (error) {
    next(error);
  }
}

// Get Bulk Udyam Data by ID
async function getBulkUdyamData(req, res, next) {
  const { udyamDataId } = req.params;

  try {
    const bulkUdyamData = await getBulkUdyamDataById(udyamDataId, req.user.id, req.isSuperAdmin);
    res.json(bulkUdyamData);
  } catch (error) {
    next(error);
  }
}

async function deleteRecordById(req, res, next) {
  const { recordId } = req.params;
  const userId = req.user.id;

  try {
    const bulkUdyamData = await deleteBulkUdyamRecordById(recordId, userId);
    res.json(bulkUdyamData);
  } catch (error) {
    next(error);
  }
}

module.exports = router;

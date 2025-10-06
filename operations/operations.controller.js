const express = require("express");
const router = express.Router();
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const Role = require("../_helpers/role");
const {
  create,
  getOperationData,
  getBulkPanByRecordList,
  getBulkPanDataById,
  deleteOperationData,
} = require("./operation.service");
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
  createOperation
);
router.get("/", authorize(), checkIsSuperAdmin, getOperation);
router.delete("/:recordId", authorize(), deleteOperation);
router.get("/record/:recordId", authorize(), checkIsSuperAdmin, getBulkPanByRecord);
router.get("/response/:panDataId", authorize(), checkIsSuperAdmin, getBulkPanData);

module.exports = router;

async function createOperation(req, res, next) {
  try {
    const { data, status, type } = req.body;
    const { name, emails, panNumbers } = data;
    const panDataId = await create({
      name,
      emails,
      panNumbers,
      status,
      user: req.user,
    });

    res.json({
      message:
        "Udyam data successfully created. Processing will begin shortly.",
      panDataId,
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

async function getOperation(req, res, next) {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const bulkPanData = await getOperationData(req.user.id, req.isSuperAdmin, {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      search: search.toString(),
    });

    res.json(bulkPanData);
  } catch (error) {
    next(error);
  }
}

async function deleteOperation(req, res, next) {
  const userId = req.user.id;
  try {
    const { recordId } = req.params;
    const bulkPanData = await deleteOperationData(recordId, userId);
    res.json(bulkPanData);
  } catch (error) {
    next(error);
  }
}

async function getBulkPanByRecord(req, res, next) {
  const { recordId } = req.params;

  try {
    const bulkPanData = await getBulkPanByRecordList(recordId, req.user.id, req.isSuperAdmin);
    res.json(bulkPanData);
  } catch (error) {
    next(error);
  }
}

async function getBulkPanData(req, res, next) {
  const { panDataId } = req.params;

  try {
    const bulkPanData = await getBulkPanDataById(panDataId, req.user.id, req.isSuperAdmin);
    res.json(bulkPanData);
  } catch (error) {
    next(error);
  }
}

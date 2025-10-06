const express = require("express");
const router = express.Router();
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");
const checkAndDeductBalance = require("../_middleware/checkAndDeductBalance");
const subscriptionService = require("./CompanyDataDownload.service");
const {
  logCreditUsage,
} = require("../identity_verification/invincibleApiCallHandler");

router.post(
  "/create",
  authorize(),
  validateSubscriptionSchema,
  checkAndDeductBalance,
  createSubscriptionDoc,
);

router.get("/list", authorize(), checkIsSuperAdmin, listCompanyDataDownload);
router.post("/update-status/:id", authorize(), checkIsSuperAdmin, updateCompanyDataStatus);
router.post("/pull/:id", authorize(), pullDocument);
router.get("/detail/:id", authorize(), checkIsSuperAdmin, getCompanyDataDownloadById);

router.delete("/delete/:id", authorize(), checkIsSuperAdmin, deleteCompanyDataDownload);


function validateSubscriptionSchema(req, res, next) {
  const schema = Joi.object({
    data: Joi.object({
      cin: Joi.string().required(),
    }).required(),
  });

  validateRequest(req, next, schema);
}

async function createSubscriptionDoc(req, res, next) {
  const { data } = req.body;
  const { cin } = req.body.data;
  const userId = req.user.id;
  const ownerId = req.user.own_id;
  try {
    const result = await subscriptionService.requestSubscriptionDocument(cin, userId);
    await logCreditUsage(userId, "company_data_download", data, ownerId);


    res.json({
      message: "Subscription Document fetched successfully.",
      result,
    });
  } catch (error) {
    next(error);
  }
}

async function listCompanyDataDownload(req, res, next) {
  const { page = 1, limit = 10, search = "" } = req.query;

  try {
    const data = await subscriptionService.listDocuments(req.user.id, req.isSuperAdmin, {
      page: Number(page),
      limit: Number(limit),
      search,
    });

    res.json({ message: "", data });
  } catch (error) {
    next(error);
  }
}

async function getCompanyDataDownloadById(req, res, next) {
  try {
    const { id } = req.params;
    const data = await subscriptionService.getDocumentById(id, req.user.id, req.isSuperAdmin);

    if (!data) return res.status(404).json({ message: "Record not found" });

    res.json({ message: "Subscription document details", data });
  } catch (error) {
    next(error);
  }
}

async function deleteCompanyDataDownload(req, res, next) {
  try {
    const { id } = req.params;
    const deleted = await subscriptionService.deleteDocumentById(id, req.user.id, req.isSuperAdmin);

    if (!deleted) {
      return res.status(404).json({ message: "Record not found or not authorized to delete" });
    }

    res.json({ message: "Subscription document deleted successfully." });
  } catch (error) {
    next(error);
  }
}

async function updateCompanyDataStatus(req, res, next) {
  const { id } = req.params;
  const { status, final_response } = req.body;

  try {
    const updated = await subscriptionService.updateCompanyDataStatus(id, status, final_response);

    if (!updated) {
      return res.status(404).json({ message: "Record not found or update failed" });
    }

    res.status(200).json({
      message: "Status updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Error updating company data status:", error);
    next(error);
  }
}

async function pullDocument(req, res, next) {
  const { id } = req.params;

  try {
    const doc = await subscriptionService.getDocumentById(id, req.user.id, req.isSuperAdmin);
    if (!doc) return res.status(404).json({ message: "Document not found" });

    const result = await subscriptionService.pullSubscriptionDocument(doc.cin, id);

    res.json({ message: "Document pulled successfully", data: result });
  } catch (error) {
    next(error);
  }
}


module.exports = router;

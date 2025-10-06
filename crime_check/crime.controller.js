const express = require("express");
const router = express.Router();
const db = require("../_helpers/db");
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const Role = require("../_helpers/role");
const crimeCheckService = require("./crime.service");
const checkAndDeductBalance = require("../_middleware/checkAndDeductBalance");
const {
  logCreditUsage,
} = require("../identity_verification/invincibleApiCallHandler");
const sendEmail = require("../_helpers/send-email");
const sendNotification = require("../_helpers/send-notification");
const { buildEmailTemplate } = require("../_helpers/emailTemplateBuilder");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// routes
router.post("/create", authorize(), checkAndDeductBalance, createCrimeCheck);
router.post("/social-summary/:id", authorize(), checkIsSuperAdmin, getPerplexitySocialData);
router.get("/list", authorize(), checkIsSuperAdmin, listCrimeChecks);
router.get("/list/:id", authorize(), checkIsSuperAdmin, crimeChecksDetails);
router.post("/update-status/:unique_id", updateStatus);
router.put("/edit/:id", editCrimeCheck);
router.delete("/delete/:id", deleteCrimeCheck);
router.get("/retry/:id", authorize(), retryCrimeCheck);
router.get("/summary/:id", authorize(), checkIsSuperAdmin, createCrimeSummary);
module.exports = router;
router.post( "/credit-rating/:id",authorize(),checkIsSuperAdmin,
getPerplexityCreditRatingData
);


// Controller to create a new crime check
async function createCrimeCheck(req, res, next) {
  try {
    const { request } = req.body;
    const userId = req.user.id;
    const ownerId = req.user.own_id;
    const crimeCheckId = await crimeCheckService.createCrimeCheck({
      request,
      userId,
    });

    await logCreditUsage(userId, "CRIME", request, ownerId);
    const account = await db.Account.findByPk(userId);
    await sendCrimeCheckInitiationEmail(account);

    res.json({
      message:
        "Crime check scheduled successfully. You will be notified with further updates.",
      crimeCheckId,
    });
  } catch (error) {
    next(error);
  }
}

async function getPerplexitySocialData(req, res, next) {
  try {
    const { id } = req.params;
    const data = await crimeCheckService.getPerplexitySocialData(req.user.id, id, req.isSuperAdmin);

    res.json({ message: "Social summary created successfully", data });
  } catch (error) {
    console.error("Error in getPerplexitySocialData controller:", error);
    next(error);
  }
}

// Utility function to send crime check initiation email
async function sendCrimeCheckInitiationEmail(account) {
  const html = buildEmailTemplate({
    type: "crimeCheckInitiated",
    user: account,
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe: Legal Verification in Progress",
    html,
  });
}

async function sendCrimeCheckCompletionEmail(account, crimeCheckId) {
  const html = buildEmailTemplate({
    type: "crimeCheckCompleted",
    user: account,
    account: { id: crimeCheckId },
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe: Your Legal Verification Report is Ready",
    html,
  });
}

async function sendCrimeCheckFailureEmail(account) {
  const html = buildEmailTemplate({
    type: "crimeCheckFailed",
    user: account,
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe: Legal Verification Failed",
    html,
  });
}


// Controller to get filtered crime checks based on type (individual or business)
async function listCrimeChecks(req, res, next) {
  try {
    const type = req.query.type; // e.g., ?type=business or ?type=individual
    const { page = 1, limit = 10, search = "" } = req.query;

    const result = await crimeCheckService.listCrimeChecks(
      req.user.id,
      req.isSuperAdmin,
      {
        page: Number(page),
        limit: Number(limit),
        search,
        type: type || "all" // Pass the type parameter
      }
    );

    let filteredData;
    let filteredTotal = result.total;

    if (type === "business") {
      filteredData = result.business;
      filteredTotal = result.businessTotal; // Use business-specific total
    } else if (type === "individual") {
      filteredData = result.individual;
      filteredTotal = result.individualTotal; // Use individual-specific total
    } else {
      filteredData = result; // return both if no type specified
    }

    res.json({
      message: "",
      data: {
        filteredData,
        total: filteredTotal, // Use the appropriate total
        page: result.page,
        limit: result.limit
      }
    });
  } catch (err) {
    next(err);
  }
}

async function crimeChecksDetails(req, res, next) {
  const { id } = req.params;

  crimeCheckService
    .crimeChecksDetail(req.user.id, id, req.isSuperAdmin)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}

// Controller to update the status of a crime check
async function updateStatus(req, res, next) {
  const { unique_id } = req.params;
  try {
    // Update the crime check status
    const data = await crimeCheckService.updateCrimeCheckStatus(
      unique_id,
      req.body
    );

    // Fetch the associated account
    const account = await db.Account.findByPk(data.user_id);
    if (!account) {
      return res.status(404).json({ message: "User account not found" });
    }

    if (data.status === "2") {
      const requestData = JSON.parse(data.request);
      const isBusiness = !!requestData.companyType;

      const failureLink = isBusiness
        ? `https://app.verifyme.ai/business-legal-check`
        : `https://app.verifyme.ai/individual-legal-check`;

      await sendNotification({
        to: account.email,
        subject: "VerifyMe: Legal Verification Failed",
        status: data.status,
        title: "Legal Verification Failed",
        message: "Unfortunately, your legal verification could not be completed.",
        recordId: data.id,
        userId: data.user_id,
        reportType: "CRIME",
        reportName: "Legal verification failed",
        reportLink: failureLink,
      });

      await sendCrimeCheckFailureEmail(account);

      return res.json({ message: "Status updated and failure notification sent" });
    }

    // Parse the request payload to determine type
    const requestData = JSON.parse(data.request);
    const isBusiness = !!requestData.companyType;

    // Dynamically set verification link based on request type
    const verificationLink = isBusiness
      ? `https://app.verifyme.ai/business-legal-check/${data.id}`
      : `https://app.verifyme.ai/individual-legal-check/${data.id}`;

    const type = "Legal verification completed successfully.";

    // Send success notification
    await sendNotification({
      to: account.email,
      subject: "VerifyMe: Your Legal Verification Report is Ready",
      status: data.status,
      title: "Your Legal Verification Report is Ready!",
      message: "We are pleased to inform you that your legal verification has been successfully completed.",
      recordId: data.id,
      userId: data.user_id,
      reportType: "CRIME",
      reportName: type,
      reportLink: verificationLink,
    });

    // Send success email
    await sendCrimeCheckCompletionEmail(account, data.id);

    // Respond with success
    res.json({ message: "Status updated successfully" });
  } catch (error) {
    next(error);
  }
}


// Controller to edit a crime check record
async function editCrimeCheck(req, res, next) {
  const { id } = req.params;
  const updateParams = req.body;

  crimeCheckService
    .editCrimeCheck(id, updateParams)
    .then((data) => res.json({ message: "Crime check record updated", data }))
    .catch(next);
}

// Controller to delete a crime check record
async function deleteCrimeCheck(req, res, next) {
  const { id } = req.params;
  crimeCheckService
    .deleteCrimeCheck(id)
    .then(() =>
      res.json({ message: "Crime check record deleted successfully" })
    )
    .catch(next);
}

// Controller to retry a crime check if pending for more than 2 days
async function retryCrimeCheck(req, res, next) {
  const { id } = req.params;
  try {
    const data = await crimeCheckService.retryCrimeCheck(id);
    res.json({ message: "Crime check retried successfully", data });
  } catch (error) {
    console.error("Error retrying crime check:", error);
    next(error);
  }
}

async function createCrimeSummary(req, res, next) {
  const { id } = req.params;
  const data = await crimeCheckService.createCrimeSummary(req.user.id, id, req.isSuperAdmin);
  res.json({ message: "Crime summary created successfully", data });
}

async function getPerplexityCreditRatingData(req, res, next) {
  try {
    debugger;
    const { id } = req.params;
    const data = await crimeCheckService.getPerplexityCreditRatingData(
      req.user.id,
      id,
      req.isSuperAdmin
    );

    res.json({ message: "Credit rating report created successfully", data });
  } catch (error) {
    console.error("Error in getPerplexityCreditRatingData controller:", error);
    next(error);
  }
}
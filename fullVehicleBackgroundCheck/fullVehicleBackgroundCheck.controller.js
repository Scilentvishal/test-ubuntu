const express = require("express");
const router = express.Router();
const db = require("../_helpers/db");
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const checkAndDeductBalance = require("../_middleware/checkAndDeductBalance");
const {
  logCreditUsage,
} = require("../identity_verification/invincibleApiCallHandler");
const sendNotification = require("../_helpers/send-notification");
const FullVehicleBackgroundCheck = require("./fullVehicleBackgroundCheck.service");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// routes
router.post(
  "/create",
  authorize(),
  checkVehicleBackgroundCheckSchema,
  vehicleBackgroundCheck,
  checkAndDeductBalance
);
router.get("/list", authorize(), checkIsSuperAdmin, listVehicleChecks);
router.get("/list/:id", authorize(), checkIsSuperAdmin, vehicleCheckDetails);
router.delete("/delete/:id", deleteVehicleCheck);
router.post("/update-status/:id", updateStatus);
router.post("/webhook/vehicle-status", vehicleStatusWebhook);
router.get("/summary/:id", authorize(), checkIsSuperAdmin, createVehicleSummary);
router.get("/retry/:id", authorize(), retryVehicleCheck);


function checkVehicleBackgroundCheckSchema(req, res, next) {
  const schema = Joi.object({
    data: Joi.object({
      rc_number: Joi.string().required(),
    }).required(),
  });
  validateRequest(req, next, schema);
}

async function vehicleBackgroundCheck(req, res, next) {
  const { rc_number } = req.body.data;
  const { id } = req.user;
   const ownerId = req.user.own_id;
  try {
    const result = await FullVehicleBackgroundCheck.vehicleBackgroundCheck(
      rc_number,
      id
    );
    // res.json(result);
    await logCreditUsage(id, "Full_Vehicle_Background_Check", undefined, ownerId);
    res.json({
      message:
        "Full Vehicle Background Check scheduled. You will be notified upon completion.",
      result,
    });
  } catch (error) {
    next(error);
  }
}

// Controller to get the list of crime checks for the user
async function listVehicleChecks(req, res, next) {
  const { page = 1, limit = 10, search = "" } = req.query;

  await FullVehicleBackgroundCheck.listVehicleChecks(
    req.user.id,
    req.isSuperAdmin,
    { page: Number(page), limit: Number(limit), search }
  )
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}

async function vehicleCheckDetails(req, res, next) {
  const { id } = req.params;

  FullVehicleBackgroundCheck.vehicleCheckDetail(req.user.id, id, req.isSuperAdmin)
    .then((data) =>
      res.json({
        message: "Vehicle background check status updated",
        data,
      })
    )
    .catch(next);
}

// Delete a Vehicle Check
async function deleteVehicleCheck(req, res, next) {
  const { id } = req.params;
  FullVehicleBackgroundCheck.deleteVehicleCheck(id)
    .then(() => res.json({ message: "Vehicle check deleted successfully" }))
    .catch(next);
}


// Update Vehicle Check Status
async function updateStatus(req, res, next) {
  const { id } = req.params;
  const { status, final_response } = req.body;
  try {
    // Call the service to update the status
    const vehicleCheck = await FullVehicleBackgroundCheck.updateStatus(id, status, final_response);

    // Send a success response
    res.status(200).json({
      message: "Status updated successfully",
      data: vehicleCheck,
    });
  } catch (error) {
    next(error);
  }
}

async function vehicleStatusWebhook(req, res, next) {
  try {
    const { task_id, status } = req.body;
    const fullResponse = req.body;

    if (!task_id || !status) {
      return res.status(400).json({ message: "Missing task_id or status" });
    }

    const record = await db.FullVehicleBackgroundCheck.findOne({ where: { task_id } });
    if (!record) {
      return res.status(404).json({ message: "Vehicle check not found" });
    }

    // Save raw response
    record.final_response = JSON.stringify(fullResponse);
    record.updated_date = new Date();

    //  Decide real status from inner response
    let finalStatus = status;
    try {
      if (Array.isArray(fullResponse) && fullResponse[0]?.status) {
        finalStatus = fullResponse[0].status;
      } else if (fullResponse?.status) {
        finalStatus = fullResponse.status;
      }
    } catch (err) {
      console.warn("Status parse error:", err.message);
    }

    record.status = finalStatus;
    await record.save();

    return res.status(200).json({ message: "Webhook received and processed" });
  } catch (error) {
    console.error("Webhook error:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

async function createVehicleSummary(req, res, next) {
  const { id } = req.params;
  const data = await FullVehicleBackgroundCheck.createVehicleSummary(req.user.id, id, req.isSuperAdmin);
  res.json({ message: "Crime summary created successfully", data });
}

async function retryVehicleCheck(req, res, next) {
  const { id } = req.params;
  const userId = req.user.id;
   const ownerId = req.user.own_id;

  try {
    const retryResult = await FullVehicleBackgroundCheck.retryVehicleBackgroundCheck(id, userId);

    await logCreditUsage(userId, "Full_Vehicle_Background_Check", undefined, ownerId);

    res.json({
      message: "Vehicle background check retried successfully.",
      result: retryResult,
    });
  } catch (error) {
    next(error);
  }
}



module.exports = router;

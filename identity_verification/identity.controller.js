const express = require("express");
const router = express.Router();
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const identityService = require("./identity.service");
const checkAdminRole = require("../_middleware/checkAdminRole");

// routes
router.post("/get-pan-details", authorize(), checkPanSchema, getPanDetails);
router.post("/get-dl-details", authorize(), checkDLSchema, getDLDetails);
router.post("/get-gst-details", authorize(), checkGSTSchema, getGSTDetails);
router.post("/get-tan-details", authorize(), checkTanSchema, getTanDetails);
router.post(
  "/get-pan-from-din-details",
  authorize(),
  checkDinSchema,
  getPanFromDinDetails
);
router.post(
  "/get-udyam-details",
  authorize(),
  checkUdyamSchema,
  getUdayamDetails
);
router.post("/get-mca-details", authorize(), checkMcaSchema, getMcaDetails);

router.post(
  "/get-voter-details",
  authorize(),
  checkVoterSchema,
  getVoterDetails
);
router.post(
  "/generate-aadhaar-otp",
  authorize(),
  checkAdminRole,
  checkAadhaarOtpSchema,
  generateAadhaarOtp
);
router.post(
  "/get-aadhaar-details",
  authorize(),
  checkAadhaarSchema,
  getAadhaarDetails
);
router.post(
  "/get-company-details",
  authorize(),
  checkCompanySchema,
  getCompanyDetails
);
router.post("/get-rc-details", authorize(), checkRCSchema, getRcDetails);
router.post("/get-uan-details", authorize(), checkUANSchema, getUANDetails);
router.post(
  "/get-passport-details",
  authorize(),
  checkPassportSchema,
  getPassportDetails
);

function checkPanSchema(req, res, next) {
  const schema = Joi.object({
    pan_no: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getPanDetails(req, res, next) {
  const pan_no = req.body.pan_no;
  if (!pan_no)
    return res.status(400).json({ message: "Pan Number is required" });

  identityService
    .getPanDetails({ pan_no, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkDLSchema(req, res, next) {
  const schema = Joi.object({
    dl_number: Joi.string().required(),
    dob: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getDLDetails(req, res, next) {
  const { dl_number, dob } = req.body;
  if (!dl_number || !dob)
    return res.status(400).json({ message: "DL Number and DOB are required" });

  identityService
    .getDLDetails({ dl_number, dob, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkGSTSchema(req, res, next) {
  const schema = Joi.object({
    gst_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}
function checkTanSchema(req, res, next) {
  const schema = Joi.object({
    tan_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}
function checkMcaSchema(req, res, next) {
  const schema = Joi.object({
    mca_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}
function checkUdyamSchema(req, res, next) {
  const schema = Joi.object({
    udyam_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}
function checkDinSchema(req, res, next) {
  const schema = Joi.object({
    din_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getGSTDetails(req, res, next) {
  const gst_number = req.body.gst_number;
  if (!gst_number)
    return res.status(400).json({ message: "GST Number is required" });

  identityService
    .getGSTDetails({ gst_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkVoterSchema(req, res, next) {
  const schema = Joi.object({
    epic_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getVoterDetails(req, res, next) {
  const epic_number = req.body.epic_number;
  if (!epic_number)
    return res.status(400).json({ message: "EPIC Number is required" });

  identityService
    .getVoterDetails({ epic_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkAadhaarOtpSchema(req, res, next) {
  const schema = Joi.object({
    aadhar_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function checkAadhaarSchema(req, res, next) {
  const schema = Joi.object({
    tran_id: Joi.string().required(),
    otp: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function generateAadhaarOtp(req, res, next) {
  const { aadhar_number } = req.body;
  if (!aadhar_number)
    return res.status(400).json({ message: "Aadhar Number is required" });

  identityService
    .getAadhaarOTP({ aadhar_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function getAadhaarDetails(req, res, next) {
  const { tran_id, otp } = req.body;
  if (!tran_id || !otp)
    return res
      .status(400)
      .json({ message: "Transaction ID and OTP are required" });

  identityService
    .getAadhaarDetails({ tran_id, otp, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkCompanySchema(req, res, next) {
  const schema = Joi.object({
    company_id: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getCompanyDetails(req, res, next) {
  const company_id = req.body.company_id;
  if (!company_id)
    return res.status(400).json({ message: "Company ID is required" });

  identityService
    .getCompanyDetails({ company_id, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkRCSchema(req, res, next) {
  const schema = Joi.object({
    vehicle_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getRcDetails(req, res, next) {
  const vehicle_number = req.body.vehicle_number;
  if (!vehicle_number)
    return res.status(400).json({ message: "Vehicle Number is required" });

  identityService
    .getRcDetails({ vehicle_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkUANSchema(req, res, next) {
  const schema = Joi.object({
    phone_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getUANDetails(req, res, next) {
  const phone_number = req.body.phone_number;
  if (!phone_number)
    return res.status(400).json({ message: "Phone Number is required" });

  identityService
    .getUANDetails({ phone_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function checkPassportSchema(req, res, next) {
  const schema = Joi.object({
    passport_file_number: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function getPassportDetails(req, res, next) {
  const passport_file_number = req.body.passport_file_number;
  if (!passport_file_number)
    return res
      .status(400)
      .json({ message: "Passport File Number is required" });

  identityService
    .getPassportDetails({ passport_file_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function getTanDetails(req, res, next) {
  const tan_number = req.body.tan_number;
  if (!tan_number)
    return res.status(400).json({ message: "TAN Number is required" });

  identityService
    .getTanDetails({ tan_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function getMcaDetails(req, res, next) {
  const mca_number = req.body.mca_number;
  if (!mca_number)
    return res.status(400).json({ message: "MCA Number is required" });

  identityService
    .getMcaDetails({ mca_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function getUdayamDetails(req, res, next) {
  const udyam_number = req.body.udyam_number;
  if (!udyam_number)
    return res.status(400).json({ message: "Udyam Number is required" });
  identityService
    .getUdayamDetails({ udyam_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

function getPanFromDinDetails(req, res, next) {
  const din_number = req.body.din_number;
  if (!din_number)
    return res.status(400).json({ message: "DIN Number is required" });

  identityService
    .getPanFromDinDetails({ din_number, user_id: req.user.id })
    .then((response) => res.json(response))
    .catch(next);
}

module.exports = router;

const express = require("express");
const router = express.Router();
const authorize = require("../_middleware/authorize");
const identityService = require("./identity.service2");
const checkAndDeductBalance = require("../_middleware/checkAndDeductBalance");
const BlockedValues = require("../_middleware/BlockedValues");

// routes
router.post(
  "/",
  authorize(),
  BlockedValues,
  checkAndDeductBalance,
  getIdentityDetails
);

router.post(
  "/mobile-to-udyam",
  authorize(),
  BlockedValues,
  checkAndDeductBalance,
  getMobileToUdyamDetails
);

router.post(
  "/mobile-to-uan",
  authorize(),
  BlockedValues,
  checkAndDeductBalance,
  getMobileToUANDetails
);
router.post(
  "/employment-history-by-uan",
  authorize(),
  BlockedValues,
  checkAndDeductBalance,
  getUANToEPFODetails
);

router.post(
  "/vehicle-details",
  authorize(),
  BlockedValues,
  checkAndDeductBalance,
  getVehicleDetails
);
router.post(
  "/credit-details",
  authorize(),
  BlockedValues,
  checkAndDeductBalance,
  getCreditDetails
);

function getIdentityDetails(req, res, next) {
  identityService
    .getIdentityDetails(req.body, req.user.id, req.user.own_id)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}

function getMobileToUdyamDetails(req, res, next) {
  identityService
    .getMobileToUdyamDetails(req.body, req.user.id, req.user.own_id)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}

function getMobileToUANDetails(req, res, next) {
  identityService
    .getMobileToUANDetails(req.body, req.user.id, req.user.own_id)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}
function getUANToEPFODetails(req, res, next) {
  identityService
    .getUANToEPFODetails(req.body, req.user.id, req.user.own_id)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}

function getVehicleDetails(req, res, next) {
  identityService
    .getVehicleDetails(req.body, req.user.id, req.user.own_id)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}
function getCreditDetails(req, res, next) {
  identityService
    .getCreditDetails(req.body, req.user.id, req.user.own_id)
    .then((data) => res.json({ message: "", data }))
    .catch(next);
}

module.exports = router;

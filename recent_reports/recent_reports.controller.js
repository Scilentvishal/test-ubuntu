const express = require("express");
const router = express.Router();
const authorize = require("../_middleware/authorize");
const reportService = require("./recent_reports.service");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");
const Role = require("../_helpers/role");

// routes
// router.get("/stats", authorize([Role.Admin, Role.SuperAdmin]), checkIsSuperAdmin, getReportsStats);
// router.get("/recent-Reports", authorize([Role.Admin, Role.SuperAdmin]), checkIsSuperAdmin, getRecentReports);
router.get("/stats", authorize(), checkIsSuperAdmin, getReportsStats);
router.get("/recent-Reports", authorize(), checkIsSuperAdmin, getRecentReports);


module.exports = router;

async function getReportsStats(req, res, next) {
  try {
    const userId = req.user.id;
    const stats = await reportService.getReportsStats(userId, req.isSuperAdmin);
    res.json({ stats });
  } catch (err) {
    next(err);
  }
}

async function getRecentReports(req, res, next) {
  try {
    const userId = req.user.id;
    const recentReports = await reportService.getRecentReports(userId, req.isSuperAdmin);
    res.json({ recentReports });
  } catch (err) {
    next(err);
  }
}


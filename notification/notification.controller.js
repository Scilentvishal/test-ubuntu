const express = require("express");
const router = express.Router();
const authorize = require("../_middleware/authorize");
const {
  createNotification,
  getUserNotifications,
  markAsRead,
  deleteNotification,
} = require("./notification.service");

// Routes
router.post("/create", authorize(), createNotificationHandler);
router.get("/:userId", authorize(), getUserNotificationsHandler);
router.put("/:id/mark-as-read", authorize(), markAsReadHandler);
router.delete("/:id", authorize(), deleteNotificationHandler);

module.exports = router;

// Create a new notification
async function createNotificationHandler(req, res, next) {
  try {
    const { userId, title, message, status, reportLink, reportName } = req.body;

    const notification = await createNotification({
      userId,
      title,
      message,
      status,
      reportLink,
      reportName,
      user: req.user,
    });

    res.json({
      message: "Notification successfully created and sent.",
      notification,
    });
  } catch (error) {
    next(error);
  }
}

// Fetch notifications for a user
async function getUserNotificationsHandler(req, res, next) {
  try {
    const notifications = await getUserNotifications(req.params.userId);
    res.json(notifications);
  } catch (error) {
    next(error);
  }
}

// Mark notification as read
async function markAsReadHandler(req, res, next) {
  try {
    const { id } = req.params;
    const updatedNotification = await markAsRead(id);

    if (!updatedNotification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    res.json({
      message: "Notification marked as read",
      notification: updatedNotification,
    });
  } catch (error) {
    next(error);
  }
}

// Delete a notification
async function deleteNotificationHandler(req, res, next) {
  try {
    const { id } = req.params;
    const deletedNotification = await deleteNotification(id);

    if (!deletedNotification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    res.json({
      message: "Notification deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}

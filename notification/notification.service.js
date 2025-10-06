const db = require("../_helpers/db");
const sendNotificationEmail = require("../_helpers/sendHtmlEmail");

module.exports = {
  createNotification,
  getUserNotifications,
  markAsRead,
  deleteNotification,
};

async function createNotification(params) {
  const { userId, title, message, status, reportLink, reportName, user } =
    params;

  try {
    const notification = await db.Notification.create({
      userId,
      title,
      message,
      status: status || "unread",
      reportLink,
      reportName,
      createdAt: new Date(),
    });

    return notification;
  } catch (error) {
    console.error("Error creating notification:", error);
    throw error;
  }
}

async function getUserNotifications(userId) {
  try {
    return await db.Notification.findAll({
      where: { userId },
      order: [["createdAt", "DESC"]],
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    throw error;
  }
}

async function markAsRead(notificationId) {
  try {
    const notification = await db.Notification.findByPk(notificationId);
    if (!notification) return null;

    notification.readStatus = true; // Mark as read
    notification.updatedAt = new Date(); // Update timestamp
    await notification.save();

    return notification;
  } catch (error) {
    console.error("Error marking notification as read:", error);
    throw error;
  }
}

async function deleteNotification(notificationId) {
  try {
    const notification = await db.Notification.findByPk(notificationId);
    if (!notification) return null;

    await notification.destroy();
    return notification;
  } catch (error) {
    console.error("Error deleting notification:", error);
    throw error;
  }
}

const db = require("../_helpers/db");

async function sendNotification({
  to,
  subject,
  message,
  title,
  status,
  userId,
  reportLink,
  reportName,
  reportType,
  recordId,
}) {
  const finalTitle = title || subject;

  try {
    // Store notification in the database
    const notification = await db.Notification.create({
      userId,
      message,
      status,
      reportName,
      reportType,
      recordId,
    });

    console.log(
      `Notification saved & sent to ${Array.isArray(to) ? to.join(", ") : to}`
    );
  } catch (error) {
    console.error("Error sending notification:", error);
  }
}

module.exports = sendNotification;

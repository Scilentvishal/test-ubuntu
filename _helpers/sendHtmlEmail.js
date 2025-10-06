const sendEmail = require("./send-email");
const db = require("../_helpers/db");

async function sendHtmlEmail({ to, subject, title, message, reportLink, userId}) {
    // Fetch account from the database using userId
    const account = await db.Account.findByPk(userId);
  
    const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
      <img src="	https://app.verifyme.ai/static/media/logo_verifyMe.a257b2ddd29f6d57a047.png" alt="VerifyMe Logo" style="max-width: 140px; display: block; margin-bottom: 18px;">
      
      <h2>${title || subject}</h2>
      <p>Dear <strong>${account.firstName} ${account.lastName}</strong>,</p>
      <p>${message}</p>
      <p>You can access your verification report using the link below:</p>
        <p style="margin: 20px 0;">
            <a href="${reportLink}" style="color: #AC3CE1; text-decoration: underline; font-weight: bold;">
    View My Verification Report
  </a>
          </p>
      <p>If you have any questions or require further assistance, please contact our support team.</p>
      <p>Thank you for choosing <strong>VerifyMe</strong>.</p>
      <p style="margin-top: 20px;">Best regards,</p>
      <p><strong>The VerifyMe Team</strong></p>
      <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;" />
          <p style="font-size: 0.9em; color: #888;">
            This is an automated message. Please do not reply to this email. If you have any concerns, contact us at <a href="mailto:contact@verifyme.ai">contact@verifyme.ai</a>.
          </p>
    </div>
  `;


  try {
    await sendEmail({ to, subject, html });
    console.log(
      `Email sent successfully to ${Array.isArray(to) ? to.join(", ") : to}`
    );
  } catch (error) {
    console.error(`Error sending email:`, error);
  }
}

module.exports = sendHtmlEmail;

const nodemailer = require('nodemailer');
const config = require('../config.json');

module.exports = sendEmail;

async function sendEmail({ to, subject, html, from = config.emailFrom }) {
    const transporter = nodemailer.createTransport(config.smtpOptions);

    // Convert array of emails to a comma-separated string if necessary
    if (Array.isArray(to)) {
        to = to.join(", ");
    }

    await transporter.sendMail({ from, to, subject, html });
}

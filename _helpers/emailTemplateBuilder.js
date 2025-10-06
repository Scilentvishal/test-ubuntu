function buildEmailTemplate({
  type,
  user = {},
  origin,
  token,
  company = {},
  account,
  candidateName = "",
}) {
  const { firstName = "", lastName = "", email = "" } = user;
  let title = "";
  let message = "";
  switch (type) {
    case "verifyEmail":
      title = "Verify Your Email Address";
      const verifyUrl = `https://app.verifyme.ai/auth/verify?token=${token}`;
      message = `
    <p>Thank you for registering with <strong>VerifyMe</strong>.</p>
    <p>To complete your sign-up and activate your account, please verify your email address by clicking the link below:</p>
    <p style="margin: 20px 0;">
      <a href="${verifyUrl}" style="background-color: #ac3ce1; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Verify Email</a>
    </p>
    <p>This helps us confirm your identity and keep your account secure.</p>
    <p>If you did not create this account, you can safely ignore this email.</p>
  `;
      break;

    case "alreadyRegistered":
      const resetLink = origin
        ? `<a href="${origin}/auth/forgot-password" style="color: #ac3ce1;">forgot password</a>`
        : `<code>/account/forgot-password</code>`;
      title = "Email Already Registered";
      message = `
                <p>The email <strong>${email}</strong> is already associated with an existing VerifyMe account.</p>
                <p>If you don't know your password, please visit the ${resetLink} page to reset it.</p>
            `;
      break;

    case "passwordReset":
      const reseturl = origin
        ? `${origin}/auth/reset-password?token=${account.resetToken}`
        : null;

      title = "Reset Your Password";
      message = reseturl
        ? `<p>Please click the link below to reset your password. The link is valid for 1 day:</p>
       <p><a href="${reseturl}" style="color: #ac3ce1;">${reseturl}</a></p>`
        : `<p>Please use the below token to reset your password using the 
        <code>/account/reset-password</code> API route:</p>
       <p><strong>${account.resetToken}</strong></p>`;
      break;

    case "companyVerificationRequest":
      const approveUrl = `${origin}/approve-account/${token}`;
      const rejectUrl = `${origin}/reject-account/${token}`;
      title = "New Company Verification Request";
      message = `
    <p>User <strong>${account.firstName} ${account.lastName}</strong> has submitted a company verification request.</p>
    <p><strong>Company:</strong> ${company.companyName}</p>
    <p><strong>PAN:</strong> ${company.pan}</p>
    ${company.gst ? `<p><strong>GST:</strong> ${company.gst}</p>` : ""}
    <p><strong>Address:</strong> ${company.address}</p>
    <p><a href="${approveUrl}" style="color: #28a745;">Approve</a> | 
       <a href="${rejectUrl}" style="color: #dc3545;">Reject</a></p>
  `;
      break;

    // -------------- crime --------------

    case "crimeCheckInitiated":
      title = "Your Legal Verification is in Progress";
      message = `
    <p>Your legal verification report has been successfully initiated.</p>
    <p>The report generation typically takes about <strong>3-4 business days</strong>.</p>
    <p>You will be notified via email once the report is ready.</p>
    <p>Meanwhile, you can <a href="https://app.verifyme.ai/auth/login" style="color: #ac3ce1;">login to VerifyMe</a> to monitor the status.</p>
    <p>Thank you for using VerifyMe!</p>
  `;
      break;

    case "crimeCheckCompleted":
      const reportLink = `https://app.verifyme.ai/business-legal-check/${account.id}`;
      title = "Your Legal Verification Report is Ready!";
      message = `
    <p>We are pleased to inform you that your legal verification has been successfully completed.</p>
    <p>You can view your report by clicking the button below:</p>
    <p style="margin: 20px 0;">
      <a href="${reportLink}" style="background-color: #28a745; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Report</a>
    </p>
    <p>Thank you for using VerifyMe.</p>
  `;
      break;

     case "crimeCheckFailed":
  title = "Your Legal Verification Could Not Be Completed";
  message = `
    <p>We regret to inform you that your legal verification request has failed.</p>
    <p>This might have occurred due to insufficient or incorrect information, or an unexpected error during verification.</p>
    <p>Please review your submission and try again. If the issue persists, feel free to contact our support team at <a href="mailto:contact@verifyme.ai">contact@verifyme.ai</a> for assistance.</p>
  `;
  break;


    // -------------- full background verification --------------

    case "bgvInitiated":
      title = "Your full background verification report is in Progress";
      message = `
    <p>Your full background verification report has been successfully initiated.</p>
    <p>The report generation typically takes about <strong>3-4 business days</strong>.</p>
    <p>You will be notified via email once the report is ready.</p>
    <p>Meanwhile, you can <a href="https://app.verifyme.ai/auth/login" style="color: #ac3ce1;">login to VerifyMe</a> to monitor the status.</p>
    <p>Thank you for using VerifyMe!</p>
  `;
      break;

    case "bgvCompleted":
      const bgvreportLink = `https://app.verifyme.ai/full-background-verification/${account.id}`;
      title = "Your full background verification Report is Ready!";
      message = `
    <p>We are pleased to inform you that your full background verification for client ${
      account.firstName || ""
    } ${account.lastName || ""} has been successfully completed.</p>
    <p>You can view your report by clicking the button below:</p>
    <p style="margin: 20px 0;">
      <a href="${bgvreportLink}" style="background-color: #28a745; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Report</a>
    </p>
    <p>Thank you for using VerifyMe.</p>
  `;
      break;

    case "bgvFailed":
      title = "Full Background Verification Failed";
      message = `
    <p>We regret to inform you that the full background verification for <strong>${
      account.firstName || "the candidate"
    }</strong> has failed due to an unexpected error.</p>
    <p>This could be caused by incomplete data, verification service issues, or discrepancies in the submitted information.</p>
    <p>Please review the submitted details and try again. If the issue persists, contact our support team for assistance.</p>
    <p>You can log in to your VerifyMe dashboard to view more information:</p>
    <p style="margin: 20px 0;">
      <a href="https://app.verifyme.ai/auth/login" style="background-color: #dc3545; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Go to Dashboard</a>
    </p>
  `;
      break;

    case "panFailed":
      title = "PAN Verification Failed";
      message = `
        <p>We regret to inform you that the PAN verification for <strong>${candidateName}</strong> has failed.</p>
        <p>This could be due to a mismatch in the provided details or a temporary issue with the verification service.</p>
        <p>Please log in to your VerifyMe account to review and update the candidate's PAN information.</p>
        <p>If you need help, feel free to reach out to our support team.</p>
      `;
      break;

    default:
      title = "Notification from VerifyMe";
      message = "<p>This is a system-generated message.</p>";
      break;
  }

  return `
        <div style="max-width: 600px; margin: auto; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #ffffff; color: #333; padding: 20px; border: 1px solid #ac3ce1; border-radius: 10px;">
            <div style="text-align: center; padding-bottom: 20px;">
                <img src="https://app.verifyme.ai/static/media/logo_verifyMe.a257b2ddd29f6d57a047.png" alt="VerifyMe Logo" style="height: 50px;">
            </div>

            <h2 style="color: #3c3c3c;">${title}</h2>

            <p>Dear <strong>${
              account?.firstName || user?.firstName || "User"
            } ${account?.lastName || user?.lastName || ""}</strong>,</p>


            ${message}

            <p style="margin-top: 30px;">Warm regards,</p>
            <p><strong>The VerifyMe Team</strong></p>

            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

            <p style="font-size: 0.85em; color: #888;">
                This is an automated message. Please do not reply. For help, contact us at 
                <a href="mailto:contact@verifyme.ai" style="color: #888;">contact@verifyme.ai</a>.
            </p>
        </div>
    `;
}

module.exports = { buildEmailTemplate };

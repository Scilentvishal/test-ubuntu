const express = require("express");
const router = express.Router();
const basicDetailService = require("./bgvBasicDetail.service");
const authorize = require("../_middleware/authorize");
const { v4: uuidv4 } = require("uuid");
const sendNotification = require("../_helpers/send-notification");
const { buildEmailTemplate } = require("../_helpers/emailTemplateBuilder");
const identityService = require("../identity_verification/identity.service2");
const { getGenderFullName, formatDateToYYYYMMDD } = require("../utils");
const sendEmail = require("../_helpers/send-email");
const { types, number } = require("joi");
const checkAndDeductBalance = require("../_middleware/checkAndDeductBalance");
const {
  logCreditUsage,
} = require("../identity_verification/invincibleApiCallHandler");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// Routes
router.post("/create", authorize(), checkAndDeductBalance, createBasicDetail);
router.get("/list", authorize(), checkIsSuperAdmin, listBasicDetails);
router.get("/list/:id", authorize(), transactionDetails);
router.delete("/list/:id", authorize(), deleteBasicDetail);
router.post("/update-crime-status/:unique_id", updateStatus);
router.get("/get-check-list/:bgv_details_id", authorize(), getCheckList);
router.get("/retry/:id", authorize(), retryCrimeCheck);

router.get("/summary/:id", authorize(), createBackgroundSummary);
router.post("/social-summary/:id", authorize(), getPerplexitySocialData);

module.exports = router;
async function fetchIdentityDetails(payload, userId, bgvDetailsId, detailType) {
  try {
    return await identityService.getAllIdentityDetails(
      payload,
      userId,
      bgvDetailsId
    );
  } catch (error) {
    console.error(`Error fetching ${detailType} details:`, error);
    return null; // Return null to gracefully handle errors
  }
}

// Controller to create a new basic detail
async function createBasicDetail(req, res, next) {
  try {
    const {
      name,
      surname,
      pan_number,
      mobile_number,
      address,
      status,
      types,
      middle_name,
      dob,
      uan_numbers,
      number,
    } = req.body;
    const userId = req.user.id;
    const ownerId = req.user.own_id;
    number;
    const sessionId = uuidv4(); // Generate a unique session ID
    const createdDate = new Date();
    const updatedDate = new Date();
    // Create basic detail record
    const basicDetail = await basicDetailService.createBasicDetail({
      session_id: sessionId,
      user_id: userId,
      name,
      middle_name,
      surname,
      dob,
      pan_number,
      types,
      status,
      address,
      mobile_number,
      uan_numbers,
      number,
      created_date: createdDate,
      updated_date: updatedDate,
    });

    await logCreditUsage(userId, "bgv", undefined, ownerId);

    // PAN Verification
    process.nextTick(() =>
      runBGVTransationProcess(basicDetail.bgv_details_id, userId, req.body)
    );

    // const account = await db.Account.findByPk(userId);
    // await sendBGVInitiationEmail(account);
    // await sendEmail({
    //   to: account.email,
    //   subject: "VerifyMe: Background Verification in Progress",
    //   html: `<p>Your full background verification is in progress. 
    //         The report will be generated and sent to you within 3-4 business days.</p>
    //     <p>Thank you for using VerifyMe.</p>
    //     <p>Best regards,<br />The VerifyMe Team</p>`,
    // });
    res.json({
      message: "All background verifications created successfully.",
    });
  } catch (error) {
    next(error);
  }
}

// Utility function to send bgv initiation email
// async function sendBGVInitiationEmail(account) {
//   const html = buildEmailTemplate({
//     type: "bgInitiated",
//     user: account,
//   });

//   await sendEmail({
//     to: account.email,
//     subject: "VerifyMe:Full Background Verification in Progress",
//     html,
//   });
// }

async function sendBGVCompletionEmail(account, crimeCheckId) {
  const html = buildEmailTemplate({
    type: "bgvCompleted",
    user: account,
    account: { id: crimeCheckId },
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe: Your Full Background Verification Report is Ready",
    html,
  });
}

async function sendBGVFailedEmail(account, crimeCheckId) {
  const html = buildEmailTemplate({
    type: "bgvFailed",
    user: account,
    account: { id: crimeCheckId },
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe: Your Full Background Verification Report is Failed",
    html,
  });
}

async function sendPANFailureEmail(account, basicDetailId, candidateName) {
  const html = buildEmailTemplate({
    type: "panFailed",
    user: account,
    account: { id: basicDetailId },
    name: candidateName,
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe: PAN Verification Failed – BGV Process Stopped",
    html,
  });
}


let panDetails;
async function runBGVTransationProcess(bgvBasicDetailId, userId, body) {
  try {
    const {
      name,
      surname,
      pan_number,
      middle_name,
      mobile_number,
      address,
      status,
      dob,
      uan_numbers,
      number,
    } = body;
    const basicDetail = await db.BgvBasicDetail.findByPk(bgvBasicDetailId);
    const panPayload = {
      data: {
        panNumber: basicDetail.pan_number,
      },
      type: "PAN_ALL_IN_ONE",
      status,
    };

    panDetails = await fetchIdentityDetails(
      panPayload,
      userId,
      basicDetail.id,
      panPayload.type
    );

    // If PAN fails, stop process and send failure notification
    if (
      !panDetails ||
      panDetails.error ||
      Object.keys(panDetails).length === 0
    ) {
      console.error(
        "PAN verification failed. Stopping background verification."
      );

      const account = await db.Account.findByPk(userId);
      basicDetail.status = 2; // failed
      await basicDetail.save();

      const type = "Full Background Verification Failed";
      await sendNotification({
        to: account.email,
        subject: "Full Background Verification Failed",
        status: "failed",
        title: "PAN verification failed – BGV process stopped",
        message: `The background verification process for ${basicDetail.name} has failed due to a PAN verification error.`,
        recordId: basicDetail.id,
        userId: basicDetail.user_id,
        reportType: "bgv_VERIFICATION",
        reportName: type,
        reportLink: `https://app.verifyme.ai/full-background-verification`,
      });
      await sendPANFailureEmail(account, basicDetail.id, basicDetail.name);

      return; // Exit early to prevent other checks
    }

    // Credit Score Verification

    if (basicDetail.types.includes("CREDIT_SCORE")) {
      const formattedPayload = {
        firstName: name,
        lastname: surname,
        panNumber: pan_number,
        dob: panDetails.dob ? formatDateToYYYYMMDD(panDetails.dob) : null,
        mobileNumber: mobile_number,
        email: "dummy@gmail.com",
        gender: getGenderFullName(panDetails.gender),
        pinCode: panDetails.address?.zip ? String(panDetails.address.zip) : "",
      };

      const creditPayload = {
        data: formattedPayload,
        type: "CREDIT_SCORE",
        status,
      };
      const creditDetails = await fetchIdentityDetails(
        creditPayload,
        userId,
        basicDetail.id,
        creditPayload.type
      );
    }

    // Mobile To EPFO Verification

    if (basicDetail.types.includes("MOBILE_TO_EPFO")) {
      const EPFOPayload = {
        data: {
          mobileNumber: mobile_number,
        },
        type: "MOBILE_TO_EPFO",
        status,
      };

      const EPFODetails = await fetchIdentityDetails(
        EPFOPayload,
        userId,
        basicDetail.id,
        EPFOPayload.type
      );

      const isEPFOEmpty = !EPFODetails || Object.keys(EPFODetails).length === 0;

      if (isEPFOEmpty === true) {
        for (const uanNumber of uan_numbers) {
          const UANPayload = {
            data: {
              uanNumber,
            },
            type: "EMPLOYMENT_HISTORY_BY_UAN",
            status,
          };

          await fetchIdentityDetails(
            UANPayload,
            userId,
            basicDetail.id,
            UANPayload.type
          );
        }
      }
    }

    // DL Verification
    if (basicDetail.types.includes("DL")) {
      const DLPayload = {
        data: {
          number: number,
          dob: dob,
        },
        type: "DL",
        status,
      };

      const DLDetails = await fetchIdentityDetails(
        DLPayload,
        userId,
        basicDetail.id,
        DLPayload.type
      );
    }

    // GST Verification

    if (basicDetail.types.includes("GST")) {
      const gstDetails = panDetails?.is_sole_proprietor?.info
        ? await Promise.all(
          panDetails.is_sole_proprietor.info.map((detail) =>
            fetchIdentityDetails(
              { data: { gstin: detail.gst }, type: "GST", status },
              basicDetail.user_id,
              basicDetail.id,
              "GST"
            )
          )
        )
        : [];
    }

    // // Company Verification

    if (basicDetail.types.includes("COMPANYDETAILS")) {
      if (panDetails?.din_info?.company_list?.length > 0) {
        const companyDetails = panDetails?.din_info?.company_list
          ? await Promise.all(
            panDetails.din_info.company_list.map((detail) =>
              fetchIdentityDetails(
                { data: { CIN: detail.cin }, type: "COMPANYDETAILS", status },
                basicDetail.user_id,
                basicDetail.id,
                "COMPANY"
              )
            )
          )
          : [];
      }
    }

    //  AMl Verification

    if (basicDetail.types.includes("AML_VERIFICATION")) {
      const formattedPayload = {
        name: name,
        type: "Individual",
        dateOfBirth: panDetails.dob
          ? formatDateToYYYYMMDD(panDetails.dob)
          : undefined,
        zipcode: panDetails.address?.zip ? String(panDetails.address.zip) : "",
        country: "India",
        category: ["AML", "CFT", "LENDING"],
        searchText: ["criminal records"],
        aliasArray: [], // Only add aliases if they exist
      };

      const creditPayload = {
        data: formattedPayload,
        type: "AML_VERIFICATION",
        status,
      };
      const amlDetails = await fetchIdentityDetails(
        creditPayload,
        userId,
        basicDetail.id,
        creditPayload.type
      );
    }
    // Mark process as complete (excluding crime)
    basicDetail.status = 1;
    await basicDetail.save();
  } catch (error) {
    console.error("Error in background process:", error);
    const account = await db.Account.findByPk(userId);
    const type = "Full Background Verification Failed";
    const basicDetail = await db.BgvBasicDetail.findByPk(bgvBasicDetailId);
    basicDetail.status = 2;
    await basicDetail.save();
    await sendNotification({
      to: body.email,
      subject: "Full Background Verification Failed",
      status: "failed",
      title: "Your Full Background Verification process has failed!",
      message: `Full Background Verification has failed due to an error.`,
      recordId: bgvBasicDetailId,
      userId: userId,
      reportType: "bgv_VERIFICATION",
      reportName: type,
      reportLink: `https://app.verifyme.ai/full-background-verification`,
    });
    await sendBGVFailedEmail(account, basicDetail.id);
  }

  // Run crime check separately, don't affect main status
  try {
    const basicDetail = await db.BgvBasicDetail.findByPk(bgvBasicDetailId);
    // Legal Verification
    if (basicDetail.types.includes("CRIME")) {
      const crimeData = {
        address: body.address,
        dob: panDetails.dob ? formatDateToYYYYMMDD(panDetails.dob) : null,
        fatherName: body?.middle_name || panDetails.fname,
        name: panDetails.full_name,
      };
      const crimePayload = {
        data: crimeData,
        type: "CRIME",
        status: body.status,
        pan_number: body.pan_number,
      };

      await basicDetailService.createCrimeCheck(
        crimePayload,
        userId,
        basicDetail.id
      );
    }
    const account = await db.Account.findByPk(userId);
    const type = `Full background verification for ${basicDetail.name} completed successfully.`;
    await sendNotification({
      to: account.email,
      subject: "Full Background Verification Completed Successfully",
      status: body.status,
      title: "Your Full Background Verification data is ready!",
      message: `We are pleased to inform you that your full background verification for client ${basicDetail.name} has been successfully completed.`,
      recordId: basicDetail.id,
      userId: basicDetail.user_id,
      reportType: "bgv_VERIFICATION",
      reportName: type,
      reportLink: `https://app.verifyme.ai/full-background-verification/${basicDetail.id}`,
    });

    await sendBGVCompletionEmail(account, basicDetail.id);
  } catch (crimeError) {
    console.error("Error in crime check:", crimeError);

    // Optional: Notify user that crime check failed but others passed
    const account = await db.Account.findByPk(userId);
    await sendNotification({
      to: account.email,
      subject: "Crime Verification Failed",
      status: "partial_failed",
      title: "Crime Verification Failed",
      message: `Background verification completed, but crime check failed.`,
      recordId: bgvBasicDetailId,
      userId: userId,
      reportType: "bgv_VERIFICATION",
      reportName: "Crime Verification Failed",
      reportLink: `https://app.verifyme.ai/full-background-verification`,
    });
  }
}

// Controller to get the list of basic details
async function listBasicDetails(req, res, next) {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const data = await basicDetailService.listBasicDetails(
      req.user.id,
      req.isSuperAdmin,
      {
        page: parseInt(page),
        limit: parseInt(limit),
        search: search.toString(),
      }
    );
    res.json({ message: "Basic details fetched successfully.", data });
  } catch (error) {
    next(error);
  }
}

async function transactionDetails(req, res, next) {
  const { id } = req.params;

  try {
    const data = await basicDetailService.getTransactionDetailsById(
      id,
      req.user.id
    );

    if (!data || data.length === 0) {
      return res
        .status(404)
        .json({ message: "No transactions found.", data: [] });
    }

    res.json({ message: "Transaction detail fetched successfully.", data });
  } catch (error) {
    console.error("Transaction details API error:", error);
    next(error);
  }
}

// Controller to get basic detail by ID
async function basicDetailDetails(req, res, next) {
  const { id } = req.params;

  try {
    const data = await basicDetailService.getBasicDetailById(id);
    res.json({ message: "Basic detail fetched successfully.", data });
  } catch (error) {
    next(error);
  }
}

// Controller to delete a basic detail record
async function deleteBasicDetail(req, res, next) {
  const { id } = req.params;

  try {
    await basicDetailService.deleteBasicDetail(id);
    res.json({ message: "Basic detail deleted successfully." });
  } catch (error) {
    next(error);
  }
}

async function updateStatus(req, res, next) {
  const { unique_id } = req.params;

  basicDetailService
    .updateCrimeCheckStatus(unique_id, req.body)
    .then((data) => res.json({ message: "Status updated successfully", data }))
    .catch(next);
}

async function getCheckList(req, res, next) {
  const { bgv_details_id } = req.params;

  basicDetailService
    .getCheckList(bgv_details_id)
    .then((data) => res.json({ message: "", status: 200, data }))
    .catch(next);
}

// Controller to retry a crime check if pending for more than 2 days
async function retryCrimeCheck(req, res, next) {
  const { id } = req.params;
  try {
    const data = await basicDetailService.retryCrimeCheck(id);
    res.json({ message: "Crime check retried successfully", data });
  } catch (error) {
    console.error("Error retrying crime check:", error);
    next(error);
  }
}
async function createBackgroundSummary(req, res, next) {
  const { id } = req.params;
  const data = await basicDetailService.createBackgroundSummary(id);
  res.json({ message: "Crime summary created successfully", data });
}

async function getPerplexitySocialData(req, res, next) {
  try {
    const { id } = req.params;
    const data = await basicDetailService.getPerplexitySocialData(id);

    res.json({ message: "Social summary created successfully", data });
  } catch (error) {
    console.error("Error in getPerplexitySocialData controller:", error);
    next(error);
  }
}
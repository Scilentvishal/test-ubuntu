const config = require("config.json");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { Op } = require("sequelize");

const db = require("../_helpers/db");
const Role = require("../_helpers/role");
const axios = require("axios");

const apiPrice = 30 + 30 * (18 / 100);
module.exports = {
  getPanDetails,
  getDLDetails,
  getAadhaarOTP,
  getAadhaarDetails,
  getCompanyDetails,
  getRcDetails,
  getUANDetails,
  getGSTDetails,
  getVoterDetails,
  getPassportDetails,
  getPanFromDinDetails,
  getUdayamDetails,
  getMcaDetails,
  getTanDetails,
};

async function checkBalance(user_id) {
  const account = await db.Account.findByPk(user_id);
  return { credit: account.availableCredit };
}

async function getPanDetails({ pan_no, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }
  // Deduct the amount from the user's account

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-pan-avd-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      pan: pan_no,
    },
  });

  return response.data;
}

async function getDLDetails({ dl_number, dob, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-dl-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      dl_number: dl_number,
      dob: dob,
    },
  });

  return response.data;
}

async function getGSTDetails({ gst_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-gst-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      gstNumber: gst_number,
      hsnDetails: true,
      branchDetails: true,
      filingDetails: true,
      liabilityPaidDetails: true,
    },
  });

  return response.data;
}

async function getVoterDetails({ epic_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url:
      config.validateAPIDetails.validateAPI +
      "services/get-voterid-verification",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      epic_number: epic_number,
    },
  });

  return response.data;
}

async function getAadhaarOTP({ aadhar_number, user_id }) {
  // Define apiPrice if it's not defined elsewhere
  const apiPrice = 10; // Replace with the actual value
  
  // Check balance
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw new Error("Insufficient balance");
  }

  // Update user account balance
  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  let responseData;

  try {
    // Request Aadhaar OTP
    const adhaarOtp = await axios({
      method: "post",
      url: `${config.validateAPIDetails.validateAPI}services/get-aadhaar-otp`,
      headers: {
        "Content-Type": "application/json",
        token: config.validateAPIDetails.token,
        secretkey: config.validateAPIDetails.secret, 
      },
      data: {
        requestid: "123456", // Ensure the request ID is dynamically generated if needed
        aadhaar: aadhar_number,
      },
    });

    responseData = { data: adhaarOtp?.data, type: "aadhaar" };

  } catch (error) {
    console.error("Error fetching Aadhaar OTP:", error);
    throw new Error("Failed to get Aadhaar OTP");
  }

  return responseData;
}


async function getAadhaarDetails({ tran_id, otp, user_id }) {
  // const balance = await checkBalance(user_id);
  // if (balance.credit < apiPrice) {
  //   throw "Insufficient balance";
  // }

  // const account = await db.Account.findByPk(user_id);
  // account.availableCredit = balance.credit - apiPrice;
  // await account.save();

  const response = await axios({
    method: "post",
    url:
      config.validateAPIDetails.validateAPI +
      "services/get-aadhaar-details-with-img",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secret,
    },
    data: {
      tran_id: tran_id,
      otp: otp,
    },
  });

  return response.data.data;
}
async function getCompanyDetails({ company_id, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url:
      config.validateAPIDetails.validateAPI +
      "services/get-company-details-adv",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      "company/llp_id": company_id,
    },
  });

  return response.data;
}

async function getRcDetails({ vehicle_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-rc-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      vehicle_number: vehicle_number,
    },
  });

  return response.data;
}

async function getUANDetails({ phone_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-epfo-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      phone_number: phone_number,
    },
  });

  return response.data;
}

//passport details

async function getPassportDetails({ passport_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url:
      config.validateAPIDetails.validateAPI + "services/get-passport-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      file_no: passport_number,
    },
  });

  return response.data;
}

async function getPanFromDinDetails({ din_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-din-to-pan",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      din_number: din_number,
    },
  });

  return response.data;
}

async function getUdayamDetails({ udyam_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-udyam-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      udyam_number: udyam_number,
      getall: true,
    },
  });
  
  return response.data;
}

async function getMcaDetails({ mca_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url: config.validateAPIDetails.validateAPI + "services/get-tan-pan-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      mca_number: mca_number,
    },
  });

  return response.data;
}

async function getTanDetails({ tan_number, user_id }) {
  const balance = await checkBalance(user_id);
  if (balance.credit < apiPrice) {
    throw "Insufficient balance";
  }

  const account = await db.Account.findByPk(user_id);
  account.availableCredit = balance.credit - apiPrice;
  await account.save();

  const response = await axios({
    method: "post",
    url:
      config.validateAPIDetails.validateAPI +
      "services/get-tan-pan-details",
    headers: {
      "Content-Type": "application/json",
      token: config.validateAPIDetails.token,
      secretkey: config.validateAPIDetails.secrete,
    },
    data: {
      requestid: "123456",
      tannumber: tan_number,
    },
  });
  
  return response.data;
}

const config = require("config.json");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { Op, Sequelize } = require("sequelize");
const sendEmail = require("../_helpers/send-email");
const db = require("../_helpers/db");
const Role = require("../_helpers/role");
const pricingTableService = require("../pricing/pricing.service");
const {
  apiRequest,
} = require("../identity_verification/invincibleApiCallHandler");
const { buildEmailTemplate } = require("../_helpers/emailTemplateBuilder");
const fuzz = require("fuzzball");
const { createCreditUsageHistory } = require("../creditUsageHistory/creditUsageHistory.service");
const auditMiddleware = require("../_middleware/auditMiddleware");

module.exports = {
  authenticate,
  refreshToken,
  revokeToken,
  register,
  verifyEmail,
  forgotPassword,
  validateResetToken,
  resetPassword,
  getAll,
  getAllUser,
  getTeamMemberByUser,
  toggleActiveStatus,
  updateUserCredits,
  getById,
  create,
  update,
  availableCreditInfo,
  delete: _delete,
  verifyCompany,
  approveAccount,
  rejectAccount,
  getCompanyData,
  getAuditLogs,
  logOut
};

async function authenticate({ email, password, ipAddress }) {
  const account = await db.Account.scope("withHash").findOne({
    where: { email },
  });

  if (
    !account ||
    !account.isVerified ||
    !(await bcrypt.compare(password, account.passwordHash))
  ) {
    throw "Email or password is incorrect";
  }

  if (account.step === 2) {
    throw "Account rejected. Please contact us at: contact@verifyme.ai";
  }

  if (account.active === 0) {
    throw "Inactive account. Please contact us at: contact@verifyme.ai";
  }

  // authentication successful so generate jwt and refresh tokens
  const jwtToken = generateJwtToken(account);
  const refreshToken = generateRefreshToken(account, ipAddress);

  // save refresh token
  await refreshToken.save();

  await auditMiddleware.trackLogin(account.id, {
    ip: ipAddress,
    headers: {
      'user-agent': refreshToken.createdByIp // Or get from request if available
    }
  });
  // return basic details and tokens
  return {
    ...basicDetails(account),
    jwtToken,
    refreshToken: refreshToken.token,
  };
}


async function refreshToken({ token, ipAddress }) {
  const refreshToken = await getRefreshToken(token);
  const account = await refreshToken.getAccount();

  // Track token refresh
  await auditMiddleware.trackLogin(account.id, {
    ip: ipAddress,
    headers: {
      'user-agent': refreshToken.createdByIp
    }
  });
  // replace old refresh token with a new one and save
  const newRefreshToken = generateRefreshToken(account, ipAddress);
  refreshToken.revoked = Date.now();
  refreshToken.revokedByIp = ipAddress;
  refreshToken.replacedByToken = newRefreshToken.token;
  await refreshToken.save();
  await newRefreshToken.save();

  // generate new jwt
  const jwtToken = generateJwtToken(account);

  // return basic details and tokens
  return {
    ...basicDetails(account),
    jwtToken,
    refreshToken: newRefreshToken.token,
  };
}

async function revokeToken({ token, ipAddress }) {
  const refreshToken = await getRefreshToken(token);

  // revoke token and save
  refreshToken.revoked = Date.now();
  refreshToken.revokedByIp = ipAddress;
  await refreshToken.save();
}

async function logOut({ id, req }) {
  const userAgent = req?.headers?.['user-agent'] || 'unknown';
  if (userAgent) {
    const res = await auditMiddleware.trackLogout(id, req);
  }
};

async function getAuditLogs(accountId, isSuperAdmin, {
  page = 1,
  limit = 10,
  search = "",
  sortBy = 'createdAt',
  sortOrder = 'DESC'
}) {
  try {
    const offset = (page - 1) * limit;
    let whereClause = isSuperAdmin ? {} : { accountId };

    // Add search functionality if needed
    if (search) {
      whereClause[Op.or] = [
        { action: { [Op.like]: `%${search}%` } }
      ];
    }

    // Include account information if super admin
    const include = isSuperAdmin ? [
      {
        model: db.Account,
        as: 'account',
        attributes: ['id', 'email', "firstName", "lastName"],
        include: [{
          model: db.verifyCompanies,
          as: 'company',
          attributes: ['companyName']
        }]
      }
    ] : [];

    const { count, rows } = await db.AuditLog.findAndCountAll({
      where: whereClause,
      order: [[sortBy, sortOrder]],
      offset,
      limit,
      include,
      distinct: true
    });

    // Transform data if needed
    const data = rows.map(log => {
      const plainLog = log.get({ plain: true });
      const fullName = plainLog.account ?
        `${plainLog.account.firstName || ''} ${plainLog.account.lastName || ''}`.trim() :
        'System';
      return {
        id: plainLog.id,
        action: plainLog.action,
        accountId: plainLog.accountId,
        fullName: fullName, // Add account name
        email: plainLog.account?.email || '', // Add email if needed
        companyName: plainLog.account?.company?.companyName || '', // Add company name
        ipAddress: plainLog.ipAddress,
        userAgent: plainLog.userAgent,
        createdAt: plainLog.createdAt
      };
    });

    return {
      data,
      total: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
      hasNextPage: page * limit < count,
      hasPreviousPage: page > 1
    };
  } catch (error) {
    console.error('Error in getAuditLogs:', error);
    throw new Error('Error fetching audit logs');
  }
}

async function register(params, origin) {
  // validate
  if (await db.Account.findOne({ where: { email: params.email } })) {
    // send already registered error in email to prevent account enumeration
    return await sendAlreadyRegisteredEmail(params.email, origin);
  }

  // create account object
  const account = new db.Account(params);

  // first registered account is an admin
  const isFirstAccount = (await db.Account.count()) === 0;
  account.role = isFirstAccount ? Role.Admin : Role.User;
  account.verificationToken = randomTokenString();

  // hash password
  account.passwordHash = await hash(params.password);

  // save account
  await account.save();

  // send email
  await sendVerificationEmail(account, origin);
}

async function verifyEmail({ token }) {
  const account = await db.Account.findOne({
    where: { verificationToken: token },
  });
  if (!account) throw "Verification failed";
  const step = account.role === "TeamMember" ? 1 : -1;
  account.verified = Date.now();
  account.verificationToken = null;
  account.step = step;
  await account.save();
}

async function forgotPassword({ email }, origin) {
  const account = await db.Account.findOne({ where: { email } });

  // always return ok response to prevent email enumeration
  if (!account) return;

  // create reset token that expires after 24 hours
  account.resetToken = randomTokenString();
  account.resetTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await account.save();

  // send email
  await sendPasswordResetEmail(account, origin);
}

async function validateResetToken({ token }) {
  const account = await db.Account.findOne({
    where: {
      resetToken: token,
      resetTokenExpires: { [Op.gt]: Date.now() },
    },
  });

  if (!account) throw "Invalid token";

  return account;
}

async function resetPassword({ token, password }) {
  const account = await validateResetToken({ token });

  // update password and remove reset token
  account.passwordHash = await hash(password);
  account.passwordReset = Date.now();
  account.resetToken = null;
  await account.save();
}

async function getAll() {
  const accounts = await db.Account.findAll();
  return accounts.map((x) => basicDetails(x));
}

async function getAllUser({ page = 1, limit = 10, search = "" }) {
  const offset = (page - 1) * limit;

  const where = {
    role: {
      [Op.in]: [Role.User, Role.Admin],
    },
  };

  if (search) {
    where[Op.or] = [
      Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("firstName")), {
        [Op.like]: `%${search.toLowerCase()}%`,
      }),
      Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("lastName")), {
        [Op.like]: `%${search.toLowerCase()}%`,
      }),
      Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("email")), {
        [Op.like]: `%${search.toLowerCase()}%`,
      }),
    ];
  }

  const { rows, count } = await db.Account.findAndCountAll({
    where,
    offset,
    limit,
    order: [["created", "DESC"]],
    include: [
      {
        model: db.verifyCompanies,
        as: "company",
        attributes: ["companyName", "id"],
      },
    ],
  });

  const data = rows.map((x) => {
    const plain = x.get({ plain: true });
    return {
      ...basicDetails(plain),
      companyName: plain.company?.companyName || null,
      companyId: plain.company?.id || null,
    };
  });

  return {
    data,
    total: count,
    currentPage: page,
    totalPages: Math.ceil(count / limit),
  };
}


async function getTeamMemberByUser({ parentId, page = 1, limit = 10, search = "" }) {
  if (!parentId) {
    throw new Error("Parent ID is required to fetch team members.");
  }

  const offset = (page - 1) * limit;

  const where = {
    parentId: parentId
  };

  if (search) {
    where[Op.or] = [
      Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("firstName")), "LIKE", `%${search.toLowerCase()}%`),
      Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("lastName")), "LIKE", `%${search.toLowerCase()}%`),
      Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("email")), "LIKE", `%${search.toLowerCase()}%`),
    ];
  }

  const { rows, count } = await db.Account.findAndCountAll({
    where,
    offset,
    limit,
    order: [['created', 'DESC']]
  });

  return {
    data: rows.map((x) => basicDetails(x)),
    total: count,
    currentPage: page,
    totalPages: Math.ceil(count / limit)
  };
}

async function toggleActiveStatus(userId) {
  const account = await db.Account.findByPk(userId);
  if (!account) throw new Error("User not found");

  // Toggle the active status
  const newStatus = account.active === 1 ? 0 : 1;

  // Update the main user
  account.active = newStatus;
  await account.save();

  // Update all child users with parentId === userId
  await db.Account.update(
    { active: newStatus },
    { where: { parentId: userId } }
  );

  return {
    message: `User and team members have been ${newStatus ? "activated" : "deactivated"}.`,
    active: newStatus
  };
}

async function updateUserCredits(userId, credits) {
  const account = await db.Account.findByPk(userId);
  if (!account) throw new Error("User not found");
  const previousCredit = account.availableCredit;
  const diff = credits - previousCredit; 

  account.availableCredit = credits;

  await account.save();

    const order = await db.Order.create({
    userId,
    orderId: "Updated_By_Admin", 
    gstNumber: null,
    amount: diff,
    razorpayPaymentId: "ADMIN_UPDATE",
    razorpaySign: "ADMIN_UPDATE",
    status: "success", 
    createdDate: new Date(),
    updatedDate: new Date(),
  });


  return {
    message: "Credits updated successfully",
    availableCredit: account.availableCredit,
    previousCredit,
    newCredit: credits,
    change: diff,
    orderId: order.id,
  };
}


async function getById(id) {
  const account = await getAccount(id);
  return basicDetails(account);
}

async function create(params) {
  // validate
  if (await db.Account.findOne({ where: { email: params.email } })) {
    throw 'Email "' + params.email + '" is already registered';
  }

  const account = new db.Account(params);
  account.verified = Date.now();

  // hash password
  account.passwordHash = await hash(params.password);

  // save account
  await account.save();

  return basicDetails(account);
}

async function update(id, params) {
  const account = await getAccount(id);

  // validate (if email was changed)
  if (
    params.email &&
    account.email !== params.email &&
    (await db.Account.findOne({ where: { email: params.email } }))
  ) {
    throw 'Email "' + params.email + '" is already taken';
  }

  // hash password if it was entered
  if (params.password) {
    params.passwordHash = await hash(params.password);
  }

  // copy params to account and save
  Object.assign(account, params);
  account.updated = Date.now();
  await account.save();

  return basicDetails(account);
}

async function _delete(id) {
  const account = await getAccount(id);
  await account.destroy();
}

// helper functions

async function getAccount(id) {
  const account = await db.Account.findByPk(id);
  if (!account) throw "Account not found";
  return account;
}

async function getRefreshToken(token) {
  const refreshToken = await db.RefreshToken.findOne({ where: { token } });
  if (!refreshToken || !refreshToken.isActive) throw "Invalid token";
  return refreshToken;
}

async function hash(password) {
  return await bcrypt.hash(password, 10);
}

function generateJwtToken(account) {
  // create a jwt token containing the account id that expires in 15 minutes
  return jwt.sign({ sub: account.id, id: account.id }, config.secret, {
    expiresIn: config.tokenExp,
  });
}

function generateRefreshToken(account, ipAddress) {
  // create a refresh token that expires in 7 days
  return new db.RefreshToken({
    accountId: account.id,
    token: randomTokenString(),
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdByIp: ipAddress,
  });
}

function randomTokenString() {
  return crypto.randomBytes(40).toString("hex");
}

function basicDetails(account) {
  const {
    id,
    title,
    firstName,
    lastName,
    email,
    role,
    created,
    updated,
    isVerified,
    availableCredit,
    step,
    active
  } = account;
  return {
    id,
    title,
    firstName,
    lastName,
    email,
    role,
    created,
    updated,
    isVerified,
    availableCredit,
    step,
    active
  };
}

async function sendVerificationEmail(account, origin) {
  const html = buildEmailTemplate({
    type: "verifyEmail",
    user: account,
    origin,
    token: account.verificationToken,
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe Sign-up - Verify Email",
    html,
  });
}

async function sendAlreadyRegisteredEmail(email, origin) {
  const html = buildEmailTemplate({
    type: "alreadyRegistered",
    user: { email },
    origin,
  });

  await sendEmail({
    to: email,
    subject: "VerifyMe - Email Already Registered",
    html,
  });
}

async function sendPasswordResetEmail(account, origin) {
  const html = buildEmailTemplate({
    type: "passwordReset",
    account,
    origin,
  });

  await sendEmail({
    to: account.email,
    subject: "VerifyMe - Password Reset Request",
    html,
  });
}

async function availableCreditInfo(req) {
  const account = await getAccount(req.user.id);
  const pricing = await pricingTableService.listPricingWithUser(req.user.id);
  return { credit: account.availableCredit, pricing };
}

function findMatchingGST(data, gstToMatch) {
  const matches = [];
  const directorGSTs = data?.is_director?.info || [];
  const proprietorGSTs = data?.is_sole_proprietor?.info || [];

  const allGSTs = [...directorGSTs, ...proprietorGSTs];

  for (const gstObj of allGSTs) {
    if (gstObj.gst === gstToMatch) {
      matches.push(gstObj);
    }
  }

  return matches;
}

async function getCompanyData(userId) {
  try {
    const record = await db.verifyCompanies.findOne({
      where: { accountId: userId },
    });

    if (!record) {
      throw new Error("Company verification data not found.");
    }

    return record;
  } catch (error) {
    console.error("Error fetching company verification:", error);
    throw new Error("Failed to fetch company verification.");
  }
}

async function verifyCompany(userId, companyData) {
  const account = await db.Account.findByPk(userId);
  if (!account) throw new Error("User not found");

  const panPayload = {
    data: { panNumber: companyData.pan },
    type: "PAN_ALL_IN_ONE",
    status: 0,
  };

  const panResponse = await apiRequest(panPayload, userId);
  const panResult = panResponse;
  if (!panResult) {
    throw new Error("No PAN data found. Please check the PAN number.");
  }

  let mismatchReason = null;

 // Company name match
const inputCompanyName = companyData.companyName
  ?.toLowerCase()
  ?.replace(/\s+/g, " ")
  .trim();

let dinCompanies = panResult.din_info?.company_list || [];

// If DIN list is empty, try matching directly with PAN full_name
if (dinCompanies.length === 0 && panResult.full_name) {
  dinCompanies = [{ company_name: panResult.full_name }];
}

const dinCompanyMatch = dinCompanies.find((comp) => {
  const dinName = comp.company_name
    ?.toLowerCase()
    ?.replace(/\s+/g, " ")
    .trim();
  const dinNameWords = dinName.split(" ").length;
  const inputNameWords = inputCompanyName.split(" ").length;
  const nameLengthRatio = inputNameWords / dinNameWords;
  const nameScore = fuzz.token_set_ratio(inputCompanyName, dinName);

  return nameLengthRatio >= 0.8 && nameScore >= 85;
});

if (!mismatchReason && !dinCompanyMatch) {
  mismatchReason = "Company name not found in PAN-linked records.";
}

  // GST match check
  if (companyData.gst) {
    const matches = findMatchingGST(panResponse, companyData.gst);
    const isGSTMismatch =
      !matches || matches.length === 0 || matches[0].status !== "Active";

    if (isGSTMismatch) {
      mismatchReason =
        !matches || matches.length === 0
          ? "GST not linked to PAN!"
          : "Provided GST number is inactive";
    }
  }
// Address match
const inputAddress = companyData.address
  ?.toLowerCase()
  ?.replace(/\s+/g, " ")
  .trim();

// Build PAN address from full or parts
let panAddress = panResult?.address?.full;
if (!panAddress) {
  const parts = [
    panResult?.address?.line_1,
    panResult?.address?.line_2,
    panResult?.address?.street_name,
    panResult?.address?.city,
    panResult?.address?.state,
    panResult?.address?.zip,
  ].filter(Boolean);
  panAddress = parts.join(" ");
}

panAddress = panAddress
  ?.toLowerCase()
  ?.replace(/\s+/g, " ")
  .trim();

// Calculate match only if PAN address exists
let isAddressMismatch = false;
if (panAddress && inputAddress) {
  const inputAddressWords = inputAddress.split(" ");
  const panAddressWords = panAddress.split(" ");
  
  const addressLengthRatio =
    panAddressWords.length > 0
      ? inputAddressWords.length / panAddressWords.length
      : 0;
  
  const addressScore = fuzz.token_set_ratio(inputAddress, panAddress);

  // More lenient threshold for address match
  isAddressMismatch = addressLengthRatio < 0.5 || addressScore < 50;
} else {
  // If PAN address is missing, skip mismatch
  isAddressMismatch = false;
}

if (!mismatchReason && isAddressMismatch) {
  mismatchReason = "Address does not match PAN records.";
}

  // Save verification attempt
  const existing = await db.verifyCompanies.findOne({
    where: { accountId: userId },
  });

  const dataToSave = {
    accountId: userId,
    companyName: companyData.companyName,
    pan: companyData.pan,
    gst: companyData.gst,
    address: companyData.address,
    missMatch: mismatchReason,
  };

  if (existing) {
    await existing.update(dataToSave);
  } else {
    await db.verifyCompanies.create(dataToSave);
  }

  // Throw if mismatch exists
  if (mismatchReason) {
    throw new Error(mismatchReason);
  }

  // Update user account status to 'under review'
  const verificationToken = crypto.randomBytes(40).toString("hex");
  await account.update({ step: 0, verificationToken });

  const adminEmail = "tech@aathesh.com";
  const origin = "https://app.verifyme.ai";

  const html = buildEmailTemplate({
    type: "companyVerificationRequest",
    token: verificationToken,
    origin,
    account,
    company: companyData,
  });

  await sendEmail({
    to: adminEmail,
    subject: "New Company Verification Request",
    html,
  });
}

async function approveAccount(token) {
  const account = await db.Account.findOne({
    where: { verificationToken: token },
  });
  if (!account) throw "Invalid token";

  account.step = 1; // Approved
  account.verified = new Date();
  account.verificationToken = null;
  await account.save();
}

async function rejectAccount(token) {
  const account = await db.Account.findOne({
    where: { verificationToken: token },
  });
  if (!account) throw "Invalid token";

  account.step = 2; // Rejected
  account.verificationToken = null;
  await account.save();
}

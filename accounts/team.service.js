const db = require("../_helpers/db");
const sendEmail = require("../_helpers/send-email");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
function randomTokenString() {
  return crypto.randomBytes(40).toString("hex");
}
async function sendVerificationEmail(account, origin) {
  let message;
  if (origin) {
    const verifyUrl = `${origin}/account/verify-email?token=${account.verificationToken}`;
    message = `<p>Please click the below link to verify your email address:</p>
                   <p><a href="https://app.verifyme.ai/auth/verify?token=${account.verificationToken}">Click here</a> to enter the code and verify your email.</p>
                   <p>Code: <strong>${account.verificationToken}</strong></p>
                   `;
  } else {
    message = `<p>Please use the below token to verify your email address</p>
                   <p><code>${account.verificationToken}</code></p>`;
  }

  await sendEmail({
    to: account.email,
    subject: "VerifyMe Sign-up - Verify Email",
    html: `<h4>Verify Email</h4>
               <p>Thanks for registering!</p>
               ${message}`,
  });
}

async function sendAlreadyRegisteredEmail(email, origin) {
  let message;
  if (origin) {
    message = `<p>If you don't know your password please visit the <a href="${origin}/account/forgot-password">forgot password</a> page.</p>`;
  } else {
    message = `<p>If you don't know your password you can reset it via the <code>/account/forgot-password</code> api route.</p>`;
  }

  await sendEmail({
    to: email,
    subject: "Sign-up Verification API - Email Already Registered",
    html: `<h4>Email Already Registered</h4>
               <p>Your email <strong>${email}</strong> is already registered.</p>
               ${message}`,
  });
}

async function hash(password) {
  return await bcrypt.hash(password, 10);
}

async function create(params, user, origin) {
  // validate
  if (await db.Account.findOne({ where: { email: params.email } })) {
    // send already registered error in email to prevent account enumeration
    return await sendAlreadyRegisteredEmail(params.email, origin);
  }

  // create account object
  const account = new db.Account(params);

  // first registered account is an admin

  account.role = "TeamMember";
  account.verificationToken = randomTokenString();
  account.parentId = user.id;

  // hash password
  account.passwordHash = await hash(params.password);

  // save account
  await account.save();

  // send email
  await sendVerificationEmail(account, origin);
}

async function update(id, data) {
  const teamMember = await db.Account.findByPk(id);
  if (!teamMember) throw new Error("Team member not found");

  // Update the team member
  await teamMember.update(data);

  // Fetch and return only the limited fields after the update
  return db.Account.findByPk(id, {
    attributes: ["id", "email", "firstName", "lastName", "role", "parentId"],
  });
}

async function getAll(parentId, isSuperAdmin) {
  const whereClause = isSuperAdmin ?
    {
      parentId: { [Op.ne]: null },
      role: "TeamMember",
    } :
    {
      parentId: parentId,
      role: "TeamMember"
    };
  return db.Account.findAll({
    where: whereClause,
    attributes: ["id", "email", "firstName", "lastName", "role", "parentId", "mobile"],
  });
}

async function getById(id, parentId, isSuperAdmin) {
  const whereClause = isSuperAdmin ? { id } : { id: id, parentId: parentId };

  return await db.Account.findOne({
    where: whereClause
  });
}

async function deleteAccount(id, parentId) {

  const teamMember = await db.Account.findOne({
    where: {
      id,
      parentId
    }
  });
  if (!teamMember) throw new Error("Team member not found");

  return teamMember.destroy();
}

module.exports = {
  create,
  update,
  getAll,
  getById,
  deleteAccount,
};

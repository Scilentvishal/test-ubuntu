const express = require("express");
const router = express.Router();
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
// const authorizeActiveUser = require("../_middleware/authorizeActiveUser");
const authorize = require("../_middleware/authorize");
const Role = require("../_helpers/role");
const accountService = require("./account.service");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// routes

router.post("/authenticate", authenticateSchema, authenticate);
router.get("/credit-info", authorize(),
  // authorizeActiveUser, 
  availableCreditInfo);
router.get("/audit-logs", authorize(), checkIsSuperAdmin, getAuditLogs);
router.post("/logout", authorize(), logOut);
router.post("/refresh-token", refreshToken);
router.post("/revoke-token", authorize(), revokeTokenSchema, revokeToken);
router.post("/register", registerSchema, register);
router.post("/verify-email", verifyEmailSchema, verifyEmail);
router.post("/forgot-password", forgotPasswordSchema, forgotPassword);
router.post(
  "/validate-reset-token",
  validateResetTokenSchema,
  validateResetToken
);
router.post("/reset-password", resetPasswordSchema, resetPassword);
router.get("/", authorize(Role.SuperAdmin), getAll);
router.get("/all-users", authorize(Role.SuperAdmin), getAllUser);
router.get("/all-users/:parentId", authorize(Role.SuperAdmin), getTeamMemberByUser);
router.put("/toggle-account-status/:id", authorize(Role.SuperAdmin), toggleActiveStatus);
router.put("/update-credits/:id", authorize(Role.SuperAdmin), updateUserCredits);

router.get("/:id", authorize(), getById);
router.post("/", authorize(Role.Admin), createSchema, create);
router.put("/:id", authorize(), updateSchema, update);
router.delete("/:id", authorize(), _delete);
router.get("/get-company-data", authorize(), getCompanyData);
router.post("/verify-company", authorize(), companyVerifySchema, verifyCompany);
router.get("/approve/:token", approveAccount);
router.get("/reject/:token", rejectAccount);


module.exports = router;

function authenticateSchema(req, res, next) {
  const schema = Joi.object({
    email: Joi.string().required(),
    password: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

async function getAuditLogs(req, res, next) {
  try {
    // Extract query parameters with defaults
    const {
      page = 1,
      limit = 10,
      search = '',
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    // Validate input parameters
    const parsedPage = Math.max(1, parseInt(page));
    const parsedLimit = Math.min(Math.max(1, parseInt(limit)), 100); // Cap at 100 items per page

    // Get audit logs with pagination and filtering
    const result = await accountService.getAuditLogs(
      req.user.id,
      req.isSuperAdmin,
      {
        page: parsedPage,
        limit: parsedLimit,
        search,
        sortBy,
        sortOrder
      }
    );

    // Return standardized response format
    res.json({
      success: true,
      data: result.data,
      pagination: {
        totalItems: result.total,
        currentPage: result.currentPage,
        totalPages: result.totalPages,
        itemsPerPage: parsedLimit,
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage
      }
    });
  } catch (error) {
    // Log the error for server-side debugging
    console.error('Error fetching audit logs:', error);

    // Send appropriate error response
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve audit logs',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });

    // Still pass to error middleware
    next(error);
  }
}

function authenticate(req, res, next) {
  const { email, password } = req.body;
  const ipAddress = req.ip;
  accountService
    .authenticate({ email, password, ipAddress })
    .then(({ refreshToken, ...account }) => {
      setTokenCookie(res, refreshToken);
      res.json(account);
    })
    .catch(next);
}

function refreshToken(req, res, next) {
  const token = req.cookies.refreshToken;
  const ipAddress = req.ip;
  accountService
    .refreshToken({ token, ipAddress })
    .then(({ refreshToken, ...account }) => {
      setTokenCookie(res, refreshToken);
      res.json(account);
    })
    .catch(next);
}

function revokeTokenSchema(req, res, next) {
  const schema = Joi.object({
    token: Joi.string().empty(""),
  });
  validateRequest(req, next, schema);
}

function revokeToken(req, res, next) {
  // accept token from request body or cookie
  const token = req.body.token || req.cookies.refreshToken;
  const ipAddress = req.ip;

  if (!token) return res.status(400).json({ message: "Token is required" });

  // users can revoke their own tokens and admins can revoke any tokens
  if (!req.user.ownsToken(token) && req.user.role !== Role.Admin) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  accountService
    .revokeToken({ token, ipAddress })
    .then(() => res.json({ message: "Token revoked" }))
    .catch(next);
}

function logOut(req, res, next) {
  // accept token from request body or cookie
  const userId = req.user.id;
  accountService
    .logOut({ id: userId, req })
    .then(() => res.json({ message: "Logged Lout" }))
    .catch(next);
}

function registerSchema(req, res, next) {
  const schema = Joi.object({
    title: Joi.string().required(),
    firstName: Joi.string().required(),
    lastName: Joi.string().required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    confirmPassword: Joi.string().valid(Joi.ref("password")).required(),
    acceptTerms: Joi.boolean().valid(true).required(),
    mobile: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function register(req, res, next) {
  accountService
    .register(req.body, req.get("origin"))
    .then(() =>
      res.json({
        message:
          "Registration successful, please check your email for verification instructions",
      })
    )
    .catch(next);
}

function verifyEmailSchema(req, res, next) {
  const schema = Joi.object({
    token: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function verifyEmail(req, res, next) {
  accountService
    .verifyEmail(req.body)
    .then(() =>
      res.json({ message: "Verification successful, you can now login" })
    )
    .catch(next);
}

function forgotPasswordSchema(req, res, next) {
  const schema = Joi.object({
    email: Joi.string().email().required(),
  });
  validateRequest(req, next, schema);
}

function forgotPassword(req, res, next) {
  accountService
    .forgotPassword(req.body, req.get("origin"))
    .then(() =>
      res.json({
        message: "Please check your email for password reset instructions",
      })
    )
    .catch(next);
}

function validateResetTokenSchema(req, res, next) {
  const schema = Joi.object({
    token: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function validateResetToken(req, res, next) {
  accountService
    .validateResetToken(req.body)
    .then(() => res.json({ message: "Token is valid" }))
    .catch(next);
}

function resetPasswordSchema(req, res, next) {
  const schema = Joi.object({
    token: Joi.string().required(),
    password: Joi.string().min(6).required(),
    confirmPassword: Joi.string().valid(Joi.ref("password")).required(),
  });
  validateRequest(req, next, schema);
}

function resetPassword(req, res, next) {
  accountService
    .resetPassword(req.body)
    .then(() =>
      res.json({ message: "Password reset successful, you can now login" })
    )
    .catch(next);
}

function getAll(req, res, next) {
  accountService
    .getAll()
    .then((accounts) => res.json(accounts))
    .catch(next);
}

function getAllUser(req, res, next) {
  const { page = 1, limit = 10, search = "" } = req.query;

  accountService
    .getAllUser({
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      search
    })
    .then((result) => res.json(result))
    .catch(next);
}

function getTeamMemberByUser(req, res, next) {
  const { page = 1, limit = 10, search = "" } = req.query;
  const { parentId } = req.params;
  accountService
    .getTeamMemberByUser({
      parentId,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      search
    })
    .then((result) => res.json(result))
    .catch(next);
}

function toggleActiveStatus(req, res, next) {
  accountService
    .toggleActiveStatus(req.params.id)
    .then((result) => res.json(result))
    .catch(next);
}

function updateUserCredits(req, res, next) {
  const { credits } = req.body;
  accountService
    .updateUserCredits(req.params.id, credits)
    .then((result) => res.json(result))
    .catch(next);
}

function getById(req, res, next) {
  // users can get their own account and admins can get any account
  if (Number(req.params.id) !== req.user.id && req.user.role !== Role.Admin) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  accountService
    .getById(req.params.id)
    .then((account) => (account ? res.json(account) : res.sendStatus(404)))
    .catch(next);
}

function createSchema(req, res, next) {
  const schema = Joi.object({
    title: Joi.string().required(),
    firstName: Joi.string().required(),
    lastName: Joi.string().required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    confirmPassword: Joi.string().valid(Joi.ref("password")).required(),
    role: Joi.string().valid(Role.Admin, Role.User).required(),
  });
  validateRequest(req, next, schema);
}

function create(req, res, next) {
  accountService
    .create(req.body)
    .then((account) => res.json(account))
    .catch(next);
}

function updateSchema(req, res, next) {
  const schemaRules = {
    title: Joi.string().empty(""),
    firstName: Joi.string().empty(""),
    lastName: Joi.string().empty(""),
    email: Joi.string().email().empty(""),
    password: Joi.string().min(6).empty(""),
    confirmPassword: Joi.string().valid(Joi.ref("password")).empty(""),
  };

  // only admins can update role
  if (req.user.role === Role.Admin) {
    schemaRules.role = Joi.string().valid(Role.Admin, Role.User).empty("");
  }

  const schema = Joi.object(schemaRules).with("password", "confirmPassword");
  validateRequest(req, next, schema);
}

function update(req, res, next) {
  // users can update their own account and admins can update any account
  if (Number(req.params.id) !== req.user.id && req.user.role !== Role.Admin) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  accountService
    .update(req.params.id, req.body)
    .then((account) => res.json(account))
    .catch(next);
}

function _delete(req, res, next) {
  // users can delete their own account and admins can delete any account
  if (Number(req.params.id) !== req.user.id && req.user.role !== Role.Admin) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  accountService
    .delete(req.params.id)
    .then(() => res.json({ message: "Account deleted successfully" }))
    .catch(next);
}

// helper functions

function setTokenCookie(res, token) {
  // create cookie with refresh token that expires in 7 days
  const cookieOptions = {
    httpOnly: true,
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };
  res.cookie("refreshToken", token, cookieOptions);
}
function availableCreditInfo(req, res, next) {
  accountService
    .availableCreditInfo(req)
    .then((credit) => res.json(credit))
    .catch(next);
}

function companyVerifySchema(req, res, next) {
  const schema = Joi.object({
    companyName: Joi.string().required(),
    pan: Joi.string().required(),
    gst: Joi.string().optional().allow(null, ''),
    address: Joi.string().required(),
  });
  validateRequest(req, next, schema);
}

function verifyCompany(req, res, next) {
  accountService
    .verifyCompany(req.user.id, req.body)
    .then(() => res.json({ message: "Company information submitted for review" }))
    .catch(next);
}

function getCompanyData(req, res, next) {
  accountService
    .getCompanyData(req.user.id)
    .then((data) => res.json(data))
    .catch(next);
}

function approveAccount(req, res, next) {
  accountService
    .approveAccount(req.params.token)
    .then(() => res.send("Account approved successfully."))
    .catch(next);
}

function rejectAccount(req, res, next) {
  accountService
    .rejectAccount(req.params.token)
    .then(() => res.send("Account rejected successfully."))
    .catch(next);
}

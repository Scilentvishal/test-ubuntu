const express = require("express");
const router = express.Router();
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const Role = require("../_helpers/role");
const teamMemberService = require("./team.service");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// Routes

router.post("/", authorize([Role.Admin, Role.User, Role.SuperAdmin]), createSchema, create);
router.put("/:id", authorize([Role.Admin, Role.User, Role.SuperAdmin]), updateSchema, update);
router.get("/", authorize([Role.Admin, Role.User, Role.SuperAdmin]), checkIsSuperAdmin, getAll);
router.get("/:id", authorize([Role.Admin, Role.User, Role.SuperAdmin]), checkIsSuperAdmin, getById);
router.delete("/:id", authorize([Role.Admin, Role.User, Role.SuperAdmin]), _delete);

// Schema Validation

function createSchema(req, res, next) {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    title: Joi.string().allow(""),
    firstName: Joi.string().required(),
    lastName: Joi.string().required(),
    mobile: Joi.string().required(),
    role: Joi.string().valid("TeamMember").required(), // Assuming roles are 'Admin' or 'User'
    parentId: Joi.number().integer(), // New field
  });
  validateRequest(req, next, schema);
}

function updateSchema(req, res, next) {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    title: Joi.string().allow(""),
    firstName: Joi.string().required(),
    lastName: Joi.string().required(),
    mobile: Joi.string().required(),
    role: Joi.string().valid("TeamMember").required(), // Assuming roles are 'Admin' or 'User'
    parentId: Joi.number().integer(),
  }).or("password"); // Password is optional for update
  validateRequest(req, next, schema);
}

// Handlers

function create(req, res, next) {
  teamMemberService
    .create(req.body, req.user, req.get("origin"))
    .then((teamMember) => res.json(teamMember))
    .catch(next);
}

function update(req, res, next) {
  teamMemberService
    .update(req.params.id, req.body)
    .then((teamMember) => res.json(teamMember))
    .catch(next);
}

function getAll(req, res, next) {
  teamMemberService
    .getAll(req.user.id, req.isSuperAdmin)
    .then((teamMembers) => res.json(teamMembers))
    .catch(next);
}

function getById(req, res, next) {
  teamMemberService
    .getById(req.params.id, req.user.id, req.isSuperAdmin)
    .then((teamMember) =>
      teamMember ? res.json(teamMember) : res.sendStatus(404)
    )
    .catch(next);
}

function _delete(req, res, next) {
  teamMemberService
    .deleteAccount(req.params.id, req.user.id)
    .then(() => res.json({ message: "Team member deleted successfully" }))
    .catch(next);
}

module.exports = router;

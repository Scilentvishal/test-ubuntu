const express = require("express");
const router = express.Router();
const Joi = require("joi");
const validateRequest = require("../_middleware/validate-request");
const authorize = require("../_middleware/authorize");
const { getIndividualVerification, getBusinessVerification } = require("./legal.serivce");

// routes
router.post("/individual-verification", authorize(), checkIndividualLegalSchema, individualVerification);
router.post("/business-verification", authorize(), checkBusinessLegalSchema, businessVerification);

function checkIndividualLegalSchema(req, res, next) {
    const schema = Joi.object({
        pan_no: Joi.string().required(),
    });
    validateRequest(req, next, schema);
}

function checkBusinessLegalSchema(req, res, next) {
    const schema = Joi.object({
        cin_no: Joi.string().required(),
    });
    validateRequest(req, next, schema);
}

async function individualVerification(req, res, next) {
    try {
        const result = await getIndividualVerification({
            pan_no: req.body.pan_no,
            user_id: req.user.id
        });
        res.json(result);
    } catch (error) {
        next(error);
    }
}

async function businessVerification(req, res, next) {
    try {
        const result = await getBusinessVerification({
            cin_no: req.body.cin_no,
            user_id: req.user.id
        });
        res.json(result);
    } catch (error) {
        next(error);
    }
}

module.exports = router;

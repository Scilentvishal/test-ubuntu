const express = require("express");
const router = express.Router();
const Joi = require("joi");
const authorize = require("../_middleware/authorize");
const pricingTableService = require("./pricing.service");
const { SuperAdmin } = require("../_helpers/role");

const upsertPricingSchema = Joi.object({
  companyId: Joi.number().integer().positive().required(),
  type: Joi.string().required(),
  price: Joi.number().positive().required(),
});
// Routes
router.post("/create", authorize(), createPricingTable);
router.get("/list", authorize(), listPricingTables);
router.get("/list-by-company/:id", authorize(SuperAdmin), getPricingByCompanyId);
router.post("/upsert-by-company", authorize(SuperAdmin), upsertPricingByCompany); 
router.get("/list/:id", authorize(), getPricingTableById);
router.put("/update/:id", authorize(), updatePricingTable);
router.delete("/delete/:id", authorize(), deletePricingTable);

module.exports = router;

// Validation Schemas
const createPricingSchema = Joi.object({
  userId: Joi.string().required(),
  type: Joi.string().required(),
  price: Joi.number().positive().required(),
});

const updatePricingSchema = Joi.object({
  userId: Joi.string(),
  type: Joi.string(),
  price: Joi.number().positive(),
});

// Controller Functions

// Create a new pricing table entry
async function createPricingTable(req, res, next) {
  try {
    const { error } = createPricingSchema.validate(req.body);
    if (error) return;
    res.status(400).json({ message: error.details[0].message });
    const data = await pricingTableService.createPricingTable(req.body);
    res
      .status(201)
      .json({ message: "Pricing table entry created successfully.", data });
  } catch (err) {
    next(err);
  }
}

// List all pricing table entries
async function listPricingTables(req, res, next) {
  try {
    const filters = req.query; // e.g., ?type=gold&priceRange=10,50
    if (filters.priceRange) {
      filters.priceRange = filters.priceRange.split(",").map(Number); // Convert range to [min, max]
    }

    const data = await pricingTableService.listPricingTables(filters);
    res.json({ message: "Pricing table entries fetched successfully.", data });
  } catch (err) {
    next(err);
  }
}

// Get a specific pricing table entry by ID
async function getPricingTableById(req, res, next) {
  try {
    const { id } = req.params;
    const data = await pricingTableService.getPricingTableById(id);
    res.json({ message: "Pricing table entry fetched successfully.", data });
  } catch (err) {
    next(err);
  }
}

async function getPricingByCompanyId(req, res, next) {
  try {
    const { id } = req.params;
    const data = await pricingTableService.listPricingWithCompany(id);
    res.json({ message: "Pricing table entry fetched successfully.", data });
  } catch (err) {
    next(err);
  }
}

async function upsertPricingByCompany(req, res, next) {
  try {
    const { error } = upsertPricingSchema.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });

    const { companyId, type, price } = req.body;
    const data = await pricingTableService.upsertPricingByCompany(companyId, type, price);
    
    res.json({ 
      message: data.id ? "Pricing updated successfully" : "Pricing created successfully",
      data 
    });
  } catch (err) {
    next(err);
  }
}

// Update a specific pricing table entry
async function updatePricingTable(req, res, next) {
  try {
    const { id } = req.params;
    const { error } = updatePricingSchema.validate(req.body);
    if (error)
      return res.status(400).json({ message: error.details[0].message });

    const data = await pricingTableService.updatePricingTable(id, req.body);
    res.json({ message: "Pricing table entry updated successfully.", data });
  } catch (err) {
    next(err);
  }
}

// Delete a pricing table entry
async function deletePricingTable(req, res, next) {
  try {
    const { id } = req.params;
    const data = await pricingTableService.deletePricingTable(id);
    res.json({ message: data.message });
  } catch (err) {
    next(err);
  }
}

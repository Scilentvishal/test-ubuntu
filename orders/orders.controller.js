const express = require("express");
const router = express.Router();
const authorize = require("../_middleware/authorize");
const orderService = require("./orders.service");
const checkIsSuperAdmin = require("../_middleware/checkIsSuperAdmin");

// routes
router.post("/create", authorize(), createOrder);
router.post("/update-payment", authorize(), updatePayment);
router.get("/list", authorize(), checkIsSuperAdmin, getAllOrders);

module.exports = router;

async function createOrder(req, res, next) {
  try {
    const orderData = req.body;
    const amount = orderData.amount;
    const gstNumber = orderData.gstNumber;

    // Check if amount is less than 250
    if (amount < 5000) {
      throw new Error("Amount must be at least 5000");
    }

    const order = await orderService.createOrder(req);
    res.json(order);
  } catch (error) {
    next(error);
  }
}
async function getAllOrders(req, res, next) {
  try {
    const orders = await orderService.getAllOrders(req);
    res.json(orders);
  } catch (error) {
    next(error);
  }
}

async function updatePayment(req, res, next) {
  try {
    const orders = await orderService.updatePayment(req);
    res.json(orders);
  } catch (error) {
    next(error);
  }
}

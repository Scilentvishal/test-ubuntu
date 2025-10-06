const db = require("../_helpers/db");
const Razorpay = require("razorpay");
const config = require("../config.json");
const { where } = require("sequelize");
module.exports = {
  createOrder,
  getAllOrders,
  updatePayment,
};

async function createOrder(req) {
  try {
    const orderData = req.body;
    const userId = req.user.id;
    const ordersCount = await db.Order.count();

    // Calculate 118% of the original amount
    const increasedAmount = orderData.amount * 1.18;

    const instance = new Razorpay({
      key_id: config.raz_key,
      key_secret: config.raz_sec,
    });

    const res = await instance.orders.create({
      amount: increasedAmount * 100, // Convert to paisa (assuming currency is INR)
      currency: "INR",
      receipt: "receipt#" + ordersCount + "_" + orderData.gstNumber,
    });

    orderData.receipt = res.receipt;
    orderData.amount = res.amount;
    orderData.orderId = res.id;
    orderData.userId = userId;

    const order = await db.Order.create(orderData);
    return order;
  } catch (error) {
    throw error;
  }
}

async function getAllOrders(req) {
  try {
    const whereClause = req.isSuperAdmin ? {} : { userId: req.user.id };
    const orders = await db.Order.findAll({
      attributes: [
        "id",
        "orderId",
        "gstNumber",
        "amount",
        "status",
        "createdDate",
      ], // Specify the attributes you want to retrieve
      where: whereClause, // Optional: Filter the results
      order: [["createdDate", "DESC"]], // Optional: Order the results by createdDate in descending order
    });
    return orders;
  } catch (error) {
    throw error;
  }
}

async function updatePayment(req) {
  try {
    const instance = new Razorpay({
      key_id: config.raz_key,
      key_secret: config.raz_sec,
    });
    const data = await instance.payments.fetch(req.body.paymentId);
    const orderDetails = await db.Order.findOne({
      where: { orderId: data.order_id, status: "pending", userId: req.user.id },
    });

    if (orderDetails.amount === data.amount) {
      orderDetails.status = "success";
      await orderDetails.save();

      // Calculate 82% of the amount to reduce 18%
      const reducedAmount = Math.floor(data.amount / 100 / 1.18); // Ensure integer representation

      const account = await db.Account.findByPk(req.user.id);
      account.availableCredit += reducedAmount;
      await account.save();
    }
    return { status: true };
  } catch (error) {
    throw error;
  }
}

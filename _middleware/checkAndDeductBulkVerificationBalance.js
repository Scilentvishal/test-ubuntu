const { getPrice } = require('../_helpers/priceHelper');
const db = require('../_helpers/db');
const { logBulkCreditUsage } = require('../identity_verification/invincibleApiCallHandler');

const checkAndDeductBulkVerificationBalance = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { type, data } = req.body;
        const account = await db.Account.findByPk(userId);
        if (!userId || !type) {
            return res.status(400).json({ message: 'userId and type are required.' });
        }

        const identityNumbers = data.mobileNumbers ?? data.panNumbers;
        const balance = { credit: account.availableCredit };
        const apiPrice = await getPrice(type, userId);
        const totalAPIPrice = apiPrice * identityNumbers.length

        if (balance.credit < totalAPIPrice) {
            return res.status(400).json({ message: 'Insufficient balance.' });
        }


        if (!account) {
            return res.status(404).json({ message: 'Account not found.' });
        }

        account.availableCredit = balance.credit - totalAPIPrice;
        await account.save();
        await logBulkCreditUsage(userId, type, totalAPIPrice, req.user.own_id);

        req.updatedBalance = account.availableCredit;
        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred.', error: error.toString() });
    }
};

const refundBulkVerificationBalance = async (user_id, type, verificationArray) => {
  try {
    if (!user_id || !type) {
      throw new Error("user_id and type are required.");
    }

    // Get the refund price using the getPrice function
    const apiPrice = await getPrice(type, user_id);
    const totalAPIPrice = apiPrice * verificationArray.length
    // Fetch the user's account
    const account = await db.Account.findByPk(user_id);

    // If the account doesn't exist, throw an error
    if (!account) {
      throw new Error("Account not found.");
    }

    // Update the available credit in the user's account
    account.availableCredit += totalAPIPrice;

    // Save the updated account
    await account.save();

    return { success: true, message: "Balance refunded successfully." };
  } catch (error) {
    console.error(error);
    // Return error details
    return {
      success: false,
      message: error.message || "An error occurred during the refund process.",
    };
  }
};

module.exports = {
    checkAndDeductBulkVerificationBalance,
    refundBulkVerificationBalance
};
const { getPrice } = require('../_helpers/priceHelper');
const db = require('../_helpers/db');

const checkAndDeductBalance = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { type } = req.body;
        const account = await db.Account.findByPk(userId);
        if (!userId || !type) {
            return res.status(400).json({ message: 'userId and type are required.' });
        }

        const balance = { credit: account.availableCredit };
        const apiPrice = await getPrice(type, userId);

        if (balance.credit < apiPrice) {
            return res.status(400).json({ message: 'Insufficient balance.' });
        }


        if (!account) {
            return res.status(404).json({ message: 'Account not found.' });
        }

        account.availableCredit = balance.credit - apiPrice;
        await account.save();

        req.updatedBalance = account.availableCredit;
        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'An error occurred.', error: error.toString() });
    }
};

module.exports = checkAndDeductBalance;

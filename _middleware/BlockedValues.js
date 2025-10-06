const blockedValues = ["DOJPP0074M", "CDAPP6862N"];

const BlockedValues = (req, res, next) => {
    const { data } = req.body; // Fix: Extract entire request body

    // Helper function to check if any value in the object matches blocked values
    const containsBlockedValue = (data) => {
        if (typeof data === "object" && data !== null) {
            for (const value of Object.values(data)) {
                if (typeof value === "string" && blockedValues.includes(value)) {
                    return true;
                }
                if (Array.isArray(value) || typeof value === "object") {
                    if (containsBlockedValue(value)) return true;
                }
            }
        }
        return false;
    };

    if (containsBlockedValue(data)) {
        return res.status(404).json({ message: "Data not found." });
    }

    next();
};

module.exports = BlockedValues;


module.exports = function authorizeActiveUser() {
  return async (req, res, next) => {
    if (req.user.step === 2) {
      return res.status(403).json({ message: "Your account has been rejected." });
    }
    next();
  };
};

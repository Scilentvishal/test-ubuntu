const Role = require("../_helpers/role");

function checkIsSuperAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized: Missing user info" });
  }

  const userRole = req.user.role;
  req.isSuperAdmin = userRole === Role.SuperAdmin;
  next();
}

module.exports = checkIsSuperAdmin;

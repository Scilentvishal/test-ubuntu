
module.exports = function checkAdminRole(req, res, next) {
    if (req.user.role.toLowerCase() !== 'admin') {
        return res.status(403).json({ message: 'Unauthorized request: Admin access required' });
    }
    next();
};

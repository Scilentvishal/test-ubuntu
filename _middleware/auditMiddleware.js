// middlewares/auditMiddleware.js
const db = require("../_helpers/db");

module.exports = {
  trackLogin: async function (accountId, req) {
    try {
      await db.AuditLog.create({
        accountId,
        action: 'login',
        ipAddress: req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress,
        userAgent: req.headers['user-agent']
      });
    } catch (error) {
      console.error('Error tracking login:', error);
    }
  },

  trackLogout: async function (accountId, req) {
    try {

      if (!accountId) {
        throw new Error('Account ID is required');
      }
      const ipAddress = req?.ip
        || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() // Handle proxy chains
        || req?.connection?.remoteAddress
        || 'unknown';

      const userAgent = req?.headers?.['user-agent'] || 'unknown';

      const res = await db.AuditLog.create({
        accountId,
        action: 'logout',
        ipAddress,
        userAgent,
      });
    } catch (error) {
      console.error('Error tracking logout:', error);
    }
  },

  getLoginStats: async function (accountId) {
    try {
      const loginCount = await db.AuditLog.count({
        where: {
          accountId,
          action: 'login'
        }
      });

      const lastLogin = await db.AuditLog.findOne({
        where: {
          accountId,
          action: 'login'
        },
        order: [['createdAt', 'DESC']]
      });

      return {
        loginCount,
        lastLogin: lastLogin ? lastLogin.createdAt : null
      };
    } catch (error) {
      console.error('Error getting login stats:', error);
      return {
        loginCount: 0,
        lastLogin: null
      };
    }
  }
};
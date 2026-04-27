const AdminAuditLog = require('../models/AdminAuditLog');

const adminActionLogger = (actionDescriptionFetcher) => {
  return async (req, res, next) => {
    // Capture the original send method to intercept the response
    const originalSend = res.send;

    res.send = function (body) {
      res.send = originalSend;

      // Only log if the request was successful
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          // Action fetcher can be a string or a function taking the request/response
          let actionName = 'UNKNOWN_ADMIN_ACTION';
          let target = null;
          let prevState = req.previousState || null; // Stored by controllers optionally

          if (typeof actionDescriptionFetcher === 'function') {
            const result = actionDescriptionFetcher(req, res, JSON.parse(body));
            actionName = result.actionName;
            target = result.targetRecord || null;
          } else if (typeof actionDescriptionFetcher === 'string') {
            actionName = actionDescriptionFetcher;
          }

          const log = new AdminAuditLog({
            adminId: req.user.id,
            action: actionName,
            targetRecord: target,
            previousState: prevState
          });
          log.save().catch(err => console.error('Failed to save audit log:', err));
        } catch (e) {
          console.error('Audit Log Error:', e);
        }
      }
      return originalSend.call(this, body);
    };

    next();
  };
};

module.exports = { adminActionLogger };

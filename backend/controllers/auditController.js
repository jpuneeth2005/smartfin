'use strict';

const AuditLog = require('../models/AuditLog');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/audit-logs
 * Returns latest 50 audit entries for the logged-in user.
 */
const getMyAuditLogs = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const logs = await AuditLog.find({
    $or: [{ userId }, { actor: userId }],
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return sendSuccess(res, { logs });
});

module.exports = { getMyAuditLogs };

'use strict';

const AuditLog = require('../models/AuditLog');
const { safeMetadata } = require('./auditLogger');

const TARGET_MAP = {
  Transaction: 'transaction',
  Budget: 'budget',
  RecurringRule: 'RecurringRule',
  User: 'user',
  System: 'system',
};

/**
 * Structured mutation audit helper.
 */
async function logAudit({
  userId,
  actorEmail = null,
  action,
  entityType,
  entityId = null,
  before = null,
  after = null,
  ip = null,
  metadata = {},
}) {
  try {
    await AuditLog.create({
      actor: userId || null,
      userId: userId || null,
      actorEmail: actorEmail || null,
      action,
      targetType: TARGET_MAP[entityType] || 'system',
      entityType: entityType || null,
      targetId: entityId,
      entityId,
      before: before ? safeMetadata(before) : null,
      after: after ? safeMetadata(after) : null,
      ip: ip || null,
      metadata: safeMetadata(metadata),
    });
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('logAudit failed:', error.message);
    }
  }
}

module.exports = { logAudit };

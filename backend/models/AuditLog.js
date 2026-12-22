'use strict';

const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorEmail: {
      type: String,
      maxlength: 254,
      default: null,
    },
    action: {
      type: String,
      required: true,
      maxlength: 100,
      index: true,
    },
    targetType: {
      type: String,
      enum: [
        'user',
        'transaction',
        'budget',
        'session',
        'system',
        'Transaction',
        'Budget',
        'RecurringRule',
      ],
      required: true,
    },
    entityType: {
      type: String,
      enum: ['Transaction', 'Budget', 'RecurringRule', 'User', 'System'],
      default: null,
    },
    targetId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    entityId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    ip: {
      type: String,
      maxlength: 100,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);

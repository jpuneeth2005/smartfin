'use strict';

const { z } = require('zod');
const RecurringRule = require('../models/RecurringRule');
const { ALL_CATEGORIES } = require('../config/constants');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/audit');

const recurringSchema = z.object({
  title: z.string().trim().min(1).max(120),
  type: z.enum(['income', 'expense']),
  category: z.enum(ALL_CATEGORIES),
  amount: z.coerce.number().positive().max(10000000),
  frequency: z.enum(['monthly', 'weekly']).default('monthly'),
  nextRunDate: z.string().optional(),
  active: z.boolean().optional().default(true),
});

const recurringUpdateSchema = recurringSchema.partial();

const getRecurringRules = asyncHandler(async (req, res) => {
  const rules = await RecurringRule.find({ userId: req.user._id })
    .sort({ nextRunDate: 1 })
    .lean();
  return sendSuccess(res, { rules });
});

const createRecurringRule = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const nextRunDate = req.body.nextRunDate ? new Date(req.body.nextRunDate) : new Date();
  const rule = await RecurringRule.create({
    userId,
    title: req.body.title,
    type: req.body.type,
    category: req.body.category,
    amount: req.body.amount,
    frequency: req.body.frequency,
    nextRunDate,
    active: req.body.active ?? true,
  });

  logAudit({
    userId,
    actorEmail: req.user?.email,
    action: 'CREATE',
    entityType: 'RecurringRule',
    entityId: rule._id,
    after: { title: rule.title, amount: rule.amount, frequency: rule.frequency },
    ip: req.ip,
  });

  return sendSuccess(res, rule, 'Recurring rule created', 201);
});

const updateRecurringRule = asyncHandler(async (req, res) => {
  const rule = await RecurringRule.findOne({ _id: req.params.id, userId: req.user._id });
  if (!rule) return sendError(res, 'Recurring rule not found', 404);

  Object.assign(rule, req.body);
  if (req.body.nextRunDate) rule.nextRunDate = new Date(req.body.nextRunDate);
  await rule.save();

  logAudit({
    userId: req.user._id,
    actorEmail: req.user?.email,
    action: 'UPDATE',
    entityType: 'RecurringRule',
    entityId: rule._id,
    after: { title: rule.title, amount: rule.amount, active: rule.active },
    ip: req.ip,
  });

  return sendSuccess(res, rule, 'Recurring rule updated');
});

const deleteRecurringRule = asyncHandler(async (req, res) => {
  const rule = await RecurringRule.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!rule) return sendError(res, 'Recurring rule not found', 404);

  logAudit({
    userId: req.user._id,
    actorEmail: req.user?.email,
    action: 'DELETE',
    entityType: 'RecurringRule',
    entityId: rule._id,
    ip: req.ip,
  });

  return sendSuccess(res, null, 'Recurring rule deleted');
});

module.exports = {
  getRecurringRules,
  createRecurringRule,
  updateRecurringRule,
  deleteRecurringRule,
  recurringSchema,
  recurringUpdateSchema,
};

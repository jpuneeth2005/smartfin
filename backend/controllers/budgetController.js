'use strict';

const { z } = require('zod');
const mongoose = require('mongoose');
const budgetService = require('../services/budgetService');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { BUDGET_CATEGORIES } = require('../config/constants');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { currentMonthKey, monthRange } = require('../utils/dateRange');
const { invalidateUserCache } = require('../utils/cache');
const { logAudit } = require('../utils/audit');

const templateSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  template: z.enum(['50/30/20', 'copy_last_month', 'auto_suggested']),
  monthlyIncome: z.coerce.number().positive().optional(),
});

const reallocateSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  fromCategory: z.enum(BUDGET_CATEGORIES),
  toCategory: z.enum(BUDGET_CATEGORIES),
  amount: z.coerce.number().positive(),
});

/**
 * POST /api/budgets
 */
const createBudget = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { month, category, limit, alertThreshold } = req.body;

  const existing = await Budget.findOne({ user: userId, month, category });
  if (existing) {
    return sendError(res, 'A budget already exists for this category and month', 409);
  }

  try {
    const budget = await budgetService.createBudget(userId, {
      month,
      category,
      limit,
      alertThreshold,
    });
    invalidateUserCache(userId);
    logAudit({
      userId,
      actorEmail: req.user?.email,
      action: 'CREATE',
      entityType: 'Budget',
      entityId: budget._id,
      after: { month, category, limit },
      ip: req.ip,
    });
    return sendSuccess(res, budget, 'Budget created successfully', 201);
  } catch (error) {
    if (error.code === 11000) {
      return sendError(res, 'A budget already exists for this category and month', 409);
    }
    throw error;
  }
});

/**
 * GET /api/budgets?month=YYYY-MM
 */
const getBudgets = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const month = req.query.month || currentMonthKey();

  const data = await budgetService.getBudgetsWithProgress(userId, month);
  return sendSuccess(res, data);
});

/**
 * PUT /api/budgets/:id
 */
const updateBudget = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { id } = req.params;
  const { limit, alertThreshold } = req.body;

  const budget = await budgetService.updateBudget(userId, id, { limit, alertThreshold });
  if (!budget) {
    return sendError(res, 'Budget not found', 404);
  }
  invalidateUserCache(userId);
  logAudit({
    userId,
    actorEmail: req.user?.email,
    action: 'UPDATE',
    entityType: 'Budget',
    entityId: budget._id,
    after: { limit: budget.limit, alertThreshold: budget.alertThreshold },
    ip: req.ip,
  });

  return sendSuccess(res, budget, 'Budget updated successfully');
});

/**
 * DELETE /api/budgets/:id
 */
const deleteBudget = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { id } = req.params;

  const budget = await budgetService.deleteBudget(userId, id);
  if (!budget) {
    return sendError(res, 'Budget not found', 404);
  }
  invalidateUserCache(userId);
  logAudit({
    userId,
    actorEmail: req.user?.email,
    action: 'DELETE',
    entityType: 'Budget',
    entityId: id,
    ip: req.ip,
  });

  return sendSuccess(res, null, 'Budget deleted successfully');
});

/**
 * POST /api/budgets/template
 */
const applyBudgetTemplate = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const targetMonth = req.body.month || currentMonthKey();
  const { template, monthlyIncome } = req.body;

  let entries = [];

  if (template === '50/30/20') {
    const base = monthlyIncome || 60000;
    entries = [
      { category: 'Bills', limit: Math.round(base * 0.25) },
      { category: 'Food', limit: Math.round(base * 0.15) },
      { category: 'Transport', limit: Math.round(base * 0.1) },
      { category: 'Shopping', limit: Math.round(base * 0.15) },
      { category: 'Entertainment', limit: Math.round(base * 0.1) },
      { category: 'Healthcare', limit: Math.round(base * 0.05) },
    ];
  } else if (template === 'copy_last_month') {
    const [y, m] = targetMonth.split('-').map(Number);
    const prevY = m === 1 ? y - 1 : y;
    const prevM = m === 1 ? 12 : m - 1;
    const prevMonth = `${prevY}-${String(prevM).padStart(2, '0')}`;
    const prevBudgets = await Budget.find({ user: userId, month: prevMonth }).lean();
    entries = prevBudgets.map((b) => ({
      category: b.category,
      limit: b.limit,
      alertThreshold: b.alertThreshold,
    }));
  } else if (template === 'auto_suggested') {
    const { start, end } = monthRange(targetMonth);
    const prevStart = new Date(start.getTime() - 90 * 86400000);
    const agg = await Transaction.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(userId),
          type: 'expense',
          date: { $gte: prevStart, $lte: end },
        },
      },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]);
    entries = agg
      .filter((a) => BUDGET_CATEGORIES.includes(a._id))
      .map((a) => ({
        category: a._id,
        limit: Math.max(500, Math.round((a.total / 3) * 1.1)),
      }));
  }

  let upserted = 0;
  for (const item of entries) {
    await Budget.findOneAndUpdate(
      { user: userId, month: targetMonth, category: item.category },
      {
        $setOnInsert: {
          user: userId,
          month: targetMonth,
          category: item.category,
          limit: item.limit,
          alertThreshold: item.alertThreshold || 80,
        },
      },
      { upsert: true, new: true }
    );
    upserted += 1;
  }

  invalidateUserCache(userId);
  logAudit({
    userId,
    actorEmail: req.user?.email,
    action: 'CREATE',
    entityType: 'Budget',
    after: { template, month: targetMonth, count: upserted },
    ip: req.ip,
  });

  const data = await budgetService.getBudgetsWithProgress(userId, targetMonth);
  return sendSuccess(res, { ...data, appliedTemplate: template, upserted }, 'Budget template applied');
});

/**
 * POST /api/budgets/reallocate
 */
const reallocateBudget = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const month = req.body.month || currentMonthKey();
  const { fromCategory, toCategory, amount } = req.body;

  if (fromCategory === toCategory) {
    return sendError(res, 'Source and target categories must be different', 400);
  }

  const fromBudget = await Budget.findOne({ user: userId, month, category: fromCategory });
  const toBudget = await Budget.findOne({ user: userId, month, category: toCategory });

  if (!fromBudget || !toBudget) {
    return sendError(res, 'Both source and target budgets must exist for this month', 404);
  }

  if (fromBudget.limit - amount < 1) {
    return sendError(res, 'Insufficient budget limit in source category', 400);
  }

  const before = { fromLimit: fromBudget.limit, toLimit: toBudget.limit };
  fromBudget.limit = Number((fromBudget.limit - amount).toFixed(2));
  toBudget.limit = Number((toBudget.limit + amount).toFixed(2));

  await Promise.all([fromBudget.save(), toBudget.save()]);
  invalidateUserCache(userId);

  logAudit({
    userId,
    actorEmail: req.user?.email,
    action: 'BUDGET_REALLOCATE',
    entityType: 'Budget',
    before,
    after: { fromCategory, toCategory, amount, fromLimit: fromBudget.limit, toLimit: toBudget.limit },
    ip: req.ip,
  });

  return sendSuccess(
    res,
    { fromBudget, toBudget },
    `Reallocated ₹${amount} from ${fromCategory} to ${toCategory}`
  );
});

module.exports = {
  createBudget,
  getBudgets,
  updateBudget,
  deleteBudget,
  applyBudgetTemplate,
  reallocateBudget,
  templateSchema,
  reallocateSchema,
};

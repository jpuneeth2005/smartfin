'use strict';

const crypto = require('crypto');
const { z } = require('zod');
const { Parser } = require('json2csv');
const Transaction = require('../models/Transaction');
const { ALL_CATEGORIES } = require('../config/constants');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { parseDateInput, endOfDayIST } = require('../utils/dateRange');
const { recordAudit } = require('../utils/auditLogger');
const { logAudit } = require('../utils/audit');
const { invalidateUserCache } = require('../utils/cache');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function computeImportHash(userId, date, amount, description = '') {
  const dateKey = date ? new Date(date).toISOString().slice(0, 10) : '';
  const amtKey = Number(amount || 0).toFixed(2);
  const descKey = String(description || '').trim().toLowerCase();
  const payload = `${String(userId)}|${dateKey}|${amtKey}|${descKey}`;
  return crypto.createHash('sha256').update(payload).digest('hex');
}

const importRowSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.coerce.number().positive().max(10000000),
  category: z.enum(ALL_CATEGORIES),
  description: z.string().max(200).optional().default(''),
  date: z.string().min(1),
  merchant: z.string().max(120).optional(),
  paymentMethod: z.enum(['UPI', 'Card', 'Bank', 'Cash']).optional(),
  tags: z.array(z.string().max(40)).optional(),
});

const importPayloadSchema = z.object({
  transactions: z.array(importRowSchema).min(1).max(500),
});

const undoImportSchema = z.object({
  batchIds: z.array(z.string().min(1)).min(1).max(500),
});

/**
 * POST /api/transactions
 */
const createTransaction = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const txData = {
    user: userId,
    type: req.body.type,
    amount: req.body.amount,
    category: req.body.category,
    description: req.body.description ? req.body.description.trim() : '',
    date: req.body.date ? parseDateInput(req.body.date) : new Date(),
  };

  if (req.body.merchant !== undefined) txData.merchant = String(req.body.merchant).trim();
  if (Array.isArray(req.body.tags)) txData.tags = req.body.tags.slice(0, 10);
  if (req.body.paymentMethod) txData.paymentMethod = req.body.paymentMethod;
  if (req.body.isSplit !== undefined) txData.isSplit = Boolean(req.body.isSplit);
  if (Array.isArray(req.body.splits)) txData.splits = req.body.splits;
  if (req.body.receiptNote !== undefined) txData.receiptNote = String(req.body.receiptNote).trim();

  const transaction = await Transaction.create(txData);
  invalidateUserCache(userId);

  recordAudit({
    actor: req.user._id,
    actorEmail: req.user ? req.user.email : null,
    action: 'transaction.created',
    targetType: 'transaction',
    targetId: transaction._id,
    metadata: { type: transaction.type, amount: transaction.amount, category: transaction.category },
  });
  logAudit({
    userId,
    actorEmail: req.user ? req.user.email : null,
    action: 'CREATE',
    entityType: 'Transaction',
    entityId: transaction._id,
    after: { type: transaction.type, amount: transaction.amount, category: transaction.category },
    ip: req.ip,
  });

  return sendSuccess(res, transaction, 'Transaction created successfully', 201);
});

/**
 * GET /api/transactions
 */
const getTransactions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const filter = { user: userId };

  const { search, type, category, from, to } = req.query;

  if (search && search.trim()) {
    const escaped = escapeRegex(search.trim());
    filter.$or = [
      { description: { $regex: escaped, $options: 'i' } },
      { category: { $regex: escaped, $options: 'i' } },
      { merchant: { $regex: escaped, $options: 'i' } },
    ];
  }

  if (type && ['income', 'expense'].includes(type)) {
    filter.type = type;
  }

  if (category) {
    filter.category = category;
  }

  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = parseDateInput(from);
    if (to) filter.date.$lte = endOfDayIST(parseDateInput(to));
  }

  const allowedSortBy = ['date', 'amount'];
  const sortBy = allowedSortBy.includes(req.query.sortBy) ? req.query.sortBy : 'date';
  const order = req.query.order === 'asc' ? 1 : -1;
  const sortObj = { [sortBy]: order };
  if (sortBy === 'date') sortObj._id = -1;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const total = await Transaction.countDocuments(filter);
  const totalPages = Math.ceil(total / limit) || (total === 0 ? 0 : 1);

  const transactions = await Transaction.find(filter)
    .sort(sortObj)
    .skip(skip)
    .limit(limit)
    .lean();

  return sendSuccess(res, {
    transactions,
    pagination: { page, limit, total, totalPages },
  });
});

/**
 * GET /api/transactions/:id
 */
const getTransactionById = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const transaction = await Transaction.findOne({
    _id: req.params.id,
    user: userId,
  }).lean();

  if (!transaction) {
    return sendError(res, 'Transaction not found', 404);
  }

  return sendSuccess(res, transaction);
});

/**
 * PUT /api/transactions/:id
 */
const updateTransaction = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const transaction = await Transaction.findOne({
    _id: req.params.id,
    user: userId,
  });

  if (!transaction) {
    return sendError(res, 'Transaction not found', 404);
  }

  const before = {
    type: transaction.type,
    amount: transaction.amount,
    category: transaction.category,
  };

  const { type, amount, category, description, date, merchant, tags, paymentMethod, isSplit, splits, receiptNote } = req.body;
  if (type !== undefined) transaction.type = type;
  if (amount !== undefined) transaction.amount = amount;
  if (category !== undefined) transaction.category = category;
  if (description !== undefined) transaction.description = description.trim();
  if (date !== undefined) {
    transaction.date = date ? parseDateInput(date) : transaction.date;
  }
  if (merchant !== undefined) transaction.merchant = String(merchant).trim();
  if (Array.isArray(tags)) transaction.tags = tags.slice(0, 10);
  if (paymentMethod !== undefined) transaction.paymentMethod = paymentMethod;
  if (isSplit !== undefined) transaction.isSplit = Boolean(isSplit);
  if (Array.isArray(splits)) transaction.splits = splits;
  if (receiptNote !== undefined) transaction.receiptNote = String(receiptNote).trim();

  await transaction.save();
  invalidateUserCache(userId);

  recordAudit({
    actor: req.user._id,
    actorEmail: req.user ? req.user.email : null,
    action: 'transaction.updated',
    targetType: 'transaction',
    targetId: transaction._id,
    metadata: { type: transaction.type, amount: transaction.amount, category: transaction.category },
  });
  logAudit({
    userId,
    actorEmail: req.user ? req.user.email : null,
    action: 'UPDATE',
    entityType: 'Transaction',
    entityId: transaction._id,
    before,
    after: { type: transaction.type, amount: transaction.amount, category: transaction.category },
    ip: req.ip,
  });

  return sendSuccess(res, transaction, 'Transaction updated successfully');
});

/**
 * DELETE /api/transactions/:id
 */
const deleteTransaction = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const transaction = await Transaction.findOneAndDelete({
    _id: req.params.id,
    user: userId,
  });

  if (!transaction) {
    return sendError(res, 'Transaction not found', 404);
  }
  invalidateUserCache(userId);

  recordAudit({
    actor: req.user._id,
    actorEmail: req.user ? req.user.email : null,
    action: 'transaction.deleted',
    targetType: 'transaction',
    targetId: transaction._id,
  });
  logAudit({
    userId,
    actorEmail: req.user ? req.user.email : null,
    action: 'DELETE',
    entityType: 'Transaction',
    entityId: transaction._id,
    before: { type: transaction.type, amount: transaction.amount, category: transaction.category },
    ip: req.ip,
  });

  return sendSuccess(res, null, 'Transaction deleted successfully');
});

/**
 * POST /api/transactions/import
 */
const importTransactions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const rows = req.body.transactions || [];

  const candidateDocs = rows.map((r) => {
    const parsedDate = parseDateInput(r.date);
    const importHash = computeImportHash(userId, parsedDate, r.amount, r.description);
    return {
      user: userId,
      type: r.type,
      amount: r.amount,
      category: r.category,
      description: (r.description || '').trim(),
      date: parsedDate,
      merchant: r.merchant ? r.merchant.trim() : undefined,
      paymentMethod: r.paymentMethod,
      tags: r.tags,
      source: 'csv_import',
      importHash,
    };
  });

  const hashes = candidateDocs.map((d) => d.importHash);
  const existing = await Transaction.find({ user: userId, importHash: { $in: hashes } })
    .select('importHash')
    .lean();
  const existingSet = new Set(existing.map((e) => e.importHash));

  const seenInBatch = new Set();
  const toInsert = [];
  let skippedDuplicates = 0;

  for (const doc of candidateDocs) {
    if (existingSet.has(doc.importHash) || seenInBatch.has(doc.importHash)) {
      skippedDuplicates += 1;
      continue;
    }
    seenInBatch.add(doc.importHash);
    toInsert.push(doc);
  }

  const inserted = toInsert.length ? await Transaction.insertMany(toInsert) : [];
  const batchIds = inserted.map((doc) => String(doc._id));
  if (inserted.length > 0) {
    invalidateUserCache(userId);
  }

  logAudit({
    userId,
    actorEmail: req.user ? req.user.email : null,
    action: 'IMPORT',
    entityType: 'Transaction',
    after: { insertedCount: inserted.length, skippedDuplicates },
    ip: req.ip,
  });

  return sendSuccess(
    res,
    { insertedCount: inserted.length, skippedDuplicates, batchIds },
    'CSV import completed',
    201
  );
});

/**
 * POST /api/transactions/import/undo
 */
const undoImport = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { batchIds } = req.body;

  const result = await Transaction.deleteMany({
    _id: { $in: batchIds },
    user: userId,
  });

  if (result.deletedCount > 0) {
    invalidateUserCache(userId);
  }

  logAudit({
    userId,
    actorEmail: req.user ? req.user.email : null,
    action: 'DELETE',
    entityType: 'Transaction',
    before: { batchCount: batchIds.length, deletedCount: result.deletedCount },
    ip: req.ip,
  });

  return sendSuccess(res, { deletedCount: result.deletedCount }, 'Import batch undone');
});

/**
 * GET /api/transactions/export
 */
const exportTransactions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const filter = { user: userId };
  const { type, category, from, to } = req.query;

  if (type && ['income', 'expense'].includes(type)) filter.type = type;
  if (category) filter.category = category;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = parseDateInput(from);
    if (to) filter.date.$lte = endOfDayIST(parseDateInput(to));
  }

  const rows = await Transaction.find(filter).sort({ date: -1 }).lean();
  const formatted = rows.map((r) => ({
    date: r.date ? new Date(r.date).toISOString().slice(0, 10) : '',
    type: r.type,
    category: r.category,
    amount: r.amount,
    description: r.description || '',
    merchant: r.merchant || '',
    paymentMethod: r.paymentMethod || '',
  }));

  const parser = new Parser({
    fields: ['date', 'type', 'category', 'amount', 'description', 'merchant', 'paymentMethod'],
  });
  const csv = formatted.length ? parser.parse(formatted) : 'date,type,category,amount,description,merchant,paymentMethod\n';

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="smartfin-transactions.csv"');
  return res.status(200).send(csv);
});

module.exports = {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
  importTransactions,
  undoImport,
  exportTransactions,
  computeImportHash,
  importPayloadSchema,
  undoImportSchema,
};

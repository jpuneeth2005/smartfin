'use strict';

const express = require('express');
const router = express.Router();

const { ensureAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const idempotency = require('../middleware/idempotency');
const {
  createTransactionValidator,
  updateTransactionValidator,
  idParamValidator,
  listQueryValidator,
} = require('../middleware/transactionValidators');
const {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
  importTransactions,
  undoImport,
  exportTransactions,
  importPayloadSchema,
  undoImportSchema,
} = require('../controllers/transactionController');

router.use(ensureAuth);

// GET /api/transactions/export
router.get('/export', exportTransactions);

// POST /api/transactions/import
router.post('/import', idempotency, validate.zod(importPayloadSchema), importTransactions);

// POST /api/transactions/import/undo
router.post('/import/undo', validate.zod(undoImportSchema), undoImport);

// POST /api/transactions
router.post('/', idempotency, createTransactionValidator, validate, createTransaction);

// GET /api/transactions
router.get('/', listQueryValidator, validate, getTransactions);

// GET /api/transactions/:id
router.get('/:id', idParamValidator, validate, getTransactionById);

// PUT /api/transactions/:id
router.put('/:id', idParamValidator, updateTransactionValidator, validate, updateTransaction);

// DELETE /api/transactions/:id
router.delete('/:id', idParamValidator, validate, deleteTransaction);

module.exports = router;

'use strict';

const express = require('express');
const router = express.Router();

const { ensureAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createBudgetValidator,
  updateBudgetValidator,
  budgetIdValidator,
  budgetMonthQueryValidator,
} = require('../middleware/budgetValidators');
const {
  createBudget,
  getBudgets,
  updateBudget,
  deleteBudget,
  applyBudgetTemplate,
  reallocateBudget,
  templateSchema,
  reallocateSchema,
} = require('../controllers/budgetController');

router.use(ensureAuth);

// POST /api/budgets/template
router.post('/template', validate.zod(templateSchema), applyBudgetTemplate);

// POST /api/budgets/reallocate
router.post('/reallocate', validate.zod(reallocateSchema), reallocateBudget);

// POST /api/budgets
router.post('/', createBudgetValidator, validate, createBudget);

// GET /api/budgets
router.get('/', budgetMonthQueryValidator, validate, getBudgets);

// PUT /api/budgets/:id
router.put('/:id', budgetIdValidator, updateBudgetValidator, validate, updateBudget);

// DELETE /api/budgets/:id
router.delete('/:id', budgetIdValidator, validate, deleteBudget);

module.exports = router;

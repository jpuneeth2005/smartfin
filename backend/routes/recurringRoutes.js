'use strict';

const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  getRecurringRules,
  createRecurringRule,
  updateRecurringRule,
  deleteRecurringRule,
  recurringSchema,
  recurringUpdateSchema,
} = require('../controllers/recurringController');

router.use(ensureAuth);

router.get('/', getRecurringRules);
router.post('/', validate.zod(recurringSchema), createRecurringRule);
router.put('/:id', validate.zod(recurringUpdateSchema), updateRecurringRule);
router.delete('/:id', deleteRecurringRule);

module.exports = router;

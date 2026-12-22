'use strict';

const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  categorize,
  copilot,
  parseReceipt,
  categorizeSchema,
  copilotSchema,
  parseReceiptSchema,
} = require('../controllers/aiController');

router.use(ensureAuth);

router.post('/categorize', validate.zod(categorizeSchema), categorize);
router.post('/copilot', validate.zod(copilotSchema), copilot);
router.post('/parse-receipt', validate.zod(parseReceiptSchema), parseReceipt);

module.exports = router;
